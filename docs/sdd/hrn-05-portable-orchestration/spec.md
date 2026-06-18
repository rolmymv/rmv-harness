# HRN-05 — Spec: Orquestación Portable

> Fecha: 2026-06-18

## Criterios de aceptación

### Funcionales

| ID | Criterio |
|----|----------|
| F1 | `rmv.models.yaml` tiene `execution_mode` en 18 roles: 14 `llm-pure`, 4 `executor` |
| F2 | `resolveBinding(role)` devuelve `executionMode` en el objeto de binding |
| F3 | `rmv_list_models` incluye `execution_mode` en cada entrada del JSON de respuesta |
| F4 | `rmv_invoke` sobre rol `executor` retorna `isError: true` con código `EXECUTOR_ROLE` |
| F5 | `rmv_invoke` sobre cualquier rol `llm-pure` (incluidos `provider: claude`) funciona end-to-end cuando `ANTHROPIC_API_KEY` está presente |
| F6 | La SKILL `rmv-orchestrator` despacha por `executionMode`: `llm-pure` → `rmv_invoke`; `executor` → `Agent tool` o error claro |
| F7 | `rmv_list_models` es la fuente de verdad que cualquier entorno consulta para saber qué roles puede invocar |

### Calidad

| ID | Criterio |
|----|----------|
| Q1 | `resolveBinding` devuelve `executionMode` correcto para roles `llm-pure` y `executor` |
| Q2 | Todos los 14 roles `llm-pure` verificados en test |
| Q3 | Todos los 4 roles `executor` verificados en test |
| Q4 | 19/19 tests pass sin regresión |

### Seguridad

| ID | Criterio |
|----|----------|
| S1 | `rmv_invoke` sobre executor NO ejecuta ninguna llamada LLM — falla antes del dispatch |
| S2 | Secret-scan pre-commit PASS — sin API keys hardcodeadas |

### Documentación

| ID | Criterio |
|----|----------|
| D1 | `docs/HARNESS.md` sección routing actualizada con tabla `execution_mode` por entorno |
| D2 | SKILL `rmv-orchestrator` actualizada con nueva lógica de despacho |
| D3 | `docs/sdd/backlog.md`: HRN-05 `[DONE]`, HRN-06 `[BACKLOG]` añadido |

## Out of scope

- Executor bridge para `rmv-vcs`, `rmv-uat`, `rmv-figma` en entornos no-Claude → HRN-06
- Autenticación en el endpoint HTTP-SSE
- Orquestación completa del ciclo SDD desde Copilot/Hermes (requiere HRN-06)
- Cambios en `adapters/` (anthropic, ollama, openai-compatible)

## Definition of Done

- [ ] F1–F7 verificados
- [ ] Q1–Q4: `node --test` 19/19 pass
- [ ] S1–S2: secret-scan PASS
- [ ] D1–D3: artefactos en `docs/sdd/` + engram
