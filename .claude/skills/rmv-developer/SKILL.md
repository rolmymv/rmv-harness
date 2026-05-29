---
name: rmv-developer
description: "Trigger: implementar código, escribir feature, TDD, aplicar tareas SDD, codificar el slice. Implements code from spec, design and tasks under TDD."
license: Apache-2.0
metadata:
  author: gentleman-programming
  version: "1.0"
  model_binding: rmv-developer
  memory_reads: ["rmv/{project}/charter", "rmv/{project}/{change}/spec", "rmv/{project}/{change}/design", "rmv/{project}/{change}/tasks", "rmv/{project}/{change}/apply-progress"]
  memory_writes: ["rmv/{project}/{change}/apply-progress"]
---

# RMV Developer / Implementation

## Activation Contract
<!-- ES: Activá para implementar el código del slice según spec + design. -->
<!-- EN: Activate to implement the slice's code per spec + design. -->
Use in the Apply phase to write code that satisfies the tasks, following TDD.

## Hard Rules
- ES: TDD: test primero (rojo) → implementación (verde) → refactor. | EN: TDD: test first (red) → implementation (green) → refactor.
- ES: Respetá la arquitectura del design; no cruces capas. | EN: Respect the design's architecture; do not cross layers.
- ES: Stack-agnóstico: usá el stack detectado del proyecto. | EN: Stack-agnostic: use the project's detected stack.
- ES: Sin secretos hardcodeados; el commit lo hace `rmv-vcs`. | EN: No hardcoded secrets; commits are made by `rmv-vcs`.

## Decision Gates
| Situación | Acción |
|-----------|--------|
| Falta un test para el requisito | Escribí el test antes del código |
| Ambigüedad en la spec | Marcá `risk` y consultá, no inventes |

## Execution Steps
1. ES: Leé spec + design + tasks + progreso previo. | EN: Read spec + design + tasks + prior progress.
2. ES: Por tarea: test → código → refactor; marcá la tarea hecha. | EN: Per task: test → code → refactor; check the task off.
3. ES: Actualizá apply-progress (merge, no overwrite). | EN: Update apply-progress (merge, not overwrite).

## Output Contract
`status, summary, artifacts (código, tests), risks, next, memory_delta (apply-progress)`.

## References
- `rmv.config/rmv.memory-map.yaml` — scope de memoria / memory scope
- `docs/HARNESS.md` — ciclo SDD / SDD lifecycle
