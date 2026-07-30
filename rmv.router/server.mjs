// ============================================================================
// ES: Servidor MCP del router de modelos RMV. Expone:
//       - rmv_invoke       -> ejecuta un rol en su proveedor LLM
//       - rmv_list_models  -> lista bindings rol -> proveedor/modelo
//       - rmv_health       -> diagnóstico de proveedores configurados
//     El orquestador llama rmv_invoke para los roles NO-Claude; los roles
//     Claude se lanzan nativos con el Agent tool.
// EN: RMV model-router MCP server. Exposes:
//       - rmv_invoke       -> runs a role on its LLM provider
//       - rmv_list_models  -> lists role -> provider/model bindings
//       - rmv_health       -> diagnostics of configured providers
//     The orchestrator calls rmv_invoke for NON-Claude roles; Claude roles
//     are launched natively via the Agent tool.
// ============================================================================
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { loadModelsConfig, resolveBinding, listBindings, expandEnv } from "./config.mjs";
import { dispatch } from "./adapters/index.mjs";
// ES: Hard rules por rol (extraídas por código de cada SKILL.md); el router las
//     inyecta SIEMPRE en rmv_invoke — la garantía vive en código, no en memoria
//     del orquestador. Módulo puro, ver hard-rules.mjs.
// EN: Per-role hard rules (code-extracted from each SKILL.md); the router ALWAYS
//     injects them on rmv_invoke — the guarantee lives in code. Pure module.
import { loadHardRules, hardRulesBlock } from "./hard-rules.mjs";

const server = new McpServer({ name: "rmv-model-router", version: "0.1.0" });

// ----------------------------------------------------------------------------
// ES: rmv_invoke -> ejecuta el rol indicado en su proveedor.
// EN: rmv_invoke -> runs the given role on its provider.
// ----------------------------------------------------------------------------
server.tool(
  "rmv_invoke",
  {
    role: z.string().describe("ES: rol RMV (ej. rmv-developer) | EN: RMV role (e.g. rmv-developer)"),
    prompt: z.string().describe("ES: instrucción de la tarea | EN: task instruction"),
    system: z.string().optional().describe("ES: prompt de sistema/rol | EN: system/role prompt"),
    context: z.string().optional().describe("ES: rebanada de contexto ya resuelta por el orquestador | EN: context slice pre-resolved by the orchestrator"),
  },
  async ({ role, prompt, system, context }) => {
    try {
      const binding = resolveBinding(role);
      // ES: Falla rápido y limpio si el rol es executor: no es ruteable a un LLM
      //     pelado (necesita Bash/FS/MCP). El orquestador debe usar el Agent tool.
      // EN: Fail fast and clean if the role is an executor: not routable to a bare
      //     LLM (needs Bash/FS/MCP). The orchestrator must use the Agent tool.
      if (binding.executionMode === "executor") {
        return {
          content: [{
            type: "text",
            text: `EXECUTOR_ROLE: el rol "${role}" es executor y no se despacha por rmv_invoke; usá el Agent tool nativo. / role "${role}" is an executor; dispatch it via the native Agent tool, not rmv_invoke.`,
          }],
          isError: true,
        };
      }
      // ES: Inyección AUTOMÁTICA de hard rules del rol (extraídas por código de su
      //     SKILL.md). Se antepone a todo: el modelo chico las ve primero.
      //     Si NO hay reglas, se DECLARA en la respuesta — degradar en silencio
      //     rompería la garantía que este mecanismo existe para dar.
      // EN: AUTOMATIC injection of the role's hard rules. If none are found, the
      //     response DECLARES it — silent degradation would break the guarantee.
      const rulesBlock = hardRulesBlock(role, loadHardRules());
      // ES: El contexto (Charter + slice) se antepone al prompt del usuario.
      // EN: Context (Charter + slice) is prepended to the user prompt.
      const body = context ? `# CONTEXT\n${context}\n\n# TASK\n${prompt}` : `# TASK\n${prompt}`;
      const fullPrompt = `${rulesBlock}${body}`;
      const { text } = await dispatch(binding, { system, prompt: fullPrompt });
      const warning = rulesBlock
        ? ""
        : `\n\n[hard_rules: none — no se encontró rmv-hard-rules.json para "${role}"; corré tools/rmv-extract-musts.mjs / no rules file found; run the extractor]`;
      return { content: [{ type: "text", text: `${text}${warning}` }] };
    } catch (err) {
      return { content: [{ type: "text", text: `ERROR rmv_invoke(${role}): ${err.message}` }], isError: true };
    }
  }
);

