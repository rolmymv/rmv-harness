# HRN-04 Propose — Portabilidad rmv-model-router

> Fecha: 2026-06-18
> Fase: Propose
> Slice: HRN-04 — Soporte multi-agente

## Propuesta

### Opción elegida: Transport dual stdio/HTTP con feature-flag `RMV_TRANSPORT`

El servidor mantiene **un único entry-point** (`server.mjs`). Al arrancar, lee `RMV_TRANSPORT` del entorno: si es `http` levanta `SSEServerTransport` en el puerto `RMV_PORT` (default 3747); de lo contrario usa `StdioServerTransport`. La lógica de herramientas (`rmv_invoke`, `rmv_list_models`, `rmv_health`) no cambia — solo el bloque de arranque al final del archivo.

**Justificación frente a alternativas:**
- *Dos binarios separados* duplicaría código sin beneficio real; las herramientas son idénticas.
- *Proxy inverso externo* añade dependencia de infraestructura que no cabe en un harness local.
- *Feature-flag en el mismo servidor* es el patrón que usa el propio SDK MCP (`StdioServerTransport` y `SSEServerTransport` son intercambiables una vez que tienes un `McpServer`). Zero superficie nueva de API.

---

## Cambios al servidor (`rmv.router/server.mjs`)

**Qué cambia:** el bloque de arranque se reemplaza por lógica condicional de transport. Nada más cambia — ni tools, ni config, ni adapters.

```js
// ES: Arranque con transport configurable. EN: Startup with configurable transport.
// RMV_TRANSPORT=http  -> SSEServerTransport (Antigravity, Hermes HTTP)
// RMV_TRANSPORT=stdio -> StdioServerTransport (Claude Code, Copilot) [default]

const transport_mode = process.env.RMV_TRANSPORT ?? "stdio";

if (transport_mode === "http") {
  const { createServer } = await import("node:http");
  const { SSEServerTransport } = await import(
    "@modelcontextprotocol/sdk/server/sse.js"
  );
  const port = Number(process.env.RMV_PORT ?? 3747);

  const httpServer = createServer(async (req, res) => {
    if (req.url === "/sse") {
      const transport = new SSEServerTransport("/message", res);
      await server.connect(transport);
    } else if (req.url?.startsWith("/message")) {
      res.writeHead(200);
      res.end();
    } else {
      res.writeHead(404);
      res.end("rmv-model-router: unknown path");
    }
  });

  httpServer.listen(port, "127.0.0.1", () => {
    // ES: Solo escucha loopback; no exponer a red externa sin auth.
    // EN: Loopback only; do not expose to external network without auth.
    process.stderr.write(`[rmv-router] HTTP/SSE listening on 127.0.0.1:${port}\n`);
  });
} else {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}
```

---

## `RMV_MODELS_PATH` como primera clase

**Cambio propuesto:** validación explícita al arranque en `server.mjs`, antes de registrar cualquier tool:

```js
// ES: Validación de RMV_MODELS_PATH antes de registrar tools.
// EN: RMV_MODELS_PATH validation before registering tools.
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const modelsPath =
  process.env.RMV_MODELS_PATH ??
  resolve(dirname(fileURLToPath(import.meta.url)), "..", "rmv.config", "rmv.models.yaml");

if (!existsSync(modelsPath)) {
  process.stderr.write(
    `[rmv-router] FATAL: rmv.models.yaml no encontrado / not found.\n` +
    `  Ruta comprobada / Path checked: ${modelsPath}\n` +
    `  Configurá RMV_MODELS_PATH para apuntar al YAML correcto.\n` +
    `  Set RMV_MODELS_PATH to point to the correct YAML.\n`
  );
  process.exit(1);
}
```

**Comportamiento resultante:**
- Path por defecto existe → arranca normal (sin cambio de comportamiento).
- Path por defecto no existe, `RMV_MODELS_PATH` no configurado → `process.exit(1)` con mensaje accionable.
- `RMV_MODELS_PATH` configurado a ruta inválida → mismo exit con la ruta incorrecta visible.
- `RMV_MODELS_PATH` configurado a ruta válida → arranca normal con ese YAML.

---

## Configuraciones por entorno

### Claude Code (baseline — ya existente)

**Archivo:** `.mcp.json` (raíz del proyecto) — **no cambia**.

```jsonc
"rmv-model-router": {
  "command": "node",
  "args": ["--env-file-if-exists=.env", "rmv.router/server.mjs"]
  // RMV_TRANSPORT no seteado → stdio por defecto
}
```

### VS Code + GitHub Copilot

**Archivo:** `.vscode/mcp.json` (nuevo)

```jsonc
{
  "servers": {
    "rmv-model-router": {
      "type": "stdio",
      "command": "node",
      "args": ["--env-file-if-exists=.env", "rmv.router/server.mjs"],
      "env": {
        "RMV_MODELS_PATH": "${workspaceFolder}/rmv.config/rmv.models.yaml"
      }
    }
  }
}
```

### Hermes Agent

