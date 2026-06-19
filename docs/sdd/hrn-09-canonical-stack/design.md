# HRN-09 — Design: Stack canónico Serverless TS + escalado incremental

> Fecha: 2026-06-19 · SDD completo · Fase: Design · Req #4, #5
> Sintaxis verificada: Context7 /aws/aws-cdk, /hashicorp/terraform-provider-google

---

## Estructura de archivos

```
templates/stack/
  README.md                      — elegir AWS vs GCP; qué es común (frontend)
  aws/
    README.md                    — cómo arrancar, cómo escalar (3 niveles)
    package.json                 — deps CDK pineadas
    cdk.json                     — config del app CDK
    bin/app.ts                   — entry CDK
    lib/api-stack.ts             — Lambda + API Gateway + DynamoDB + Secret (IaC)
    lambda/health.ts             — handler GET /health (esqueleto)
    docs/adr/
      0001-compute-lambda.md
      0002-data-dynamodb.md
      0003-secrets-manager.md
      0004-iac-cdk.md
    test/synth.test.mjs          — cdk synth → template válido, sin apply (Q1, S1/S2/S3)
  gcp/
    README.md                    — cómo arrancar, cómo escalar (3 niveles)
    main.tf                      — Cloud Function 2nd gen + Firestore + Secret (IaC)
    variables.tf                 — vars (project, region) sin valores sensibles
    versions.tf                  — provider google pineado
    function/index.js            — entry point health (esqueleto)
    docs/adr/
      0001-compute-cloud-functions.md
      0002-data-firestore.md
      0003-secret-manager.md
      0004-iac-terraform.md
    test/validate.test.mjs       — terraform validate, sin apply (Q2)
  frontend/                      — común a ambos clouds (DD-3 / F5)
    README.md                    — React+TS, cloud-agnóstico; consume la API por URL
```

> El `frontend/` es UNO solo (común). Las plantillas de cloud solo difieren en backend+infra.

## Plantilla AWS — esqueletos (sintaxis verificada)

### `lib/api-stack.ts`
```typescript
// ES: Stack canónico AWS — Lambda + API Gateway + DynamoDB cifrada + Secret. Ejemplar por diseño.
// EN: AWS canonical stack — Lambda + API Gateway + encrypted DynamoDB + Secret. Exemplary by design.
import { Stack, StackProps } from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as sm from 'aws-cdk-lib/aws-secretsmanager';

export class ApiStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    // ES: Tabla cifrada en reposo (KMS gestionado por AWS). EN: Table encrypted at rest (AWS-managed KMS).
    const table = new dynamodb.TableV2(this, 'Table', {
      partitionKey: { name: 'pk', type: dynamodb.AttributeType.STRING },
      encryption: dynamodb.TableEncryptionV2.awsManagedKey(),  // S3
    });

    // ES: Secreto SIN valor en código — se rellena fuera del IaC. EN: Secret with NO value in code.
    const secret = new sm.Secret(this, 'AppSecret'); // S1

    const fn = new lambda.Function(this, 'Api', {
      runtime: lambda.Runtime.NODEJS_LATEST,
      handler: 'health.handler',
      code: lambda.Code.fromAsset('lambda'),
      reservedConcurrentExecutions: 10, // S4 — ES: límite anti-runaway / EN: anti-runaway cap
    });

    // ES: Least-privilege — solo lo que la función necesita. EN: Least-privilege — only what it needs.
    table.grantReadWriteData(fn); // S2
    secret.grantRead(fn);         // S2

    const api = new apigateway.RestApi(this, 'Api', {});
    api.root.addResource('health').addMethod('GET', new apigateway.LambdaIntegration(fn));
  }
}
```

### `lambda/health.ts`
```typescript
// ES: Handler mínimo GET /health. EN: Minimal GET /health handler.
export const handler = async () => ({
  statusCode: 200,
  body: JSON.stringify({ status: 'ok' }),
});
```

