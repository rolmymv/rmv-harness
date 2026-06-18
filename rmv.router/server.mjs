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
import { existsSync } from "node:fs";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import http from "node:http";
import { z } from "zod";
import { loadModelsConfig, resolveBinding, listBindings } from "./config.mjs";
import { dispatch } from "./adapters/index.mjs";

// ----------------------------------------------------------------------------
// ES: Validación temprana de RMV_MODELS_PATH. Si se especifica y no existe,
//     el proceso termina con exit(1) y un mensaje accionable.
// EN: Early RMV_MODELS_PATH validation. If specified and missing, process
//     exits with exit(1) and an actionable message.
// ----------------------------------------------------------------------------
const modelsPath = process.env.RMV_MODELS_PATH;
if (modelsPath && !existsSync(modelsPath)) {
  console.error(
    `[rmv-model-router] ERROR: RMV_MODELS_PATH="${modelsPath}" no existe.\n` +
    `  Acción: crea el archivo o corrige la variable en tu .env / en el entorno del proceso MCP.\n` +
    `  Action: create the file or fix the variable in your .env / in the MCP process environment.`
  );
  process.exit(1);
}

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

// ----------------------------------------------------------------------------
// ES: Arranque condicional según RMV_TRANSPORT.
//   - stdio (default): modo MCP estándar, compatible con Claude Code / Desktop.
//   - http: HTTP + SSE para VS Code Copilot, Hermes, Antigravity y cualquier
//           cliente que implemente el protocolo MCP-over-SSE.
//     Bind: 127.0.0.1 únicamente (loopback — nunca exponer en 0.0.0.0).
//     Puerto: RMV_PORT (default 3747).
// EN: Conditional startup based on RMV_TRANSPORT.
//   - stdio (default): standard MCP mode, compatible with Claude Code / Desktop.
//   - http: HTTP + SSE for VS Code Copilot, Hermes, Antigravity, and any
//           client implementing the MCP-over-SSE protocol.
//     Bind: 127.0.0.1 only (loopback — never expose on 0.0.0.0).
//     Port: RMV_PORT (default 3747).
// ----------------------------------------------------------------------------
const transportMode = process.env.RMV_TRANSPORT ?? "stdio";

if (transportMode === "http") {
  const port = Number(process.env.RMV_PORT ?? 3747);
  const host = "127.0.0.1"; // ES: solo loopback / EN: loopback only

  // ES: Mapa de transports SSE activos (una entrada por conexión /sse).
  // EN: Map of active SSE transports (one entry per /sse connection).
  const activeTransports = new Map();

  const httpServer = http.createServer(async (req, res) => {
    if (req.method === "GET" && req.url === "/sse") {
      // ES: Canal SSE — el cliente MCP abre esta URL y escucha eventos.
      // EN: SSE channel — the MCP client opens this URL and listens for events.
      const sseTransport = new SSEServerTransport("/message", res);
      // ES: Limpiar el transport al cerrar, incluso si server.connect() lanza.
      // EN: Clean up the transport on close, even if server.connect() throws.
      res.on("close", () => activeTransports.delete(sseTransport.sessionId));
      try {
        await server.connect(sseTransport);
        activeTransports.set(sseTransport.sessionId, sseTransport);
      } catch (err) {
        activeTransports.delete(sseTransport.sessionId);
        console.error(`[rmv-model-router] SSE connect error: ${err.message}`);
      }
    } else if (req.method === "POST" && req.url?.startsWith("/message")) {
      // ES: Endpoint de mensajes del cliente al servidor (querystring incluye sessionId).
      // EN: Client-to-server message endpoint (querystring includes sessionId).
      const sessionId = new URL(req.url, `http://${host}`).searchParams.get("sessionId");
      const sseTransport = activeTransports.get(sessionId);
      if (!sseTransport) {
        res.writeHead(404).end("Session not found");
        return;
      }
      await sseTransport.handlePostMessage(req, res);
    } else {
      res.writeHead(404).end("Not found");
    }
  });

  httpServer.listen(port, host, () => {
    console.error(
      `[rmv-model-router] HTTP/SSE listening on http://${host}:${port}/sse`
    );
  });
} else {
  // ES: Modo stdio (default). EN: Stdio mode (default).
  const transport = new StdioServerTransport();
  await server.connect(transport);
}
