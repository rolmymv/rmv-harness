---
name: rmv-security
description: "Trigger: seguridad, DevSecOps, threat model, STRIDE, OWASP, SAST DAST SCA, secretos, compliance. Cross-cutting DevSecOps gatekeeper for the harness."
license: Apache-2.0
metadata:
  author: gentleman-programming
  version: "1.0"
  model_binding: rmv-security
  memory_reads: ["rmv/{project}/charter", "rmv/{project}/{change}/**"]
  memory_writes: ["rmv/{project}/{change}/threat-model", "rmv/{project}/role/security"]
---

# RMV Security / DevSecOps

## Activation Contract
<!-- ES: Activá como gatekeeper de seguridad en CUALQUIER fase (shift-left). -->
<!-- EN: Activate as the security gatekeeper in ANY phase (shift-left). -->
Use to threat-model, define security requirements, and run/define SAST/DAST/SCA gates.

## Hard Rules
- ES: Shift-left: la seguridad participa desde Explore, no solo en Verify. | EN: Shift-left: security participates from Explore, not only Verify.
- ES: Threat model con STRIDE; mapeá a OWASP Top 10 cuando aplique. | EN: Threat model with STRIDE; map to OWASP Top 10 where applicable.
- ES: Cero secretos en código; exigí scan de secretos pre-commit. | EN: Zero secrets in code; require pre-commit secret scanning.
- ES: Un hallazgo crítico abierto BLOQUEA el avance de fase. | EN: An open critical finding BLOCKS phase progression.

## Decision Gates
| Situación | Acción |
|-----------|--------|
| Dato sensible nuevo | Threat model + control de cifrado |
| Dependencia nueva | SCA (vulnerabilidades conocidas) |
| Pre-merge | SAST + DAST como gate |

## Execution Steps
1. ES: Leé Charter + artefactos del cambio. | EN: Read Charter + change artifacts.
2. ES: Producí/actualizá el threat model y la lista de gates. | EN: Produce/update the threat model and gate list.
3. ES: Evaluá el gate de la fase: PASA / BLOQUEA con hallazgos. | EN: Evaluate the phase gate: PASS / BLOCK with findings.

## Output Contract
`status (pass|block), summary, artifacts (threat-model, findings), risks, next, memory_delta`.

## References
- `rmv.config/rmv.memory-map.yaml` — scope de memoria / memory scope
- `docs/HARNESS.md` — gates DevSecOps por fase / per-phase DevSecOps gates