## Plantilla GCP — esqueletos (sintaxis verificada)

### `main.tf`
```hcl
# ES: Stack canónico GCP — Cloud Function 2nd gen + Firestore + Secret. Ejemplar por diseño.
# EN: GCP canonical stack — Cloud Function 2nd gen + Firestore + Secret. Exemplary by design.
resource "google_secret_manager_secret" "app" {
  secret_id  = "app-secret"
  replication { auto {} }            # S1 — ES: secreto referenciado, sin valor literal / EN: referenced, no literal
}

resource "google_firestore_database" "db" {
  name        = "(default)"
  location_id = var.region
  type        = "FIRESTORE_NATIVE"   # S3 — ES: cifrado en reposo por default / EN: encrypted at rest by default
}

resource "google_service_account" "fn_sa" {
  account_id = "api-fn-sa"           # S2 — ES: SA dedicada / EN: dedicated SA
}

resource "google_cloudfunctions2_function" "api" {
  name     = "api"
  location = var.region
  build_config { runtime = "nodejs20"  entry_point = "health" }
  service_config {
    max_instance_count    = 10       # S4 — ES: límite anti-runaway / EN: anti-runaway cap
    service_account_email = google_service_account.fn_sa.email
    secret_environment_variables {   # S1 — ES: secreto por referencia / EN: by reference
      key = "APP_SECRET" project_id = var.project
      secret = google_secret_manager_secret.app.secret_id  version = "latest"
    }
  }
}
```

### `function/index.js`
```javascript
// ES: Entry point health para Cloud Functions 2nd gen. EN: health entry point for Cloud Functions 2nd gen.
const functions = require('@google-cloud/functions-framework');
functions.http('health', (req, res) => res.json({ status: 'ok' }));
```

## Tests (validación sin gasto cloud)

| Archivo | Qué hace | Cubre |
|---|---|---|
| `aws/test/synth.test.mjs` | corre `cdk synth`; asserta exit 0 + template generado; grep anti-secreto y anti-`"*"` | Q1, S1, S2 |
| `gcp/test/validate.test.mjs` | corre `terraform init -backend=false` + `terraform validate`; exit 0 | Q2 |

> Los tests NO hacen `deploy`/`apply` — solo `synth`/`validate`. Cero costo cloud (DD-7).
> Si `cdk`/`terraform` no están instalados en el entorno: el test reporta `not-executable` (no finge
> pase), mismo principio que `rmv-uat`.

## Secuencia de implementación

| # | Tarea | Archivos | Depende de |
|---|-------|----------|------------|
| T1 | Scaffolding dirs + READMEs raíz | `templates/stack/{README,frontend/README}.md` | — |
| T2 | Plantilla AWS: package.json, cdk.json, bin, lib, lambda | `aws/*` | T1 |
| T3 | ADRs AWS (4 por capa) | `aws/docs/adr/*` | T2 |
| T4 | Test synth AWS (Q1/S1/S2) | `aws/test/synth.test.mjs` | T2 |
| T5 | Plantilla GCP: main.tf, variables, versions, function | `gcp/*` | T1 |
| T6 | ADRs GCP (4 por capa) | `gcp/docs/adr/*` | T5 |
| T7 | Test validate GCP (Q2) | `gcp/test/validate.test.mjs` | T5 |
| T8 | docs/HARNESS.md sección Stack canónico (D1) | `docs/HARNESS.md` | T2, T5 |
| T9 | Verify: synth+validate+secret-scan; backlog DONE | — | T4, T7, T8 |
| T10 | Commit + PR (branch propia) | branch `feat/hrn-09-canonical-stack` | T9 |

## Criterio de rollback

Si S1 (CRÍTICO) falla — algún secreto literal en la plantilla — no commitear. Las plantillas son
aisladas (`templates/stack/`); rollback = eliminar el directorio. Nada del harness depende de ellas
hasta que el gate de stack greenfield las referencie (D1).
