# HRN-05 — Proposal: Orquestación Portable

> Fecha: 2026-06-18

## Decisiones de diseño

**DD-1 — Campo `execution_mode` en el schema de roles**
Añadir `execution_mode: llm-pure | executor` a cada rol en `rmv.models.yaml`.
Default: `llm-pure`. Hace explícita la distinción que antes era implícita en la SKILL.

**DD-2 — Router maneja roles `provider: claude` vía adaptador anthropic**
El adaptador `anthropic.mjs` ya tiene todo lo necesario. El router acepta cualquier rol
independientemente de su `provider`. Sin cambios en `adapters/`.

**DD-3 — Lógica de despacho: `execution_mode` > `provider`**
- `execution_mode: executor` → `Agent tool` (solo Claude Code) o error claro en otros entornos
- `execution_mode: llm-pure` → siempre `rmv_invoke` vía router, sin importar el entorno

**DD-4 — `config.mjs` expone `executionMode` en `resolveBinding`**
`resolveBinding(role)` incluye `executionMode`. El router lo retorna en `rmv_list_models`
para que cualquier entorno sepa qué roles puede ejecutar antes de intentar el despacho.

**DD-5 — Guard en `rmv_invoke` para roles executor**
`rmv_invoke` sobre un rol `executor` retorna `isError: true` con código `EXECUTOR_ROLE`.
Falla rápido y limpio — no intenta la llamada LLM.

**DD-6 — Capa B → HRN-06**
`rmv-vcs`, `rmv-uat`, `rmv-figma`, `rmv-orchestrator` marcados `execution_mode: executor`.
No se tocan en HRN-05.

**DD-7 — Backward compat garantizada**
Claude Code sigue usando `Agent tool` para roles `executor`. Los roles `llm-pure` que antes
también pasaban por `Agent tool` en Claude Code ahora van por `rmv_invoke` (más eficiente).
Comportamiento observable idéntico desde la perspectiva del usuario.

## Riesgos

| ID | Riesgo | Mitigación |
|----|--------|------------|
| R1 | Entorno llama `rmv_invoke` sobre executor → error silencioso | Guard retorna `EXECUTOR_ROLE` explícito |
| R2 | API key Anthropic no disponible en proceso HTTP-SSE | `rmv_health` ya verifica `key_present` |
| R3 | Skills de terceros ignoran `executionMode` | Documentado en HARNESS.md; error descriptivo del router |
