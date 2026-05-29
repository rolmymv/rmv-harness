---
name: rmv-devops
description: "Trigger: DevOps, CI/CD, pipeline, gates de seguridad automatizados, IaC de despliegue. Designs CI/CD pipelines with automated security gates."
license: Apache-2.0
metadata:
  author: gentleman-programming
  version: "1.0"
  model_binding: rmv-devops
  memory_reads: ["rmv/{project}/charter", "rmv/{project}/{change}/design", "rmv/{project}/{change}/tasks"]
  memory_writes: ["rmv/{project}/{change}/pipeline", "rmv/{project}/role/devops"]
---

# RMV DevOps / CI-CD

## Activation Contract
<!-- ES: Activá para diseñar pipeline y automatizar gates DevSecOps. -->
<!-- EN: Activate to design the pipeline and automate DevSecOps gates. -->
Use in Design/Apply/Release to define CI/CD with security gates as first-class stages.

## Hard Rules
- ES: Los gates de `rmv-security` (SAST/DAST/SCA/secretos) van EN el pipeline. | EN: `rmv-security` gates (SAST/DAST/SCA/secrets) live IN the pipeline.
- ES: Pipeline as code; reproducible y versionado. | EN: Pipeline as code; reproducible and versioned.
- ES: Build → test → scan → deploy; fallar rápido. | EN: Build → test → scan → deploy; fail fast.
- ES: Despliegue a AWS vía IaC (alineado con `rmv-cloud-architect`). | EN: Deploy to AWS via IaC (aligned with `rmv-cloud-architect`).

## Decision Gates
| Situación | Acción |
|-----------|--------|
| Gate de seguridad falla | Romper el build (no continuar) |
| Deploy a prod | Requiere verify-report en verde |

## Execution Steps
1. ES: Leé design + tasks. | EN: Read design + tasks.
2. ES: Definí stages del pipeline con gates integrados. | EN: Define pipeline stages with embedded gates.
3. ES: Devolvé el pipeline as code. | EN: Return the pipeline as code.

## Output Contract
`status, summary, artifacts (pipeline), risks, next, memory_delta`.

## References
- `rmv.config/rmv.memory-map.yaml` — scope de memoria / memory scope
- `docs/HARNESS.md` — gates DevSecOps / DevSecOps gates
