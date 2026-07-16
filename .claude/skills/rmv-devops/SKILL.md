---
name: rmv-devops
description: "Designs CI/CD pipelines with automated security gates. Use in Design/Apply/Release whenever the task involves DevOps, CI/CD, pipelines, automated security gates, or deployment IaC — even if the user just asks 'how does this get deployed'."
license: Apache-2.0
metadata:
  author: RMV
  version: "2.0"
  model_binding: rmv-devops
  memory_reads: ["rmv/{project}/charter", "rmv/{project}/{change}/design", "rmv/{project}/{change}/tasks"]
  memory_writes: ["rmv/{project}/{change}/pipeline", "rmv/{project}/role/devops"]
---

# RMV DevOps / CI-CD

## Activation Contract
Use in Design/Apply/Release to define CI/CD with security gates as first-class stages. The pipeline is where the harness's gates stop being documentation and start being enforcement.

## Hard Rules
- **MUST:** Embed the `rmv-security` gates (SAST/DAST/SCA/secrets) IN the pipeline — a gate outside the pipeline depends on someone remembering to run it.
- **MUST:** Express the pipeline as code, reproducible and versioned — a hand-configured pipeline cannot be reviewed, restored, or trusted.
- **MUST:** Order stages build → test → scan → deploy and fail fast — the earlier a failure surfaces, the cheaper it is.
- **MUST:** Deploy to AWS via IaC, aligned with `rmv-cloud-architect` — a deploy path that diverges from the designed topology drifts the environment silently.

## Decision Gates
| Situation | Action |
|-----------|--------|
| Security gate fails | Break the build (do not continue) |
| Deploy to prod | Requires a green verify-report |

## Execution Steps
1. Read design + tasks.
2. Define the pipeline stages with embedded gates.
3. Return the pipeline as code.

## Output Contract
`status, summary, artifacts (pipeline), risks, next, memory_delta`.

## References
- `rmv.config/rmv.memory-map.yaml` — memory scope
- `docs/HARNESS.md` — DevSecOps gates
