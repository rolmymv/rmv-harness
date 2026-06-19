# ADR 0004 — IaC: AWS CDK (TypeScript)

## Contexto
La infraestructura debe ser declarativa, versionable y revisable (sin clicks manuales).

## Decisión
AWS CDK en TypeScript — mismo lenguaje que la app (coherencia), tipado, y métodos `grant*` que
hacen least-privilege idiomático. Versiones pineadas en `package.json`.

## Consecuencias
- (+) Un solo lenguaje (TS) para app e infra; refactor seguro con tipos.
- (+) `grant*` reduce el error humano en permisos.
- (−) Acoplado a AWS (CloudFormation por debajo). Para GCP se usa Terraform (ver plantilla gcp/).
- Nota: verificar sintaxis contra docs vigentes al actualizar CDK (evoluciona rápido).
