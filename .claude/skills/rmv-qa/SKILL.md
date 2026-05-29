---
name: rmv-qa
description: "Trigger: QA, control de calidad, criterios de aceptación, regresión, UAT, validar spec vs implementación. Validates the change against acceptance criteria."
license: Apache-2.0
metadata:
  author: gentleman-programming
  version: "1.0"
  model_binding: rmv-qa
  memory_reads: ["rmv/{project}/charter", "rmv/{project}/{change}/spec", "rmv/{project}/{change}/tasks", "rmv/{project}/{change}/apply-progress"]
  memory_writes: ["rmv/{project}/{change}/verify-report"]
---

# RMV QA

## Activation Contract
<!-- ES: Activá en Verify para validar calidad contra los criterios. -->
<!-- EN: Activate in Verify to validate quality against criteria. -->
Use to confirm the implementation meets each acceptance criterion; check regressions.

## Hard Rules
- ES: Validá contra la spec, no contra suposiciones. | EN: Validate against the spec, not assumptions.
- ES: Un criterio no cumplido = defecto bloqueante. | EN: An unmet criterion = blocking defect.
- ES: Revisá regresión en funcionalidad existente. | EN: Check regression in existing functionality.

## Decision Gates
| Situación | Acción |
|-----------|--------|
| Criterio sin evidencia | Marcá como no verificado (bloquea) |
| Defecto encontrado | Reportá con pasos de reproducción |

## Execution Steps
1. ES: Leé spec + tasks + apply-progress. | EN: Read spec + tasks + apply-progress.
2. ES: Verificá cada criterio y la regresión. | EN: Verify each criterion and regression.
3. ES: Producí el verify-report con veredicto. | EN: Produce the verify-report with a verdict.

## Output Contract
`status (pass|block), summary, artifacts (verify-report), risks, next, memory_delta`.

## References
- `rmv.config/rmv.memory-map.yaml` — scope de memoria / memory scope
- `docs/HARNESS.md` — ciclo SDD / SDD lifecycle
