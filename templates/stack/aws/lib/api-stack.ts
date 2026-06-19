// ============================================================================
// ES: Stack canónico AWS — Lambda + API Gateway + DynamoDB cifrada + Secret.
//     EJEMPLAR POR DISEÑO: todo proyecto copia este patrón, así que secretos por
//     referencia (nunca literal), least-privilege y cifrado en reposo son la base.
// EN: AWS canonical stack — Lambda + API Gateway + encrypted DynamoDB + Secret.
//     EXEMPLARY BY DESIGN: every project copies this pattern, so referenced secrets
//     (never literal), least-privilege and encryption at rest are the baseline.
// ============================================================================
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
      encryption: dynamodb.TableEncryptionV2.awsManagedKey(), // S3
    });

    // ES: Secreto SIN valor en código — el valor se carga fuera del IaC (consola/CLI).
    // EN: Secret with NO value in code — the value is loaded outside IaC (console/CLI).
    const secret = new sm.Secret(this, 'AppSecret'); // S1

    // ES: Función de la API. NODEJS_LATEST + límite de concurrencia anti-runaway.
    // EN: API function. NODEJS_LATEST + anti-runaway concurrency cap.
    const fn = new lambda.Function(this, 'Api', {
      runtime: lambda.Runtime.NODEJS_LATEST,
      handler: 'health.handler',
      code: lambda.Code.fromAsset('lambda'),
      reservedConcurrentExecutions: 10, // S4
    });

    // ES: Least-privilege — solo lo que la función necesita, nunca "*".
    // EN: Least-privilege — only what the function needs, never "*".
    table.grantReadWriteData(fn); // S2
    secret.grantRead(fn);         // S2

    // ES: API REST con ruta GET /health. EN: REST API with GET /health route.
    const api = new apigateway.RestApi(this, 'Api', {});
    api.root
      .addResource('health')
      .addMethod('GET', new apigateway.LambdaIntegration(fn));
  }
}
