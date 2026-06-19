# Stack canónico — plantillas de proyecto / canonical stack templates

ES: Plantillas de arranque para apps generadas con el harness. **Cada proyecto elige UN cloud**,
nunca ambos. AWS es el default; GCP se usa cuando el cliente lo pide. El **frontend es común**
(React+TS, cloud-agnóstico) — solo difiere el backend+infra.
EN: Starter templates for harness-generated apps. **Each project picks ONE cloud**, never both.
AWS is the default; GCP when the client asks for it. The **frontend is shared** (React+TS,
cloud-agnostic) — only backend+infra differ.

## Estructura / Structure

| Carpeta / Folder | Qué es / What |
|------------------|---------------|
| `aws/` | ES: plantilla AWS (CDK en TS). / EN: AWS template (CDK in TS). |
| `gcp/` | ES: plantilla GCP (Terraform/HCL). / EN: GCP template (Terraform/HCL). |
| `frontend/` | ES: frontend común React+TS. / EN: shared React+TS frontend. |

## Cómo arrancar un proyecto / How to start a project

1. ES: Elegí el cloud (`aws/` o `gcp/`) según el cliente. / EN: Pick the cloud per client.
2. ES: Copiá esa carpeta + `frontend/` al repo nuevo. / EN: Copy that folder + `frontend/`.
3. ES: Seguí el `README.md` de la plantilla elegida. / EN: Follow the chosen template's README.

## Patrón de escalado / Scaling pattern (req #5)

ES: Las tres etapas valen para ambos clouds. / EN: The three stages apply to both clouds.

- **N0 — arranque / startup**: serverless puro, pay-per-request, escala a cero (costo ~$0 sin tráfico).
- **N1 — tracción / traction**: provisioned concurrency (AWS) / min instances (GCP) para latencia.
- **N2 — escala / scale**: migrar un servicio a contenedores (Fargate / Cloud Run) si deja de
  encajar en serverless. Ruta documentada, no default.

## Seguridad ejemplar / Exemplary security

ES: Estas plantillas son el patrón que TODOS los proyectos copian. Por eso: secretos SIEMPRE por
referencia (nunca literal), least-privilege por defecto, cifrado en reposo activo. No degrades esto.
EN: These templates are the pattern EVERY project copies. Hence: secrets ALWAYS by reference (never
literal), least-privilege by default, encryption at rest on. Do not weaken this.
