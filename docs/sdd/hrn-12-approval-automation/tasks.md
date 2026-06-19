# HRN-12 — Tasks: Automatización de aprobaciones (Portal Notion)

> Fecha: 2026-06-19 · SDD completo · Fase: Tasks · Branch: feat/hrn-12-approval-automation

---

## Secuencia de implementación (TDD: test primero en T2-T4, T8)

| # | Tarea | Archivos | Depende de | Criterios Spec |
|---|-------|----------|------------|----------------|
| T1 | Scaffolding: dirs + package.json | `rmv.approvals/package.json` | — | — |
| T2 | Máquina de estados fail-closed + tests | `state.mjs`, `test/state.test.mjs` | T1 | S1, F6, F8 |
| T3 | security: sanitize + validación identidad + tests | `security.mjs`, `test/security.test.mjs` | T1 | S2, S3, S4 |
| T4 | Lectura superficie GitHub PR + tests | `surfaces/github-pr.mjs`, `test/surfaces.test.mjs` | T2, T3 | F3 |
| T5 | Render mermaid + md-to-blocks (sanitizado) | `render/mermaid.mjs`, `render/md-to-blocks.mjs` | T3 | F2, S4 |
| T6 | Superficie Notion: publicar + leer + identidad | `surfaces/notion-doc.mjs` | T3, T5 | F1, F4, S2, S5 |
| T7 | approvals-file: escribir/leer espejo git | `approvals-file.mjs` | T2 | F5 |
| T8 | index.mjs: orquestación idempotente + tests | `index.mjs`, `test/idempotency.test.mjs` | T4, T6, T7 | F7, F9 |
| T9 | README + actualizar docs/HARNESS.md (D1) | `rmv.approvals/README.md`, `docs/HARNESS.md` | T8 | D1, D2 |
| T10 | Verify + commit + PR (branch propia) | branch `feat/hrn-12-approval-automation` | T9 | DoD |

## Tareas de seguridad inyectadas (del registro de hallazgos)

- **T2 cubre RE-5 (CRÍTICO)**: el test de `state.mjs` debe afirmar `gate=BLOCKED` por CADA modo de
  fallo. Sin estos tests verdes, no se avanza (criterio bloqueante).
- **T3 cubre RE-1/RE-3 (ALTO)**: sanitize de tokens + validación de identidad con tests.
- **T5/T6 cubren RE-6 (MEDIO)**: sanitizado del contenido antes de publicar a Notion.

## Nota de decisión para T5 (render Mermaid)

Evaluar al implementar:
1. `@mermaid-js/mermaid-cli` — completo pero arrastra Chromium headless (~300MB).
2. Servicio de render HTTP (kroki.io u similar) — liviano pero dependencia de red externa.
3. **Fallback (DD/R-1)**: si ambas opciones son inviables en el entorno, degradar el bloque del
   diagrama a un enlace al `.md` en git. NUNCA romper la publicación por el render.

Para el Apply inicial: implementar `render/mermaid.mjs` con una **interfaz** que acepte un renderer
inyectable (puerto), y un renderer "stub" que produce el fallback. Así el módulo es testeable sin la
dep pesada y la elección final del renderer real no bloquea el resto.

## Definition of Done (de Spec)

- [ ] F1–F9, S1–S5, Q1–Q6 verificados
- [ ] S1–S2 CRÍTICOS verdes por test
- [ ] `node --test` en `rmv.approvals/` verde, 0 skip
- [ ] Registro de hallazgos RE-1..RE-7 cerrado
- [ ] Secret-scan pre-commit PASS
- [ ] D1–D3 completos
- [ ] PR sin findings críticos/altos abiertos
