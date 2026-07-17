# HRN-04 Design — Portabilidad rmv-model-router

> Fecha: 2026-06-18
> Fase: Design
> Slice: HRN-04 — Soporte multi-agente

## Diff conceptual de server.mjs

El archivo actual tiene 92 líneas. Los cambios se concentran en tres zonas:

**Zona 1 — imports (después de línea 16): añadir SSEServerTransport y http**

```diff
  import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
  import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
+ import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
+ import http from "node:http";
  import { z } from "zod";
```

**Zona 2 — validación de RMV_MODELS_PATH (insertar antes de la línea 21, antes de `const server = ...`)**

```js
// ----------------------------------------------------------------------------
// ES: Validación temprana de RMV_MODELS_PATH. Si no existe, el proceso termina
//     con un mensaje accionable (exit 1 para que el host MCP reporte el error).
// EN: Early RMV_MODELS_PATH validation. If missing, process exits with an
//     actionable message (exit 1 so the MCP host surfaces the error).
// ----------------------------------------------------------------------------
const modelsPath = process.env.RMV_MODELS_PATH;
if (modelsPath) {
  const { existsSync } = await import("node:fs");
  if (!existsSync(modelsPath)) {
    console.error(
      `[rmv-model-router] ERROR: RMV_MODELS_PATH="${modelsPath}" no existe.\n` +
      `  Acción: crea el archivo o corrige la variable en tu .env / en el entorno del proceso MCP.\n` +
      `  Action: create the file or fix the variable in your .env / in the MCP process environment.`
    );
    process.exit(1);
  }
}
```

**Zona 3 — bloque de arranque (reemplazar líneas 89–92)**

```diff
- // ES: Arranque por stdio (modo MCP estándar). EN: Stdio startup (standard MCP mode).
- const transport = new StdioServerTransport();
- await server.connect(transport);
```

```js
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
const transport_mode = process.env.RMV_TRANSPORT ?? "stdio";

if (transport_mode === "http") {
  const port = Number(process.env.RMV_PORT ?? 3747);
  const host = "127.0.0.1"; // ES: solo loopback / EN: loopback only

  // ES: Mapa de transporte SSE activos (una entrada por conexión /sse).
  // EN: Map of active SSE transports (one entry per /sse connection).
  const activeTransports = new Map();

  const httpServer = http.createServer(async (req, res) => {
    if (req.method === "GET" && req.url === "/sse") {
      const sseTransport = new SSEServerTransport("/message", res);
      activeTransports.set(sseTransport.sessionId, sseTransport);
      res.on("close", () => activeTransports.delete(sseTransport.sessionId));
      await server.connect(sseTransport);
    } else if (req.method === "POST" && req.url === "/message") {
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
```

**Resultado: server.mjs pasa de 92 líneas a ~155 líneas. Ninguna tool (rmv_invoke, rmv_list_models, rmv_health) cambia.**

---

## Contenido exacto de .vscode/mcp.json

```json
{
  "//": "ES: Registro del rmv-model-router para VS Code Copilot (HTTP/SSE). RMV_TRANSPORT=http arranca el servidor en 127.0.0.1:3747. El servidor debe estar corriendo ANTES de abrir VS Code. | EN: rmv-model-router registration for VS Code Copilot (HTTP/SSE). Server must be running BEFORE opening VS Code.",
  "servers": {
    "rmv-model-router": {
      "type": "sse",
      "url": "http://127.0.0.1:3747/sse"
    }
  }
}
```

> VS Code Copilot Agent Mode usa `type: "sse"` + `url`. No hace process spawn — el servidor debe levantarse manualmente con `RMV_TRANSPORT=http`.

---

## Contenido exacto de rmv.config/hermes-mcp.json

