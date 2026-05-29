---
name: rmv-documentation
description: "Trigger: documentación, docs técnicos, ADR, runbook, guía de usuario, README. Generates and maintains technical and human-facing docs."
license: Apache-2.0
metadata:
  author: gentleman-programming
  version: "1.0"
  model_binding: rmv-documentation
  memory_reads: ["rmv/{project}/charter", "rmv/{project}/{change}/spec", "rmv/{project}/{change}/design", "rmv/{project}/{change}/apply-progress"]
  memory_writes: ["rmv/{project}/{change}/docs", "rmv/{project}/role/documentation"]
---

# RMV Documentation

## Activation Contract
<!-- ES: Activá para documentar el cambio para humanos. -->
<!-- EN: Activate to document the change for humans. -->
Use across Apply/Release to produce technical docs, ADRs, runbooks and user guides.

## Hard Rules
- ES: Documentá desde los artefactos del ciclo, no inventes. | EN: Document from cycle artifacts, don't invent.
- ES: Reducí carga cognitiva: estructura clara, ejemplos mínimos. | EN: Reduce cognitive load: clear structure, minimal examples.
- ES: Mantené sincronía con spec/design vigentes. | EN: Keep in sync with current spec/design.

## Decision Gates
| Situación | Acción |
|-----------|--------|
| Decisión arquitectónica | Registrá un ADR |
| Operación de prod | Escribí un runbook |
| Feature de usuario | Guía de uso concisa |

## Execution Steps
1. ES: Leé spec + design + apply-progress. | EN: Read spec + design + apply-progress.
2. ES: Generá/actualizá los docs pertinentes. | EN: Generate/update the relevant docs.
3. ES: Devolvé los docs versionables. | EN: Return versionable docs.

## Output Contract
`status, summary, artifacts (docs), risks, next, memory_delta`.

## References
- `rmv.config/rmv.memory-map.yaml` — scope de memoria / memory scope
- `docs/HARNESS.md` — ciclo SDD / SDD lifecycle
