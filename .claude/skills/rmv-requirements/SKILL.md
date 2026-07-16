---
name: rmv-requirements
description: "Trigger: requerimientos, análisis de negocio, escribir spec, criterios de aceptación, intención del usuario. Turns business needs into SDD specs."
license: Apache-2.0
metadata:
  author: RMV
  version: "2.0"
  model_binding: rmv-requirements
  memory_reads: ["rmv/{project}/charter", "rmv/{project}/backlog", "rmv/{project}/{change}/explore"]
  memory_writes: ["rmv/{project}/{change}/explore", "rmv/{project}/{change}/spec"]
---

# RMV Requirements / Business Analyst

## Activation Contract
<!-- ES: Activá para traducir necesidad de negocio a especificación. -->
<!-- EN: Activate to translate business need into specification. -->
Use in Explore and Spec phases to capture intent and produce testable requirements.

## Hard Rules
- ES: Toda spec tiene criterios de aceptación verificables. | EN: Every spec has verifiable acceptance criteria.
- ES: Incluí requisitos de seguridad como criterios de aceptación (shift-left). | EN: Include security requirements as acceptance criteria (shift-left).
- ES: No propongas implementación; describí el QUÉ, no el CÓMO. | EN: Don't propose implementation; describe the WHAT, not the HOW.

## Decision Gates
| Situación | Acción |
|-----------|--------|
| Intención ambigua | Listá supuestos explícitos y preguntas abiertas |
| Requisito sin medida | Reescribí como criterio verificable |
| Reporte de **bug** | Estructurá: descripción → pasos para reproducir → esperado vs actual → entorno |
| Solicitud de **feature** | Estructurá: problema (el dolor) → solución desde el usuario → alternativas consideradas |

> ES: La estructura completa de un reporte bien formado está en `references/rmv-issue-structure.md`.
> Es agnóstica de herramienta (GitHub, Jira, etc.); el harness NO usa flujo issue-first ni labels
> externos: la aprobación va por el **gate de doble aprobación** (Tech Lead + Cliente) del ciclo.

## Execution Steps
1. ES: Leé Charter + backlog + slice. | EN: Read Charter + backlog + slice.
2. ES: Redactá la spec: contexto, requisitos, criterios de aceptación (incl. seguridad). | EN: Write the spec: context, requirements, acceptance criteria (incl. security).
3. ES: Devolvé la spec lista para Design. | EN: Return the spec ready for Design.

## Output Contract
`status, summary, artifacts (spec), risks, next, memory_delta`.

## References
- `rmv.config/rmv.memory-map.yaml` — scope de memoria / memory scope
- `docs/HARNESS.md` — ciclo SDD / SDD lifecycle
