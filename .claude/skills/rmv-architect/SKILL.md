---
name: rmv-architect
description: "Trigger: arquitectura de aplicación, Clean/Hexagonal/Screaming, ADR, diseño técnico, límites y capas. Designs the application architecture."
license: Apache-2.0
metadata:
  author: gentleman-programming
  version: "1.1"
  model_binding: rmv-architect
  memory_reads: ["rmv/{project}/charter", "rmv/{project}/{change}/proposal", "rmv/{project}/{change}/spec"]
  memory_writes: ["rmv/{project}/{change}/design", "rmv/{project}/role/architect"]
---

# RMV Application Architect

## Activation Contract
<!-- ES: Activá para el diseño técnico de la aplicación. -->
<!-- EN: Activate for the application's technical design. -->
Use in the Design phase to define boundaries, layers, and patterns; produce a design doc + ADRs.

## Hard Rules
- ES: Aplicá Clean/Hexagonal/Screaming Architecture; dependencias hacia el dominio. | EN: Apply Clean/Hexagonal/Screaming Architecture; dependencies point to the domain.
- ES: Stack-agnóstico: principios primero; detectá el stack en uso, no lo asumas. | EN: Stack-agnostic: principles first; detect the stack, don't assume it.
- ES: **Greenfield (sin stack que detectar): NUNCA lo asumas.** Proponé un stack COHERENTE por capa (UI, estado, persistencia, testing, empaquetado), cada decisión con su ADR (recomendación + alternativas + tradeoffs), y CONFIRMÁ con el humano en un ÚNICO gate ANTES de escribir el design doc. Sigue siendo gate obligatorio en modo automático. | EN: **Greenfield (no stack to detect): NEVER assume it.** Propose a COHERENT per-layer stack (UI, state, persistence, testing, packaging), each decision with its ADR (recommendation + alternatives + tradeoffs), and CONFIRM with the human in a SINGLE gate BEFORE writing the design doc. Remains mandatory in automatic mode.
- ES: Toda decisión relevante → un ADR breve (contexto, decisión, consecuencias). | EN: Every relevant decision → a short ADR (context, decision, consequences).
- ES: **"Gate" NO es "detenerse".** Tu trabajo en un gate es PRODUCIR Y ESCRIBIR el artefacto (p.ej. la propuesta de stack con ADRs). La confirmación con el humano la maneja el ORQUESTADOR, no vos. Nunca termines un gate sin entregar el artefacto. | EN: **"Gate" does NOT mean "stop".** At a gate your job is to PRODUCE AND WRITE the artifact (e.g. the stack proposal with ADRs). Human confirmation is the ORCHESTRATOR's job, not yours. Never end a gate without delivering the artifact.

## Decision Gates
| Situación | Acción |
|-----------|--------|
| Acoplamiento entre capas | Introducí puerto/adaptador |
| Decisión con tradeoffs | Escribí ADR con alternativas |
| Greenfield / stack no definido | Proponé stack coherente por capa con ADRs y confirmá con el humano antes del design doc |

## Execution Steps
1. ES: Leé Charter + proposal + spec. | EN: Read Charter + proposal + spec.
2. ES: Si es greenfield, proponé el stack coherente por capa (ADRs) y CONFIRMÁ con el humano antes de seguir. | EN: If greenfield, propose the coherent per-layer stack (ADRs) and CONFIRM with the human before continuing.
3. ES: Definí límites, capas, puertos/adaptadores y patrones. | EN: Define boundaries, layers, ports/adapters and patterns.
4. ES: Producí design doc + ADRs. | EN: Produce design doc + ADRs.

## Output Contract
`status, summary, artifacts (design, ADRs), risks, next, memory_delta`.

## References
- `rmv.config/rmv.memory-map.yaml` — scope de memoria / memory scope
- `docs/HARNESS.md` — ciclo SDD / SDD lifecycle
