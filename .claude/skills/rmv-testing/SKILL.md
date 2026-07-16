---
name: rmv-testing
description: "Trigger: testing, plan de pruebas, unit integration e2e, cobertura, hacer cumplir TDD, patrones de prueba, table-driven, golden files. Defines and enforces stack-agnostic test strategy and coverage."
license: Apache-2.0
metadata:
  author: RMV
  version: "2.0"
  model_binding: rmv-testing
  memory_reads: ["rmv/{project}/charter", "rmv/{project}/{change}/spec", "rmv/{project}/{change}/design", "rmv/{project}/{change}/tasks"]
  memory_writes: ["rmv/{project}/{change}/test-plan", "rmv/{project}/{change}/apply-progress"]
---

# RMV Testing

## Activation Contract
<!-- ES: Activá para definir y hacer cumplir la estrategia de pruebas. -->
<!-- EN: Activate to define and enforce the test strategy. -->
Use in Apply/Verify to design the test plan (unit/integration/e2e), enforce TDD + coverage, y aplicar los principios de diseño de tests en CUALQUIER stack.

## Hard Rules
- ES: Pirámide de tests: muchos unit, algunos integration, pocos e2e. | EN: Test pyramid.
- ES: Todo criterio de aceptación tiene al menos un test. | EN: Every acceptance criterion has a test.
- ES: Definí umbral de cobertura y hacelo cumplir. | EN: Define and enforce coverage threshold.
- ES: **Los principios de diseño (abajo) son agnósticos de stack.** La SINTAXIS concreta se resuelve por la jerarquía, NUNCA se pre-escribe un método por lenguaje. | EN: Design principles are stack-agnostic; concrete syntax is resolved via the hierarchy, never pre-written per language.

## Principios de diseño de tests / Test design principles (universales)
- ES: **Parametrizá los casos** — un test, muchos escenarios (table-driven / `.each` / `parametrize`). | EN: Parametrize cases.
- ES: **Probá comportamiento y transiciones de estado, no trivias de implementación.** | EN: Test behavior/state, not implementation trivia.
- ES: **Nombrá por escenario, no por mecánica del input.** | EN: Name by scenario, not input mechanics.
- ES: **Aislá el entorno:** filesystem temporal, sin depender del home/entorno real. | EN: Isolate the environment (temp FS, no real home).
- ES: **Separá unit de integration;** lo lento/externo es saltable (modo short). | EN: Separate unit vs integration; slow/external is skippable.
- ES: **Snapshots deterministas** (golden): se actualizan por el flujo `-update` del stack, nunca a mano. | EN: Deterministic snapshots, updated via the stack's update flow.
- ES: **Mockeá en los bordes** de sistema/comando, no la lógica interna. | EN: Mock at system/command boundaries.

## Resolución de sintaxis por stack / Per-stack syntax resolution (jerarquía)
ES: Los principios son UNO; su sintaxis varía por stack. Resolvéla en este orden — **Context7 es un
acelerador para casos difíciles, no la fuente por defecto** (tiene tope de llamadas):
| Orden | Fuente | Costo |
|-------|--------|-------|
| 1º | **Imitá los tests existentes del proyecto** (su framework y convención) | 0 llamadas |
| 2º | **Conocimiento del modelo** (Jest, Vitest, pytest, JUnit, go test... ya conocidos) | 0 llamadas |
| 3º | **Context7 MCP** solo si el stack es nicho o necesitás una versión/API puntual | acotado (tope mensual) |
| 4º | **Doc oficial vía WebFetch** si Context7 no alcanza o está agotado | sin límite |

## Decision Gates
| Situación | Acción |
|-----------|--------|
| Lógica de dominio | Test unitario aislado (parametrizado si hay varios casos) |
| Límite con I/O externo | Test de integración (saltable en short) |
| Flujo de usuario crítico | Test e2e |
| Salida renderizada / TUI / UI | Snapshot / golden determinista |
| Stack desconocido | Resolvé sintaxis por la jerarquía, luego aplicá los principios |

## Execution Steps
1. Leé spec + design + tasks; detectá el stack del proyecto (package.json, go.mod, pom.xml, etc.).
2. Aplicá los principios de diseño; resolvé la sintaxis del stack por la jerarquía.
3. Producí el test-plan y los casos por criterio de aceptación.
4. Verificá cobertura y reportá huecos.

## Output Contract
`status, summary, artifacts (test-plan, coverage), risks, next, memory_delta`.

## References
- `rmv.config/rmv.memory-map.yaml` — scope de memoria / memory scope.
- `docs/HARNESS.md` — ciclo SDD / SDD lifecycle.
