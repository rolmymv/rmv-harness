# HRN-05 — Tasks: Orquestación Portable

> Fecha: 2026-06-18

## Work units

| ID | Tarea | Archivo | Dependencias |
|----|-------|---------|--------------|
| T1 | Añadir `execution_mode` a 18 roles | `rmv.config/rmv.models.yaml` | — |
| T2 | Exponer `executionMode` en `resolveBinding` | `rmv.router/config.mjs` | T1 |
| T3 | Guard `EXECUTOR_ROLE` en `rmv_invoke` + `execution_mode` en `rmv_list_models` | `rmv.router/server.mjs` | T2 |
| T4 | 4 tests nuevos de `executionMode` | `rmv.router/test/adapters.test.mjs` | T2, T3 |
| T5 | `node --test` → 19/19 pass | — | T4 |
| T6 | Secret-scan gate | — | T3 |
| T7 | Actualizar lógica de despacho | `~/.claude/skills/rmv-orchestrator/SKILL.md` | — |
| T8 | Actualizar sección routing | `docs/HARNESS.md` | — |
| T9 | Artefactos SDD + backlog HRN-06 | `docs/sdd/hrn-05-*/`, `docs/sdd/backlog.md` | T5–T8 |
| T10 | Commit + PR | branch `feat/hrn-05-portable-orchestration` | T9 |

## Estado final

- T1–T9: ✅ COMPLETADOS
- T10: pendiente commit + PR
