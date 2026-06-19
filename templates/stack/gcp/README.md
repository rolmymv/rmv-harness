# Plantilla GCP — Serverless TS / GCP template

ES: Esqueleto canónico GCP: Cloud Function 2nd gen + Firestore + Secret Manager, vía Terraform (HCL).
EN: GCP canonical skeleton: Cloud Function 2nd gen + Firestore + Secret Manager, via Terraform (HCL).

## Qué incluye / What's included

- `main.tf` — IaC: la función, Firestore, el secreto, la service account y permisos mínimos.
- `function/index.js` — entry point `health` (esqueleto).
- `docs/adr/` — una decisión por capa (cómputo, datos, secretos, IaC).
- `test/validate.test.mjs` — secret-scan + `terraform validate` (sin apply).

## Cómo arrancar / How to start

```bash
terraform init -backend=false
terraform validate            # ES: valida sin tocar cloud / EN: validate, no cloud
# terraform apply -var project=ID   # ES: solo cuando el proyecto esté listo / EN: only when ready
```

## Cómo escalar / How to scale (req #5)

- **N0** — serverless puro: la función escala a cero sin tráfico.
- **N1** — `min_instance_count` para latencia (cold-start mitigado).
- **N2** — migrar un servicio a Cloud Run si deja de encajar en Cloud Functions.

## Seguridad / Security

ES: Secreto por referencia (`secret_environment_variables`, sin literal), service account dedicada
con rol mínimo (`secretmanager.secretAccessor`, nunca owner/editor), Firestore cifrado en reposo,
límite de instancias. No degrades esto al extender.
EN: Referenced secret, dedicated SA with minimal role (never owner/editor), encrypted Firestore,
instance cap. Don't weaken when extending.

> ES: Al actualizar el provider google, verificá la sintaxis contra la doc vigente. Pineado en `versions.tf`.
> EN: When updating the google provider, verify syntax against current docs. Pinned in `versions.tf`.
