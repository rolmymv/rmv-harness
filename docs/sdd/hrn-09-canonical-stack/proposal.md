# HRN-09 — Propose: Stack canónico Serverless TS + escalado incremental

> Fecha: 2026-06-19 · SDD completo · Fase: Propose · Req #4, #5
> Sintaxis IaC verificada contra docs vigentes (Context7: /aws/aws-cdk, /hashicorp/terraform-provider-google)

---

## Resumen

Dos plantillas paralelas y nativas en `templates/stack/{aws,gcp}/`, cada una con su IaC
(AWS→CDK en TS, GCP→Terraform/HCL) y un esqueleto serverless mínimo desplegable (health + datos
cifrados + auth stub). Cada proyecto elige UNA. El frontend (React+TS) es común. Las plantillas
son **ejemplares por diseño**: secretos en gestores dedicados, cifrado en reposo, IAM mínimo.

## Decisiones de diseño

### DD-1: Formato — `templates/stack/{aws,gcp}/` en el harness
Coherente con `templates/client-pack/`. El developer copia la plantilla al arrancar un proyecto.
Versionado con el harness, sin infraestructura extra. Generador CLI = evolución futura.

### DD-2: IaC por cloud
- **AWS → AWS CDK en TS.** Mismo lenguaje que la app; tipado; `grant*` para least-privilege.
- **GCP → Terraform (HCL).** Estándar de facto en GCP; lo que un dev de GCP espera. Se asume la
  divergencia de lenguaje a cambio de madurez. El front común reduce la divergencia total.

### DD-3: Stack por capa
| Capa | AWS | GCP |
|------|-----|-----|
| Frontend | Next.js/React + TS | Next.js/React + TS (común) |
| Cómputo | Lambda + API Gateway (RestApi) | Cloud Functions 2nd gen + HTTP trigger |
| Datos | DynamoDB `TableV2` | Firestore |
| Secretos | Secrets Manager + ParamsAndSecrets layer | Secret Manager + `secret_environment_variables` |
| Cifrado reposo | `TableEncryptionV2` (KMS) | CMEK / cifrado por defecto |
| IaC | CDK (TS) | Terraform (HCL) |

### DD-4: Esqueleto mínimo desplegable
`GET /health` + una tabla/colección de ejemplo (cifrada) + stub de auth. Prueba el camino completo
(request → cómputo → datos) sin sobrecargar. El developer extiende desde ahí.

### DD-5: Seguridad ejemplar por diseño (mitiga RE-1, RE-2, RE-3 — la razón de ser del slice)
La plantilla NO es solo código: es el patrón que TODOS los proyectos copiarán. Por eso:
- **Secretos NUNCA hardcodeados** (RE-1 CRÍTICO). AWS: `sm.Secret` + `secret.grantRead(fn)`.
  GCP: `google_secret_manager_secret` + `secret_environment_variables`. Cero valores en el IaC.
- **Least-privilege** (RE-2). AWS: `table.grantReadWriteData(fn)` (no `*`). GCP:
  `google_cloudfunctions2_function_iam_binding` con rol mínimo, service account dedicada.
- **Cifrado en reposo** (RE-3). AWS: `TableEncryptionV2.awsManagedKey()`. GCP: CMEK / default.

### DD-6: Patrón de escalado incremental (req #5)
Documentado en la plantilla como 3 niveles (no como código condicional):
- N0 arranque: serverless puro, pay-per-request, escala a cero.
- N1 tracción: provisioned concurrency (AWS) / min instances (GCP) para latencia.
- N2 escala: migrar un servicio a contenedores (Fargate/Cloud Run) si deja de encajar en serverless.

### DD-7: Validación sin gasto cloud
El test de cada plantilla corre `cdk synth` (AWS) y `terraform validate`/`plan` (GCP) — verifica
que la IaC es válida y sintetizable SIN `apply`/`deploy`. Cero costo, corre en CI.

### DD-8: Integración con el gate de stack greenfield
El stack canónico se inyecta como DEFAULT del gate de stack greenfield (ya existe en HARNESS.md).
`rmv-architect`/`rmv-cloud-architect` lo proponen por defecto; el cliente puede pedir otro vía
waiver/ADR (igual que hoy). Esto conecta HRN-09 con el ciclo SDD existente.

## Snippets de referencia (sintaxis verificada)

**AWS CDK — Lambda + DynamoDB cifrada + least-privilege + secreto:**
```typescript
// ES: tabla cifrada en reposo (KMS) / EN: table encrypted at rest (KMS)
const table = new dynamodb.TableV2(this, 'Table', {
  partitionKey: { name: 'pk', type: dynamodb.AttributeType.STRING },
  encryption: dynamodb.TableEncryptionV2.awsManagedKey(),
});
const secret = new sm.Secret(this, 'AppSecret'); // ES: sin valor hardcodeado / EN: no hardcoded value
const fn = new lambda.Function(this, 'Api', {
  runtime: lambda.Runtime.NODEJS_LATEST,
  handler: 'index.handler',
  code: lambda.Code.fromAsset('lambda'),
});
table.grantReadWriteData(fn); // ES: least-privilege / EN: least-privilege
secret.grantRead(fn);
const api = new apigateway.RestApi(this, 'Api', {});
api.root.addResource('health').addMethod('GET', new apigateway.LambdaIntegration(fn));
```

**GCP Terraform — Cloud Function 2nd gen + secreto (sin valor en código):**
```hcl
resource "google_secret_manager_secret" "app" {
  secret_id  = "app-secret"
  replication { auto {} }
}
resource "google_cloudfunctions2_function" "api" {
  name     = "api"
  location = "us-central1"
  build_config { runtime = "nodejs20" entry_point = "health" }
  service_config {
    max_instance_count = 1            # ES: escala a cero por default / EN: scales to zero by default
    secret_environment_variables {    # ES: secreto por referencia, nunca literal / EN: by reference, never literal
      key = "APP_SECRET" project_id = local.project
      secret = google_secret_manager_secret.app.secret_id version = "latest"
    }
  }
}
```

## Registro de hallazgos

| ID | Severidad | Mitigación | Cierre |
|----|-----------|------------|--------|
| RE-1 secretos en IaC | CRÍTICO | DD-5: gestores de secretos, cero literales | Verify |
| RE-2 IAM amplio | ALTO | DD-5: `grant*` / IAM binding mínimo | Verify |
| RE-3 datos sin cifrar | ALTO | DD-5: cifrado en reposo por default | Verify |
| RE-4 sintaxis IaC vieja | MEDIO | Verificada vs Context7 vigente (este Propose) | Design |
| RE-5 divergencia AWS/GCP | MEDIO | DD-3 front común; DD-7 tests por cloud | Verify |
| RE-6 costo runaway | MEDIO | DD-6 límites de concurrencia en plantilla | Verify |

## Alcance

**Incluye**: dos plantillas (`templates/stack/aws/`, `templates/stack/gcp/`) con IaC + esqueleto
mínimo + README por plantilla + ADRs por capa + test de validación (`synth`/`validate`).

**NO incluye**: generador CLI, deploy real a cloud, CI/CD pipeline del proyecto generado (eso lo
arma `rmv-devops` por proyecto), múltiples regiones, app de negocio (solo el esqueleto).

## Riesgos residuales

| ID | Riesgo | Mitigación |
|----|--------|------------|
| R-1 | Las plantillas envejecen (deps IaC evolucionan) | Versiones pineadas; nota de "verificar vs docs al actualizar" |
| R-2 | Dev no entiende Terraform si viene de CDK | README por plantilla + ADR explicando la elección |
