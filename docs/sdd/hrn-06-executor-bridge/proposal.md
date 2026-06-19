# HRN-06 — Proposal: Executor Bridge (MCP Tool Proxy)

> Fecha: 2026-06-18

---

## Decisiones de diseño

### DD-1: Proceso separado — bridge ≠ router

`server.mjs` usa `StdioServerTransport`: su ciclo de vida está atado al proceso padre (Claude Code). Extenderlo con HTTP-SSE requeriría duplicar el servidor o añadir condicionales de transport que acoplan dos responsabilidades ortogonales. El bridge es un proceso Node.js independiente con su propio `HttpServerTransport` — esto preserva el principio de responsabilidad única y garantiza que un crash del bridge no afecta al router, ni viceversa.

### DD-2: Puerto del bridge

Puerto `3748`, bind exclusivo a `127.0.0.1`. El router ocupa `3747`; separar puertos permite correr ambos simultáneamente sin conflicto y hace evidente en logs/procesos cuál es cuál. Loopback-only es no negociable: el bridge ejecuta comandos shell reales; exponer `0.0.0.0` convertiría cualquier red local en superficie de ataque.

### DD-3: Tools expuestas — scope y límites

Cinco tools, todas síncrono-bloqueantes con timeout hard de 30 s:

| Tool | Descripción | Límite |
|---|---|---|
| `bash_exec` | Shell en `cwd` del proyecto | Sujeto a allowlist (DD-4) |
| `fs_read` | Lee archivo, retorna string UTF-8 | Paths bajo `PROJECT_ROOT` |
| `fs_write` | Escribe archivo (crea dirs intermedios) | Paths bajo `PROJECT_ROOT` |
| `fs_list` | Lista directorio con `node:fs/promises.readdir` | Sin `ls`; salida JSON |
| `git_exec` | `bash_exec` filtrado a `git *` | Solo subcomandos git |

`fs_read`/`fs_write`/`fs_list` resuelven paths contra `PROJECT_ROOT` y rechazan `../` traversal antes de tocar disco.

### DD-4: Seguridad

- **Loopback-only**: bind `127.0.0.1:3748`. No configurable vía env para evitar override accidental.
- **Allowlist de comandos para `bash_exec`**: lista blanca de prefijos (`node`, `npm`, `npx`, `git`). Cualquier comando fuera de la lista retorna error `COMMAND_NOT_ALLOWED` sin ejecución.
- **Working directory fijo**: `bash_exec` hereda `PROJECT_ROOT`; no acepta parámetro `cwd` del caller.
- **Sin shell injection**: argumentos pasados como array a `child_process.spawn` (no `exec` con string concatenado).

### DD-5: Variable de arranque

`RMV_BRIDGE_PORT` (default `3748`). El entorno externo registra el bridge como servidor MCP apuntando a `http://127.0.0.1:${RMV_BRIDGE_PORT}/sse`. Se documenta en `rmv.bridge/README.md` con el snippet de config para Copilot / Hermes. El bridge se levanta con `node rmv.bridge/server.mjs` — no modifica el arranque del router existente.

### DD-6: Backward compat — Claude Code no necesita el bridge

Claude Code tiene `Agent` tool nativo; los 4 executor corren directamente. El bridge es **opt-in**: solo se levanta si el entorno externo lo necesita. Sin `RMV_BRIDGE_PORT` definido en el proceso, el bridge ni siquiera existe. No hay cambios en `package.json` scripts principales ni en el flujo actual.

### DD-7: Relación con `rmv_invoke` — guard se mantiene

El guard `EXECUTOR_ROLE` en `server.mjs:40-44` permanece intacto. Su razón de existir — evitar que entornos sin herramientas reales invoquen executor roles y fallen silenciosamente — sigue siendo válida. El bridge NO llama `rmv_invoke`; es una ruta alternativa ortogonal. Ambos coexisten sin acoplamiento.

---

## Riesgos

| ID | Riesgo | Mitigación |
|---|---|---|
| R-1 | Inyección de comandos vía `bash_exec` | `spawn` con array de args + allowlist de prefijos; rechaza shell metacaracteres en validación Zod |
| R-2 | Bridge expuesto en red no loopback | Bind hardcodeado a `127.0.0.1`; no override por env; test de arranque verifica la dirección de bind |
| R-3 | Entorno sin Node >=22 instalado | Documentar prerequisito; el bridge falla fast con mensaje claro en stderr; no silencia el error |
| R-4 | Backward compat rota (bridge introduce deps nuevas) | El bridge vive en `rmv.bridge/` con su propio `package.json`; no toca deps del router; `npm install` en raíz no lo afecta |

---

## Out of scope

- GUI / dashboard para monitoreo del bridge
- Autenticación JWT u OAuth (innecesaria en loopback; agrega complejidad sin ganancia real)
- Proxy de llamadas a Claude API (el bridge solo provee tools locales; el LLM razona en el entorno externo)
- Modificaciones a `rmv_invoke`, `server.mjs` o `rmv.config/rmv.models.yaml` — el router no cambia
