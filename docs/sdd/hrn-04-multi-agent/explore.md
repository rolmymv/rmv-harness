# HRN-04 Explore — Portabilidad rmv-model-router

> Fecha: 2026-06-18
> Fase: Explore
> Slice: HRN-04 — Soporte multi-agente

## Estado actual del router

### Qué hace

`rmv-model-router` es un servidor MCP (Model Context Protocol) escrito en Node.js ESM (`server.mjs`) que expone tres herramientas al orquestador:

- **`rmv_invoke`** — recibe `(role, prompt, system?, context?)`, resuelve el binding del rol desde `rmv.config/rmv.models.yaml`, antepone el contexto al prompt y despacha al proveedor LLM correspondiente. Devuelve texto plano.
- **`rmv_list_models`** — lista todos los bindings resueltos (sin secretos) como JSON.
- **`rmv_health`** — chequea si cada proveedor tiene API key y si Ollama local es alcanzable.

### Cómo funciona internamente

```
rmv_invoke(role, prompt)
  → config.mjs:resolveBinding(role)      # lee rmv.models.yaml, fusiona defaults + provider + role
    → adapters/index.mjs:dispatch()       # elige el adaptador según binding.kind
      → anthropic.mjs | ollama.mjs | openai-compatible.mjs
        → fetch() directo a la API del proveedor
          → { text, raw }
```

Los proveedores soportados hoy:

| kind | Protocolo | Auth | Roles asignados |
|------|-----------|------|-----------------|
| `anthropic` | POST `/v1/messages` (Anthropic Messages API) | `x-api-key` header | orchestrator, architect, security, testing, devops, vcs, code-review, release, uat, uxui, figma, data, backlog |
| `ollama` | POST `/api/chat` | ninguna | rmv-developer (gemma4:26b), rmv-qa (qwen2.5:14b), rmv-documentation (gemma4:latest) |
| `openai-compatible` | POST `/v1/chat/completions` | Bearer token | deepseek + genérico configurable |

### Cómo lo consume Claude Code hoy

1. `.mcp.json` en la raíz del proyecto registra el servidor: `node --env-file-if-exists=.env rmv.router/server.mjs`.
2. Claude Code lanza el proceso al arrancar la sesión (stdio transport).
3. El orquestador tiene disponibles `rmv_invoke`, `rmv_list_models`, `rmv_health` como herramientas MCP nativas de la sesión.
4. Los roles `provider: claude` se lanzan con el **Agent tool** nativo de Claude Code (no pasan por el router). El router solo maneja roles no-Claude.

### Dependencias técnicas

- Node.js >= 22
- `@modelcontextprotocol/sdk` ^1.0.0 (StdioServerTransport)
- `yaml` ^2.5.0
- `zod` ^3.23.0
- Variables de entorno: `ANTHROPIC_API_KEY`, `DEEPSEEK_API_KEY` (opcionales según providers usados), `RMV_MODELS_PATH` (override de ubicación del YAML)
- `rmv.config/rmv.models.yaml` accedido por path relativo desde `server.mjs` → ruta hardcodeada a `../rmv.config/rmv.models.yaml`

---

## Análisis por entorno

### Claude Code (baseline)

- **Registro MCP:** `.mcp.json` en la raíz del proyecto. Claude Code lo lee al arrancar y lanza el proceso como child process con stdio.
- **Tool calling:** MCP over stdio, protocolo JSON-RPC estándar.
- **Inyección de contexto:** el orquestador pasa `context` como parámetro de `rmv_invoke`. No hay mecanismo especial de Claude Code involucrado — es parte del payload de la herramienta.
- **Lifecycle del proceso:** Claude Code gestiona el ciclo de vida del proceso (spawn al inicio, kill al cerrar). El proceso hereda el entorno del proceso padre y puede cargar `.env` con `--env-file-if-exists`.
- **Estado:** FUNCIONAL, validado en producción.

### GitHub Copilot (VS Code Extension)

- **Registro MCP:** VS Code 1.99+ soporta MCP servers vía `settings.json` con la clave `"mcp"` (dentro del workspace o a nivel usuario). Formato similar: `{ "servers": { "rmv-model-router": { "type": "stdio", "command": "node", "args": [...] } } }`.
- **Tool calling:** Copilot Agent Mode llama herramientas MCP en el chat. Requiere que el usuario active "Agent Mode" y que las herramientas MCP estén en la allowlist de Copilot.
- **Inyección de contexto:** Copilot no tiene un `Agent tool` nativo. El modelo del chat ES el orquestador. La estrategia de "roles Claude via Agent tool" no aplica: todos los roles tendrían que ir por `rmv_invoke`.
- **Lifecycle del proceso:** VS Code gestiona el proceso MCP vía stdio. Las variables de entorno deben configurarse en `settings.json` como `env: { ... }` o en el entorno del sistema.
- **Gaps específicos:** sin `Agent tool`, el esquema dual (Claude nativo + router para no-Claude) colapsa. Copilot no puede fanout paralelo de agentes.

### Hermes Agent

- **Registro MCP:** soporte MCP varía según el wrapper/runtime. En el contexto del proyecto (Pixel IA Office), Hermes se integra vía adaptador personalizado. La configuración MCP generalmente se hace vía archivo de configuración del agente o variables de entorno del runtime.
- **Tool calling:** Hermes usa function calling estándar OpenAI-compatible. Si su runtime expone las herramientas MCP como funciones OpenAI-compatible, `rmv_invoke` sería llamable.
- **Inyección de contexto:** sin `Agent tool` para fanout. El orquestador sería el propio LLM de Hermes, limitado a LLM puro.
- **Lifecycle del proceso:** depende del runtime. Si Hermes corre dentro de Claude Code como subagente, hereda toda la infraestructura.

