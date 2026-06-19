# HRN-09 — Spec: Stack canónico Serverless TS + escalado incremental

> Fecha: 2026-06-19 · SDD completo · Fase: Spec · Req #4, #5

---

## Criterios de aceptación funcionales

**F1** — Existe `templates/stack/aws/` con: IaC en CDK (TS), esqueleto de app (handler `health`),
README y al menos un ADR por capa (cómputo, datos, secretos, IaC).

**F2** — Existe `templates/stack/gcp/` con: IaC en Terraform (HCL), esqueleto de función (`health`),
README y al menos un ADR por capa.

**F3** — La plantilla AWS define: Lambda + API Gateway con ruta `GET /health`, una tabla DynamoDB
(`TableV2`) cifrada en reposo, y un secreto en Secrets Manager referenciado (no literal).

**F4** — La plantilla GCP define: Cloud Function 2nd gen con entry point `health`, Firestore, y un
secreto en Secret Manager referenciado vía `secret_environment_variables` (no literal).

**F5** — El frontend de referencia (React+TS) es común y está documentado como compartido entre
ambas plantillas (no duplicado por cloud en lo conceptual).

**F6** — Cada plantilla documenta el patrón de escalado en 3 niveles (N0 serverless→0, N1
provisioned/min-instances, N2 contenedores) como guía, no como código condicional.

**F7** — Cada plantilla trae instrucciones de "cómo arrancar un proyecto desde esta plantilla" en
su README, en el idioma del harness (bilingüe ES/EN en código/comentarios).

## Criterios de seguridad

**S1** [CRÍTICO] — **Cero secretos hardcodeados.** El secret-scan sobre `templates/stack/**` no
encuentra ningún literal de secreto (API key, password, connection string con credenciales, token).
Los secretos se referencian SIEMPRE vía gestor (Secrets Manager / Secret Manager). Test: secret-scan
del directorio de plantillas → 0 hallazgos.

**S2** [ALTO] — **Least-privilege por defecto.** AWS: permisos vía `grant*` específicos
(`grantReadWriteData`, `grantRead`), nunca `"*"` ni `AdministratorAccess`. GCP: IAM binding con rol
mínimo y service account dedicada, nunca `roles/owner` ni `roles/editor`. Test/review: grep de
políticas amplias → 0.

**S3** [ALTO] — **Cifrado en reposo activo por defecto.** AWS: la tabla usa `TableEncryptionV2`.
GCP: Firestore/almacenamiento con cifrado (default o CMEK). Verificable en el IaC.

**S4** [MEDIO] — **Límites de costo/concurrencia** presentes en la plantilla (max concurrency /
max_instance_count) para evitar runaway. Verificable en el IaC.

## Criterios de calidad

**Q1** — `cdk synth` sobre la plantilla AWS produce un template CloudFormation válido SIN error y
SIN `apply` (sin tocar cloud real).

**Q2** — `terraform validate` (y `terraform plan` si hay backend local) sobre la plantilla GCP pasa
SIN error y SIN `apply`.

**Q3** — La sintaxis IaC corresponde a las versiones vigentes verificadas (CDK `TableV2`/`grant*`,
Terraform `cloudfunctions2_function`/`secret_environment_variables`); versiones pineadas en cada
plantilla.

**Q4** — Comentarios bilingües ES/EN en el código IaC y de esqueleto de ambas plantillas.

**Q5** — Cada plantilla tiene su `README.md` con: qué incluye, cómo arrancar, cómo escalar, y nota
de "verificar deps vs docs al actualizar".

## Criterios de documentación

**D1** — `docs/HARNESS.md`: nueva sección "Stack canónico" con la tabla por capa y referencia a
`templates/stack/`, integrada al gate de stack greenfield existente.

**D2** — ADRs por capa en cada plantilla (`templates/stack/{aws,gcp}/docs/adr/`), explicando la
elección de cómputo, datos, secretos e IaC.

**D3** — `docs/sdd/backlog.md`: HRN-09 marcado `[DONE]`.

## Definition of Done

- [ ] F1–F7 verificados
- [ ] S1 CRÍTICO: secret-scan de `templates/stack/**` → 0 hallazgos (bloquea avance si falla)
- [ ] S2–S4 verificados por test o review
- [ ] Q1: `cdk synth` AWS verde · Q2: `terraform validate` GCP verde (sin apply)
- [ ] Q3–Q5 cumplidos
- [ ] D1–D3 completos
- [ ] Secret-scan pre-commit PASS
- [ ] PR (branch propia) sin findings críticos/altos abiertos

## Out of scope

- Generador CLI (`rmv new-project`)
- Deploy real a cloud (`cdk deploy` / `terraform apply`)
- CI/CD pipeline del proyecto generado (lo arma `rmv-devops` por proyecto)
- Múltiples regiones / multi-cuenta / multi-proyecto GCP
- App de negocio real (solo el esqueleto health + datos + auth stub)
- Auth completo (solo stub; el auth real se diseña por proyecto)