// ----------------------------------------------------------------------------
// ES: rmv_list_models -> bindings resueltos (sin exponer secretos).
// EN: rmv_list_models -> resolved bindings (no secrets exposed).
// ----------------------------------------------------------------------------
server.tool("rmv_list_models", {}, async () => {
  const rows = listBindings().map((b) => ({
    role: b.role,
    provider: b.provider,
    model: b.model,
    execution_mode: b.executionMode,
    endpoint: b.endpoint,
    api_key_env: b.apiKeyEnv,
  }));
  return { content: [{ type: "text", text: JSON.stringify(rows, null, 2) }] };
});

// ----------------------------------------------------------------------------
// ES: rmv_health -> chequeo best-effort de cada proveedor.
// EN: rmv_health -> best-effort check of each provider.
// ----------------------------------------------------------------------------
server.tool("rmv_health", {}, async () => {
  const config = loadModelsConfig();
  const report = [];
  for (const [name, p] of Object.entries(config.providers || {})) {
    const keyPresent = p.api_key_env ? Boolean(process.env[p.api_key_env]) : true;
    let reachable = null; // ES: null = no comprobado / EN: null = not probed
    if (p.kind === "ollama") {
      // ES: Ollama es local -> ping liviano a /api/tags. EN: Ollama is local -> light ping to /api/tags.
      try {
        const base = (p.endpoint || "").replace(/\/api\/.*$/, "");
        const res = await fetch(`${base}/api/tags`, { signal: AbortSignal.timeout(1500) });
        reachable = res.ok;
      } catch {
        reachable = false;
      }
    } else if (p.kind === "anthropic" && keyPresent) {
      // ES: Mismo criterio que openai-compatible: ping real vía Messages API con
      //     max_tokens=1, en vez de dejar reachable=null sin nunca comprobarlo.
      // EN: Same criterion as openai-compatible: real ping via Messages API with
      //     max_tokens=1, instead of leaving reachable=null forever unverified.
      const apiKey = process.env[p.api_key_env];
      const anyModel = Object.values(config.roles || {}).find((r) => (r.provider || config.defaults?.provider) === name)?.model
        || config.defaults?.model;
      try {
        const res = await fetch(expandEnv(p.endpoint), {
          method: "POST",
          headers: { "content-type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
          body: JSON.stringify({ model: anyModel, max_tokens: 1, messages: [{ role: "user", content: "ping" }] }),
          signal: AbortSignal.timeout(5000),
        });
        reachable = res.ok;
      } catch {
        reachable = false;
      }
    } else if (p.kind === "openai-compatible" && keyPresent) {
      // ES: No hay endpoint de ping para openai-compatible; solo /chat/completions.
      //     Llamada mínima (max_tokens=1) con el primer modelo que use este
      //     provider, para no reportar reachable=null en silencio como pasó con
      //     Kimi (ver bugfix del adaptador). Sin key no se intenta: no hay nada que probar.
      // EN: No ping endpoint for openai-compatible; only /chat/completions.
      //     Minimal call (max_tokens=1) using the first model bound to this
      //     provider, so we stop silently reporting reachable=null like we did
      //     with Kimi (see the adapter bugfix). Skipped without a key: nothing to probe.
      const apiKey = process.env[p.api_key_env];
      const anyModel = Object.values(config.roles || {}).find((r) => (r.provider || config.defaults?.provider) === name)?.model
        || config.defaults?.model;
      try {
        const res = await fetch(expandEnv(p.endpoint), {
          method: "POST",
          headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({ model: anyModel, messages: [{ role: "user", content: "ping" }], max_tokens: 1, stream: false }),
          signal: AbortSignal.timeout(5000),
        });
        reachable = res.ok;
      } catch {
        reachable = false;
      }
    }
    report.push({ provider: name, kind: p.kind, key_present: keyPresent, reachable });
  }
  return { content: [{ type: "text", text: JSON.stringify(report, null, 2) }] };
});

// ES: Arranque por stdio (modo MCP estándar). EN: Stdio startup (standard MCP mode).
const transport = new StdioServerTransport();
await server.connect(transport);