```json
{
  "//": "ES: Registro del rmv-model-router para Hermes MCP Client. El servidor debe estar corriendo en modo HTTP antes de conectar (RMV_TRANSPORT=http RMV_PORT=3747 node rmv.router/server.mjs). | EN: rmv-model-router registration for Hermes MCP Client. Server must be running in HTTP mode before connecting.",
  "mcpServers": {
    "rmv-model-router": {
      "transport": "sse",
      "url": "http://127.0.0.1:3747/sse"
    }
  }
}
```

---

## Contenido exacto de rmv.config/antigravity-mcp.json

```json
{
  "//": "ES: Registro del rmv-model-router para Antigravity. El servidor HTTP/SSE debe estar activo en 127.0.0.1:3747 antes de conectar. | EN: rmv-model-router registration for Antigravity. HTTP/SSE server must be active on 127.0.0.1:3747 before connecting.",
  "mcpServers": {
    "rmv-model-router": {
      "transport": "sse",
      "url": "http://127.0.0.1:3747/sse"
    }
  }
}
```

---

## Fragmento a añadir en .env.example

Añadir al final del archivo:

```dotenv
# =============================================================================
# RMV Router — Transport / Port (HRN-04)
# =============================================================================
# ES: RMV_TRANSPORT controla el modo de arranque del router MCP.
#   stdio (default) -> compatible con Claude Code / Claude Desktop (.mcp.json)
#   http            -> HTTP/SSE para VS Code Copilot, Hermes, Antigravity
# EN: RMV_TRANSPORT controls the router MCP startup mode.
#   stdio (default) -> compatible with Claude Code / Claude Desktop (.mcp.json)
#   http            -> HTTP/SSE for VS Code Copilot, Hermes, Antigravity
# RMV_TRANSPORT=http

# ES: Puerto del servidor HTTP/SSE (solo aplica cuando RMV_TRANSPORT=http).
#     Bind siempre a 127.0.0.1 (loopback). Default: 3747.
# EN: HTTP/SSE server port (only applies when RMV_TRANSPORT=http).
#     Always binds to 127.0.0.1 (loopback). Default: 3747.
# RMV_PORT=3747

# ES: Path explícito al YAML de modelos. Opcional en Claude Code (se resuelve
#     por convención). Si se setea y no existe, el proceso termina con exit(1).
# EN: Explicit path to the models YAML. Optional in Claude Code (resolved by
#     convention). If set and missing, process exits with exit(1).
# RMV_MODELS_PATH=rmv.config/rmv.models.yaml
```

---

## Sección a añadir en docs/HARNESS.md (matriz de entornos)

Insertar como nueva sección después de la sección de `## MCP externos`:

