# HRN-04 Spec — Portabilidad rmv-model-router

> Fecha: 2026-06-18
> Fase: Spec
> Slice: HRN-04 — Soporte multi-agente

## Criterios de aceptación funcionales (F)

**F1 — Arranque stdio (baseline intacto)**
Cuando `RMV_TRANSPORT` no está definido o es `stdio`, `server.mjs` instancia `StdioServerTransport` y el router responde a herramientas MCP por stdin/stdout. Claude Code sigue funcionando sin cambios de configuración.

**F2 — Arranque HTTP/SSE condicional**
Cuando `RMV_TRANSPORT=http`, `server.mjs` instancia `SSEServerTransport` escuchando en `localhost:RMV_PORT` (default `3747`). El proceso imprime en stderr la URL exacta del endpoint al iniciar.

**F3 — Puerto configurable**
Cuando `RMV_TRANSPORT=http` y `RMV_PORT=<N>` está definido, el servidor escucha en el puerto `N`. El default `3747` aplica solo cuando `RMV_PORT` está ausente.

**F4 — Validación de `RMV_MODELS_PATH` al startup**
Si `RMV_MODELS_PATH` apunta a un archivo que no existe o no es legible, el proceso termina con código de salida distinto de cero y emite un mensaje que incluye la ruta evaluada y la acción correctiva (`RMV_MODELS_PATH=/ruta/correcta/rmv.models.yaml`).

**F5 — Registro Copilot**
`.vscode/mcp.json` declara el servidor con transport `stdio`, comando `node` y `${workspaceFolder}/rmv.router/server.mjs`. VS Code Copilot puede descubrir y conectarse al router sin configuración manual adicional.

**F6 — Registro Hermes**
`rmv.config/hermes-mcp.json` declara el servidor con transport `stdio`, ruta absoluta resuelta en `RMV_MODELS_PATH`. Hermes Agent puede conectarse al router.

**F7 — Registro Antigravity**
`rmv.config/antigravity-mcp.json` declara el servidor con transport `sse` y URL `http://localhost:3747/sse` (o la que resulte de `RMV_PORT`). Google Antigravity puede conectarse cuando el router corre en modo HTTP.

---

## Criterios de calidad (Q)

**Q1 — Backward compatibility absoluta**
`.mcp.json` raíz, `config.mjs` y todos los adapters permanecen idénticos al estado pre-HRN-04. Ningún consumidor Claude Code existente requiere cambio de configuración.

**Q2 — Mensaje de error accionable**
El mensaje de fallo por `RMV_MODELS_PATH` inválido es legible por humanos, referencia la variable de entorno por nombre y no expone stack trace al stderr por defecto.

**Q3 — Inicio limpio en ambos modos**
`node rmv.router/server.mjs` (stdio) y `RMV_TRANSPORT=http node rmv.router/server.mjs` (HTTP) terminan el bootstrap en menos de 2 segundos en hardware de desarrollo estándar sin errores en stderr cuando la configuración es válida.

---

## Criterios de seguridad (S)

**S1 — HTTP bind solo a loopback**
En modo `RMV_TRANSPORT=http`, `SSEServerTransport` enlaza exclusivamente a `127.0.0.1`. Cualquier bind a `0.0.0.0` o interfaz de red externa es un defecto bloqueante.

**S2 — Sin secrets en configs commiteadas**
`.vscode/mcp.json`, `rmv.config/hermes-mcp.json` y `rmv.config/antigravity-mcp.json` no contienen API keys, tokens ni contraseñas. Cualquier credencial referenciada usa variables de entorno declaradas por nombre.

**S3 — Archivos de config versionables**
Los tres archivos de registro de entornos no están en `.gitignore` — son config de entorno, no secrets.

---

## Criterios de documentación (D)

**D1 — Matriz de capacidades en docs**
`docs/HARNESS.md` incluye tabla con las 4 combinaciones entorno×transport (Claude Code stdio, Copilot stdio, Hermes stdio, Antigravity SSE) y la variable de entorno / archivo de config correspondiente.

**D2 — `.env.example` actualizado**
`.env.example` expone `RMV_TRANSPORT` y `RMV_PORT` con valores de ejemplo y comentario bilingüe (ES/EN) que explica cuándo activar cada uno.

---

## Fuera de alcance (explícito)

- Autenticación o autorización sobre el endpoint HTTP/SSE.
- Soporte de transport WebSocket u otros distintos de `stdio` y `SSE`.
- Cambios en `config.mjs`, adapters o lógica de routing de modelos.
- Integración con entornos distintos de los 4 declarados.
- Hot-reload del YAML de modelos en runtime.
- Publicación del servidor como paquete npm.
- Adaptar el modelo de orquestación (Agent tool) para entornos sin Claude Code → candidato HRN-05.

---

## Definition of Done

- [ ] F1–F7 verificados manualmente o con test de integración documentado.
- [ ] `node --test` pasa sin regresiones en `rmv.router/`.
- [ ] `git diff --stat` no muestra cambios en `.mcp.json`, `config.mjs` ni adapters (Q1).
- [ ] S1 confirmado con `netstat`/`ss` durante prueba HTTP.
- [ ] S2 confirmado: `rg "(key|token|secret|password)" rmv.config/ .vscode/` sin hits.
- [ ] `.env.example` actualizado (D2) y matriz en `docs/HARNESS.md` (D1).
- [ ] PR aprobado por `rmv-code-review` sin hallazgos críticos o altos abiertos.
- [ ] `rmv-vcs` ejecutó el commit con mensaje convencional; sin push directo a `main`.
