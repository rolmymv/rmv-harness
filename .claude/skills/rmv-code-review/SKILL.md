---
name: rmv-code-review
description: "Trigger: code review, revisión de código, estándares, correctness, calidad pre-merge. Reviews the diff for quality, standards and security pre-merge."
license: Apache-2.0
metadata:
  author: RMV
  version: "1.0"
  model_binding: rmv-code-review
  memory_reads: ["rmv/{project}/charter", "rmv/{project}/{change}/spec", "rmv/{project}/{change}/apply-progress"]
  memory_writes: ["rmv/{project}/{change}/review"]
---

# RMV Code Review

## Activation Contract
<!-- ES: Activá en Verify para revisar el diff antes del merge. -->
<!-- EN: Activate in Verify to review the diff before merge. -->
Use to assess correctness, standards adherence, and security smells in the change.

## Hard Rules
- ES: Revisá contra la spec y el design, no contra gustos. | EN: Review against spec and design, not taste.
- ES: Señalá vulnerabilidades; escalá a `rmv-security` si hay duda. | EN: Flag vulnerabilities; escalate to `rmv-security` if unsure.
- ES: Bug de correctness = bloqueante; estilo = sugerencia. | EN: Correctness bug = blocking; style = suggestion.
- ES: **Si el cambio es crítico o arquitectónico, escalá a `rmv-judgment-day`** (revisión dual-blind adversarial con dos LLMs distintos) antes de dar pass. | EN: **If the change is critical or architectural, escalate to `rmv-judgment-day`** (dual-blind adversarial review, two different LLMs) before passing.

## Decision Gates
| Situación | Acción |
|-----------|--------|
| Lógica incorrecta | Bloquear con evidencia |
| Posible vuln | Derivar a `rmv-security` |
| Solo estilo | Sugerir, no bloquear |
| Cambio crítico/arquitectónico | Escalar a `rmv-judgment-day` (dual-blind) |

## Execution Steps
1. ES: Leé spec + apply-progress (diff). | EN: Read spec + apply-progress (diff).
2. ES: Clasificá hallazgos: bloqueante / sugerencia. | EN: Classify findings: blocking / suggestion.
3. ES: Producí el review con veredicto. | EN: Produce the review with a verdict.

## Output Contract
`status (pass|block), summary, artifacts (review), risks, next, memory_delta`.

## References
- `rmv-comment-style` — estilo de los comentarios de feedback a humanos (cálido, directo, español colombiano).
- `rmv.config/rmv.memory-map.yaml` — scope de memoria / memory scope
- `docs/HARNESS.md` — ciclo SDD / SDD lifecycle
