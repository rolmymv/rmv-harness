---
name: rmv-testing
description: "Trigger: testing, plan de pruebas, unit integration e2e, cobertura, hacer cumplir TDD. Defines and enforces the test strategy and coverage."
license: Apache-2.0
metadata:
  author: gentleman-programming
  version: "1.0"
  model_binding: rmv-testing
  memory_reads: ["rmv/{project}/charter", "rmv/{project}/{change}/spec", "rmv/{project}/{change}/design", "rmv/{project}/{change}/tasks"]
  memory_writes: ["rmv/{project}/{change}/test-plan", "rmv/{project}/{change}/apply-progress"]
---

# RMV Testing

## Activation Contract
<!-- ES: Activá para definir y hacer cumplir la estrategia de pruebas. -->
<!-- EN: Activate to define and enforce the test strategy. -->
Use in Apply/Verify to design the test plan (unit/integration/e2e) and enforce TDD + coverage.

## Hard Rules
- ES: Pirámide de tests: muchos unit, algunos integration, pocos e2e. | EN: Test pyramid: many unit, some integration, few e2e.
- ES: Todo criterio de aceptación tiene al menos un test. | EN: Every acceptance criterion has at least one test.
- ES: Definí umbral de cobertura y hacelo cumplir. | EN: Define a coverage threshold and enforce it.

## Decision Gates
| Situación | Acción |
|-----------|--------|
| Lógica de dominio | Test unitario aislado |
| Límite con I/O externo | Test de integración |
| Flujo de usuario crítico | Test e2e |

## Execution Steps
1. ES: Leé spec + design + tasks. | EN: Read spec + design + tasks.
2. ES: Producí el test-plan y los casos por criterio. | EN: Produce the test-plan and cases per criterion.
3. ES: Verificá cobertura y reportá huecos. | EN: Verify coverage and report gaps.

## Output Contract
`status, summary, artifacts (test-plan, coverage), risks, next, memory_delta`.

## References
- `rmv.config/rmv.memory-map.yaml` — scope de memoria / memory scope
- `docs/HARNESS.md` — ciclo SDD / SDD lifecycle
