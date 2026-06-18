# Backlog — IA Develop Harness v0.5.x

> Fecha: 2026-06-18
> Priorización: valor × riesgo / esfuerzo

## HRN-01 — Script de onboarding `[DONE]` ★★★

**Prioridad**: 1 — Mayor barrera de adopción; esfuerzo medio, riesgo bajo.

Script cross-platform (PowerShell + Bash/sh) que instala el harness en un comando.

**Criterios de aceptación**:
- El equipo instala con un comando: `gh release download --repo rolmymv/rmv-harness --pattern "*.tar.gz" --pattern "SHA256SUMS" && sha256sum --check SHA256SUMS && bash install.sh` (Unix) o el equivalente PowerShell con `Get-FileHash`
- El script verifica el hash SHA256 del tarball antes de ejecutar nada — pipe-to-shell sin verificación está prohibido (R5)
- Valida prerequisitos: Node >= 22, gh CLI autenticado con acceso al repo, engram (warning si falta, no error)
- Muestra resumen de qué instaló y qué falta configurar (env vars pendientes)
- Idempotente: re-ejecutar detecta versión instalada y actualiza o salta sin romper nada
- El release publica `SHA256SUMS` junto al tarball (R3 — integridad mínima: sha256sum verificable por el script)

---

## HRN-02 — Skill discovery automático `[DONE]` ★★★

**Prioridad**: 2 — Mejora UX en cada sesión; esfuerzo medio, riesgo bajo.

Hook o mecanismo que detecta las skills disponibles en `~/.claude/skills/` al inicio de sesión.

**Criterios de aceptación**:
- Al iniciar Claude Code, las skills `rmv-*` están disponibles sin comando manual
- Nuevas skills agregadas al directorio se detectan en la próxima sesión
- No añade latencia perceptible al arranque

---

## HRN-03 — README público estructurado `[DONE]` ★★

**Prioridad**: 3 — Comunica arquitectura y valor diferencial; esfuerzo bajo, riesgo nulo.

README.md que describe el harness: arquitectura, roles, ciclo SDD, DevSecOps y cómo arrancarlo.

**Criterios de aceptación**:
- Explica los 18 roles y el ciclo SDD en < 2 pantallas
- Tiene tabla de proveedores y cómo configurar cada uno
- Incluye diagrama de arquitectura (ASCII)
- Referencia el script de onboarding (depende de HRN-01)

---

## HRN-04 — Portabilidad del router (transport dual stdio/HTTP-SSE) `[DONE]` ★★★

**Prioridad**: 4 — Amplia alcance del harness a 4 entornos agénticos; esfuerzo alto, riesgo alto.

Transport dual stdio/HTTP-SSE para operar `rmv-model-router` en Claude Code, VS Code Copilot,
Hermes Agent y Google Antigravity sin cambios de API ni config existente.

**Criterios de aceptación**:
- Transport dual activado por `RMV_TRANSPORT=http`; stdio por defecto — ✅
- Bind HTTP-SSE exclusivo a loopback (`127.0.0.1`) — ✅
- Validación de `RMV_MODELS_PATH` al startup con `exit(1)` y mensaje accionable — ✅
- Registros de config para VS Code (`.vscode/mcp.json`), Hermes y Antigravity — ✅
- 15/15 tests pass; secret-scan PASS; security gate PASS; backward compat confirmada — ✅

---

## HRN-05 — Orquestación multi-agente sin Agent tool `[DONE]` ★★

**Prioridad**: 5 — Desacopla el harness de la herramienta nativa `Agent` de Claude Code,
habilitando coordinación de 14 roles `llm-pure` desde cualquier entorno agéntico.

Implementación del campo `execution_mode` (llm-pure | executor) en `rmv.models.yaml`. Los 14
roles LLM-puros son invocables vía `rmv_invoke` desde cualquier entorno. Los 4 roles `executor`
(rmv-orchestrator, rmv-vcs, rmv-uat, rmv-figma) siguen requiriendo `Agent tool` → HRN-06.

**Criterios de aceptación**:
- `execution_mode` en los 18 roles del YAML — ✅
- `resolveBinding` expone `executionMode` — ✅
- `rmv_list_models` incluye `execution_mode` — ✅
- `rmv_invoke` rechaza roles executor con `EXECUTOR_ROLE` — ✅
- 19/19 tests pass; secret-scan PASS; backward compat confirmada — ✅

---

## HRN-06 — Executor bridge: portabilidad de roles executor `[BACKLOG]` ★★

**Prioridad**: 6 — Completa la portabilidad del harness habilitando los 4 roles `executor`
(`rmv-orchestrator`, `rmv-vcs`, `rmv-uat`, `rmv-figma`) en entornos sin `Agent tool` nativo;
esfuerzo muy alto, riesgo muy alto.

Los roles `executor` necesitan herramientas reales (Bash, FS, MCP figma-console). Para operar
desde Copilot/Hermes/Antigravity se necesita un "executor bridge": un proceso Claude local
accesible vía MCP que acepte tool-calls y ejecute herramientas en el entorno del desarrollador.

**Criterios de aceptación**:
- Proceso bridge Claude local expone herramientas Bash/FS vía MCP-over-SSE
- `rmv-vcs` puede ejecutar git desde Copilot/Hermes vía el bridge
- `rmv-uat` puede lanzar procesos desde el bridge
- El bridge solo acepta conexiones loopback (seguridad)
- Backward compat: flujo en Claude Code no se rompe
- 100% tests pass; security gate PASS

---

## Ledger

| Fecha | Evento |
|-------|--------|
| 2026-06-17 | Charter creado. Backlog inicial con 4 slices post-análisis comparativo. |
| 2026-06-17 | HRN-01, HRN-02, HRN-03: READY. HRN-04: BACKLOG. |
| 2026-06-17 | HRN-01, HRN-02, HRN-03: ciclo SDD completo. Released as v0.3.1. HRN-04: remains BACKLOG. |
| 2026-06-18 | HRN-04 promovido a READY e iniciado. Transport dual stdio/HTTP-SSE, 4 entornos. |
| 2026-06-18 | HRN-04: ciclo SDD completo — 15/15 tests, todos los gates pasados. Released as v0.4.0. HRN-05 añadido al backlog. |
| 2026-06-18 | HRN-05 promovido a READY e iniciado. execution_mode field, 14 roles llm-pure portables. |
| 2026-06-18 | HRN-05: ciclo SDD completo — 19/19 tests, todos los gates pasados. Released as v0.5.0. HRN-06 añadido al backlog. |