**Archivo:** `rmv.config/hermes-mcp.json` (nuevo)

```jsonc
{
  "mcpServers": {
    "rmv-model-router": {
      "command": "node",
      "args": ["rmv.router/server.mjs"],
      "env": {
        "RMV_MODELS_PATH": "/ruta/absoluta/rmv.config/rmv.models.yaml",
        "ANTHROPIC_API_KEY": "${ANTHROPIC_API_KEY}"
      }
    }
  }
}
```

*Nota: ruta absoluta recomendada porque Hermes no garantiza cwd.*

### Google Antigravity

**Archivo:** `rmv.config/antigravity-mcp.json` (nuevo)

```jsonc
{
  "mcpServers": {
    "rmv-model-router": {
      "transport": "sse",
      "url": "http://127.0.0.1:3747/sse"
    }
  }
}
```

**Levantamiento manual:**
```bash
RMV_TRANSPORT=http RMV_PORT=3747 node --env-file-if-exists=.env rmv.router/server.mjs
```

---

## Matriz de capacidades

| Rol RMV | Claude Code | VS Code Copilot | Hermes Agent | Antigravity |
|---------|------------|-----------------|--------------|-------------|
| `rmv_invoke` | Completo | Completo | Completo | Completo |
| `rmv_list_models` | Completo | Completo | Completo | Completo |
| `rmv_health` | Completo | Completo | Completo (sin Ollama si no hay loopback) | Completo (sin Ollama) |
| Roles `provider: claude` vía `Agent` tool | Nativo | No disponible | Depende de Hermes | No disponible |
| Roles `provider: anthropic` vía `rmv_invoke` | Completo | Completo | Completo | Completo |
| Roles `provider: ollama` | Completo | Completo (si Ollama local) | Completo (si Ollama local) | Limitado (requiere Ollama en red) |
| Roles `provider: openai-compatible` | Completo | Completo | Completo | Completo |
| Orquestación multi-agente (ciclo SDD completo) | Completo | Parcial* | Parcial* | Parcial* |

*Parcial = solo roles no-Claude; los roles `provider: claude` requieren `Agent` tool (Claude Code exclusivo). Fuera de scope de HRN-04.*

---

## Impacto en compatibilidad Claude Code

**Garantía: el baseline no cambia.**

- `RMV_TRANSPORT` sin setear → rama `else` → `StdioServerTransport` → idéntico al actual.
- La validación de `RMV_MODELS_PATH` mueve el crash de "primer `rmv_invoke`" a startup con mensaje accionable. No es breaking change funcional.
- Las dependencias de `package.json` no cambian: `SSEServerTransport` ya viene en `@modelcontextprotocol/sdk ^1.0.0`.
- El `.mcp.json` raíz no se modifica.

---

## Riesgos residuales

1. **`Agent` tool ausente fuera de Claude Code:** El ciclo SDD completo no es posible en Copilot/Hermes/Antigravity. El router funciona pero el harness opera en modo degradado. Documentado en la matriz. Candidato: HRN-05.
2. **Antigravity SSE sin autenticación:** loopback-only mitiga el riesgo en local; si Antigravity corre remoto el endpoint quedaría expuesto. Solución futura: `RMV_BEARER_TOKEN`. Fuera de scope de HRN-04.
3. **Hermes cwd no garantizado:** workaround = ruta absoluta en `RMV_MODELS_PATH` (documentado en `hermes-mcp.json`).
4. **SDK versión `^1.x`:** ruta de importación SSE válida en 1.x. Pin `^1` ya presente en `package.json`.
5. **Ollama + Antigravity (cloud):** roles Ollama fallarán. Documentado en la matriz; sin mitigación en HRN-04.

---

## Decisiones de diseño

**DD-1: Transport como feature-flag de entorno, no como sub-comando.**
`RMV_TRANSPORT=http` en lugar de flag CLI. Las configs de registro MCP controlan `env` de forma uniforme; añadir un flag CLI requeriría modificar `args` en cada config de entorno. El SDK usa el mismo patrón internamente.

**DD-2: Puerto default 3747.**
Los puertos comunes (3000, 8080) tienen alta probabilidad de colisión. 3747 es un puerto libre de la gama privada. Configurable via `RMV_PORT`.

**DD-3: Validación de `RMV_MODELS_PATH` en `server.mjs`, no en `config.mjs`.**
`config.mjs` es un loader puro — no tiene responsabilidad sobre el ciclo de vida del proceso. `process.exit(1)` pertenece al servidor. Mantiene `loadModelsConfig` testeable de forma aislada.

**DD-4: Configs por entorno en `rmv.config/`, no en la raíz.**
`hermes-mcp.json` y `antigravity-mcp.json` son artefactos de configuración del harness. `.vscode/mcp.json` es la excepción — VS Code lo exige en esa ubicación por convención del IDE.

**DD-5: Sin cambios a `config.mjs` ni a los adapters.**
El núcleo del router ya es portable. Mínima superficie de cambio para evitar regresiones en el baseline de Claude Code.
