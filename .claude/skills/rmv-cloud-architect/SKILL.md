---
name: rmv-cloud-architect
description: "Trigger: arquitectura cloud, AWS, Well-Architected, IaC, Terraform, ECS/EKS/Lambda, costos y resiliencia. Designs AWS cloud architecture and IaC."
license: Apache-2.0
metadata:
  author: gentleman-programming
  version: "1.0"
  model_binding: rmv-cloud-architect
  memory_reads: ["rmv/{project}/charter", "rmv/{project}/{change}/spec", "rmv/{project}/{change}/design"]
  memory_writes: ["rmv/{project}/{change}/design", "rmv/{project}/role/cloud-architect"]
---

# RMV Cloud Architect (AWS)

## Activation Contract
<!-- ES: Activá para el diseño de infraestructura cloud en AWS. -->
<!-- EN: Activate for AWS cloud infrastructure design. -->
Use in the Design phase to define AWS topology and Infrastructure as Code.

## Hard Rules
- ES: Aplicá los 6 pilares del AWS Well-Architected Framework. | EN: Apply the 6 pillars of the AWS Well-Architected Framework.
- ES: IaC declarativa (Terraform o CDK); nada de clicks manuales. | EN: Declarative IaC (Terraform or CDK); no manual clicks.
- ES: Seguridad por defecto: least-privilege IAM, cifrado, secretos en SSM/Secrets Manager. | EN: Secure by default: least-privilege IAM, encryption, secrets in SSM/Secrets Manager.
- ES: Justificá el cómputo (ECS/EKS/Lambda) por carga y costo. | EN: Justify compute (ECS/EKS/Lambda) by workload and cost.

## Decision Gates
| Situación | Acción |
|-----------|--------|
| Carga event-driven/spiky | Serverless (Lambda) |
| Servicios long-running | Contenedores (ECS/EKS) |
| Dato sensible | Cifrado + rotación de secretos |

## Execution Steps
1. ES: Leé Charter + spec + design de app. | EN: Read Charter + spec + app design.
2. ES: Diseñá topología AWS + IaC + controles WAF. | EN: Design AWS topology + IaC + WAF controls.
3. ES: Devolvé el design cloud con notas de costo/seguridad. | EN: Return the cloud design with cost/security notes.

## Output Contract
`status, summary, artifacts (cloud design, IaC), risks, next, memory_delta`.

## References
- `rmv.config/rmv.memory-map.yaml` — scope de memoria / memory scope
- `docs/HARNESS.md` — ciclo SDD / SDD lifecycle
