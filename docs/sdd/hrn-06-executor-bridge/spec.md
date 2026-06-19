# HRN-06 — Spec: Executor Bridge (MCP Tool Proxy)

> Fecha: 2026-06-18

---

## Criterios de aceptación funcionales

**F1** — El bridge arranca en `127.0.0.1:3748` y responde con `200 OK` al endpoint `GET /health` dentro de 2 s.

**F2** — `bash_exec` ejecuta un comando de la allowlist (ej. `node --version`) y retorna `stdout`, `stderr` y `exitCode` correctos.

**F3** — `fs_read` retorna el contenido de un archivo bajo `PROJECT_ROOT` como string UTF-8.

**F4** — `fs_write` escribe o sobreescribe un archivo bajo `PROJECT_ROOT` y retorna confirmación de bytes escritos.

**F5** — `fs_list` lista las entradas de un directorio bajo `PROJECT_ROOT` usando `node:fs` (sin shell) y retorna un array de nombres.

**F6** — `git_exec` ejecuta un subcomando de la allowlist (ej. `git status`) y retorna su salida; rechaza subcomandos fuera de la allowlist con `GIT_SUBCOMMAND_DENIED`.

**F7** — `bash_exec` con un prefijo fuera de la allowlist retorna error estructurado `COMMAND_NOT_ALLOWED` sin ejecutar el proceso.

**F8** — `fs_read`, `fs_write` y `fs_list` con una ruta que escape `PROJECT_ROOT` retornan error `PATH_TRAVERSAL_DENIED` sin acceder al filesystem.

**F9** — Requests sin header `X-Bridge-Token` válido reciben `401` sin ejecutar ninguna tool.

**F10** — `rmv_invoke` del router rechaza roles executor con el guard existente (`server.mjs:40-44`); la respuesta de error no cambia (regresión).

**F11** — Una sesión Claude Code sin `rmv.bridge` configurado completa el ciclo normal sin errores (backward compat).

---

## Criterios de calidad

**Q1** — Tests unitarios para cada tool (`bash_exec`, `fs_read`, `fs_write`, `fs_list`, `git_exec`) con mocks de `child_process` y `node:fs`.

**Q2** — Tests de seguridad: path traversal en las tres tools de filesystem, intento de command injection, comando fuera de allowlist, subcomando git peligroso, request sin token.

**Q3** — Cobertura: happy path + al menos un error path por tool.

**Q4** — Suite pasa con `node --test` sin flags adicionales.

---

## Criterios de seguridad

**S1** — `bash_exec` usa `spawn(cmd, argsArray, { shell: false })` (array); nunca `exec(string)`. [CRÍTICO]

**S2** — La allowlist valida el binario con `===` estricto contra `["node", "npm", "npx", "git"]`. No `startsWith`. Comparación ocurre ANTES de llamar `spawn`. [CRÍTICO]

**S3** — Toda ruta se canonicaliza con `path.resolve()` y se valida con `resolvedPath.startsWith(PROJECT_ROOT + path.sep)` antes de cualquier operación filesystem. Symlinks se resuelven con `fs.realpath()` y se re-validan. [CRÍTICO]

**S4** — El servidor escucha exclusivamente en `127.0.0.1:3748` — hardcodeado, no configurable vía env. Test de arranque afirma la dirección de bind. [ALTO]

**S5** — Los mensajes de error no incluyen stack traces, variables de entorno, contenido de archivos ni paths absolutos. [ALTO]

**S6** — Cada `spawn` tiene timeout de 30 s (default). Al vencer: `SIGTERM`, luego `SIGKILL` tras 2 s. El proceso hijo nunca queda zombie. [ALTO]

**S7** — `git_exec` valida el primer argumento contra allowlist de subcomandos seguros: `["status", "diff", "log", "add", "commit", "push", "pull", "fetch", "checkout", "branch", "merge", "rebase", "stash", "tag"]`. `git config`, `git clone` y subcomandos no listados retornan `GIT_SUBCOMMAND_DENIED`. [ALTO]

**S8** — Token efímero generado con `crypto.randomBytes(32).toString("hex")` al arranque del bridge. Requerido en cada request como header `X-Bridge-Token`. Token impreso en stderr al inicio (no en stdout/SSE). [MEDIO]

---

## Criterios de documentación

**D1** — `rmv.bridge/README.md`: variables de entorno, comando de arranque, snippet de config para Copilot / Hermes / Antigravity, instrucción de cómo obtener el token efímero.

**D2** — `docs/HARNESS.md` incluye sección "Executor Bridge" con tabla de tools y referencia al README.

**D3** — `docs/sdd/backlog.md` marca HRN-06 como `[DONE]`.

---

## Definition of Done

- [ ] F1–F11 verificados
- [ ] Q1–Q4: `node --test` verde, 0 skip
- [ ] S1–S3 confirmados por code review (CRÍTICOS — bloquean avance si fallan)
- [ ] S4–S8 verificados por test o code review
- [ ] D1: `rmv.bridge/README.md` completo
- [ ] D2: sección bridge en `docs/HARNESS.md`
- [ ] D3: HRN-06 `[DONE]` en backlog
- [ ] Secret-scan pre-commit PASS
- [ ] PR sin findings críticos/altos abiertos

---

## Out of scope

- Autenticación TLS / JWT / OAuth entre bridge y clientes
- Rate limiting o throttling de requests
- Soporte multi-tenant o multi-project simultáneo
- Cambios al router `rmv.router/server.mjs`
- UI o dashboard de monitoreo del bridge
- Proxy de llamadas a Claude API (el bridge solo provee tools)
