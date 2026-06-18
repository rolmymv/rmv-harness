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
import { loadModelsConfig, resolveBinding, listBindings } from "./config.mjs";
import { dispatch } from "./adapters/index.mjs";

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
      // ES: Bloquear roles executor — requieren Agent tool, no son invocables vía router.
      // EN: Block executor roles — they require Agent tool, not invocable via router.
      if (binding.executionMode === "executor") {
        return {
          content: [{ type: "text", text: `ERROR [EXECUTOR_ROLE]: el rol "${role}" tiene execution_mode=executor y requiere Agent tool. Solo roles llm-pure son invocables vía rmv_invoke. / Role "${role}" has execution_mode=executor and requires Agent tool. Only llm-pure roles are invocable via rmv_invoke.` }],
          isError: true,
        };
      }
      // ES: El contexto (Charter + slice) se antepone al prompt del usuario.
      // EN: Context (Charter + slice) is prepended to the user prompt.
      const fullPrompt = context ? `# CONTEXT\n${context}\n\n# TASK\n${prompt}` : prompt;
      const { text } = await dispatch(binding, { system, prompt: fullPrompt });
      return { content: [{ type: "text", text }] };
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
    endpoint: b.endpoint,
    api_key_env: b.apiKeyEnv,
    execution_mode: b.executionMode,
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
    }
    report.push({ provider: name, kind: p.kind, key_present: keyPresent, reachable });
  }
  return { content: [{ type: "text", text: JSON.stringify(report, null, 2) }] };
});

// ES: Arranque por stdio (modo MCP estándar). EN: Stdio startup (standard MCP mode).
const transport = new StdioServerTransport();
await server.connect(transport);