### Google Antigravity

- **Registro MCP:** soporte MCP disponible pero los entornos tipo Antigravity tienden a preferir HTTP/SSE sobre stdio.
- **Tool calling:** usa Gemini models con function calling compatible con MCP si el runtime actúa como host MCP.
- **Inyección de contexto:** sin `Agent tool` nativo para roles Claude.
- **Lifecycle del proceso:** si requiere HTTP/SSE en vez de stdio, el servidor actual necesitaría un segundo transporte. El SDK de MCP soporta `SSEServerTransport` además de `StdioServerTransport`.

---

## Gaps de portabilidad

| Gap | Entorno afectado | Complejidad | Impacto |
|-----|-----------------|-------------|---------|
| Sin `Agent tool` nativo: arquitectura dual no existe | Copilot, Hermes standalone, Antigravity | ALTA | BLOQUEANTE para replicar orquestación completa |
| Registro MCP: formato varía por entorno | Copilot, Hermes, Antigravity | BAJA | Adaptable con documentación + config por entorno |
| Carga de `.env`: env del proceso padre puede no transferirse | Copilot, Hermes, Antigravity | MEDIA | Requiere configurar variables en la plataforma destino |
| Ruta relativa de `rmv.models.yaml` hardcodeada | Todos (si CWD cambia) | BAJA | Ya hay override via `RMV_MODELS_PATH` — usarla como primera clase |
| Transporte stdio vs HTTP/SSE | Antigravity (probable) | MEDIA | SDK MCP ya soporta SSEServerTransport; requiere modo HTTP en server |
| Node.js >= 22 como runtime | Todos | BAJA-MEDIA | Depende de si el entorno permite instalar Node |
| Fanout paralelo inexistente fuera de Claude Code | Copilot, Hermes, Antigravity | ALTA | Performance degradada; orquestador tendría que secuencializar |
| Roles `provider: claude` requieren Claude + herramientas de ejecución | Copilot (sin Claude backend), Hermes, Antigravity | ALTA | `rmv-vcs`, `rmv-uat`, `rmv-figma` son Claude-only por naturaleza |

---

## Partes ya portables (sin cambios)

1. **El servidor en sí** (`server.mjs` + `config.mjs` + adaptadores): Node.js puro con fetch estándar. Funciona en cualquier entorno con Node >= 22 y host MCP con stdio.
2. **Los tres adaptadores** (anthropic, ollama, openai-compatible): HTTP puro, sin dependencia del entorno agéntico.
3. **`rmv.models.yaml`**: configuración agnóstica al entorno.
4. **`rmv_health` y `rmv_list_models`**: herramientas de diagnóstico puras.
5. **Protocolo MCP sobre stdio**: soportado por Claude Code, VS Code (Copilot), y Hermes en modo integrado.
6. **Roles no-Claude** (developer/Ollama, qa/Ollama, documentation/Ollama): ya usan `rmv_invoke` y son portables.

---

## Riesgos

### Técnicos

1. **ALTO** — Ruptura del modelo de orquestación fuera de Claude Code: sin `Agent tool`, los roles ejecutores (vcs, uat, figma) simplemente no funcionan. El sistema es incompleto.
2. **MEDIO** — Transporte MCP: si Antigravity requiere SSE/HTTP, el servidor actual no levanta. Añadir `SSEServerTransport` es ~20 líneas pero implica gestionar puerto, CORS y auth del endpoint.
3. **MEDIO** — Gestión de credenciales: cada entorno tiene su propio mecanismo. Un secreto mal configurado detiene el router silenciosamente.
4. **BAJO** — Path del YAML: asume CWD = raíz del proyecto. Mitigación: `RMV_MODELS_PATH`.
5. **BAJO** — Versión de Node: entornos con Node 18 o 20 podrían funcionar parcialmente.

### Operativos

1. **ALTO** — Fragmentación de configuración: 4 entornos → 4 archivos de registro MCP distintos. La fuente de verdad (`rmv.models.yaml`) es única, pero el registro se duplica y desincroniza.
2. **MEDIO** — Expectativas de feature parity: usuarios esperarán el mismo nivel de orquestación que en Claude Code. La diferencia debe documentarse explícitamente.
3. **BAJO** — Ollama local: roles en Ollama asumen `localhost:11434`. No funciona en entornos cloud-first.

---

## Recomendación

**GO para Propose**, con scope acotado:

### En scope de HRN-04

1. **Modo multi-transporte:** soporte opcional HTTP/SSE vía `RMV_TRANSPORT=http` (para Antigravity y futuros entornos remotos).
2. **Configuraciones de registro por entorno:** archivos `.mcp.<env>.json` / `.vscode/mcp.json` / equivalentes documentados y generados.
3. **`RMV_MODELS_PATH` como primera clase:** documentado como variable mandatoria, validado al arranque.
4. **Matriz de capacidades por entorno:** qué roles funcionan en cada entorno (LLM puros vs ejecutores).

### Fuera de scope de HRN-04

Adaptar el **modelo de orquestación** para entornos sin `Agent tool` (fanout paralelo, roles ejecutores). Ese problema merece un Explore propio (HRN-05 o similar).