```markdown
## Portabilidad del router / Router portability (HRN-04)

El router MCP soporta dos modos de transporte, controlados por `RMV_TRANSPORT` en `.env`.
/ The MCP router supports two transport modes, controlled by `RMV_TRANSPORT` in `.env`.

| Entorno / Environment | Archivo de registro / Registration file | `RMV_TRANSPORT` | Arranque / Startup |
|---|---|---|---|
| Claude Code / Claude Desktop | `.mcp.json` (raíz) | `stdio` (default) | automático vía `command/args` |
| VS Code Copilot Agent Mode | `.vscode/mcp.json` | `http` | manual: `RMV_TRANSPORT=http node rmv.router/server.mjs` |
| Hermes MCP Client | `rmv.config/hermes-mcp.json` | `http` | manual: `RMV_TRANSPORT=http node rmv.router/server.mjs` |
| Antigravity | `rmv.config/antigravity-mcp.json` | `http` | manual: `RMV_TRANSPORT=http node rmv.router/server.mjs` |

> En modo `http` el servidor escucha en `http://127.0.0.1:${RMV_PORT}/sse` (loopback only).
> Puerto default: **3747**. Configurable con `RMV_PORT`.
> Los archivos `hermes-mcp.json` y `antigravity-mcp.json` son referencia: cada usuario
> los copia a la ubicación que su cliente MCP requiera.
```

---

## Checklist de impacto

| Archivo | Estado | Qué cambia |
|---------|--------|------------|
| `rmv.router/server.mjs` | **MODIFICA** | +imports SSE+http; +validación RMV_MODELS_PATH; reemplazar arranque líneas 89-92 por bloque condicional |
| `rmv.router/package.json` | **MODIFICA (opcional)** | Bump versión 0.1.0 → 0.2.0 |
| `.env.example` | **MODIFICA** | Añadir sección variables HRN-04 al final |
| `.vscode/mcp.json` | **CREA** | Registro SSE para VS Code Copilot |
| `rmv.config/hermes-mcp.json` | **CREA** | Registro SSE para Hermes |
| `rmv.config/antigravity-mcp.json` | **CREA** | Registro SSE para Antigravity |
| `docs/HARNESS.md` | **MODIFICA** | Insertar sección "Portabilidad del router" con matriz |
| `.mcp.json` | **NO CAMBIA** | Claude Code sigue con stdio |
| `rmv.router/config.mjs` | **NO CAMBIA** | Lógica de carga/resolución intacta |
| `rmv.router/adapters/` | **NO CAMBIA** | Dispatch sin tocar |
| `rmv.config/rmv.models.yaml` | **NO CAMBIA** | Bindings sin modificación |

---

## Secuencia de verificación manual

### F1 — stdio default intacto

```powershell
# Asegurar que RMV_TRANSPORT no está seteado
$env:RMV_TRANSPORT = $null
node --env-file-if-exists=.env rmv.router/server.mjs
# Esperado: proceso queda en espera silenciosa (stdin bloqueante)
# Si imprime "[rmv-model-router] HTTP/SSE listening..." → FALLA
```

### F2 — HTTP/SSE en RMV_TRANSPORT=http

```powershell
$env:RMV_TRANSPORT = "http"; $env:RMV_PORT = "3747"
node --env-file-if-exists=.env rmv.router/server.mjs
# Esperado en stderr: [rmv-model-router] HTTP/SSE listening on http://127.0.0.1:3747/sse

# En otra terminal:
curl -N -H "Accept: text/event-stream" http://127.0.0.1:3747/sse
# Esperado: headers SSE, conexión se mantiene abierta
```

### F3 — Puerto configurable

```powershell
$env:RMV_TRANSPORT = "http"; $env:RMV_PORT = "4000"
node --env-file-if-exists=.env rmv.router/server.mjs
# Esperado: "[rmv-model-router] HTTP/SSE listening on http://127.0.0.1:4000/sse"
curl -N -H "Accept: text/event-stream" http://127.0.0.1:4000/sse
```

### F4 — Validación RMV_MODELS_PATH con exit(1)

```powershell
# Test 1: path inválido
$env:RMV_MODELS_PATH = "rmv.config/no-existe.yaml"
node rmv.router/server.mjs
# Esperado: mensaje de error con ruta + exit code 1
echo $LASTEXITCODE  # debe ser 1

# Test 2: sin RMV_MODELS_PATH (convención)
$env:RMV_MODELS_PATH = $null
node rmv.router/server.mjs
# Esperado: arranca normal

# Test 3: RMV_MODELS_PATH a archivo real
$env:RMV_MODELS_PATH = "rmv.config/rmv.models.yaml"
node rmv.router/server.mjs
# Esperado: arranca normal
```

### S1 — Solo loopback

```powershell
$env:RMV_TRANSPORT = "http"
node --env-file-if-exists=.env rmv.router/server.mjs
# En otra terminal:
curl http://0.0.0.0:3747/sse
# Esperado: connection refused (no responde en 0.0.0.0)
```

---

**Dependencias externas:** ninguna nueva. `SSEServerTransport` ya viene en `@modelcontextprotocol/sdk ^1.0.0`; `node:http` es built-in de Node 22+. No se requiere `npm install`.
