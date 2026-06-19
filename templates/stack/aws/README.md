# Plantilla AWS — Serverless TS / AWS template

ES: Esqueleto canónico AWS: Lambda + API Gateway + DynamoDB cifrada + Secrets Manager, vía CDK (TS).
EN: AWS canonical skeleton: Lambda + API Gateway + encrypted DynamoDB + Secrets Manager, via CDK (TS).

## Qué incluye / What's included

- `lib/api-stack.ts` — IaC: la API, la tabla cifrada, el secreto, los permisos mínimos.
- `lambda/health.ts` — handler `GET /health` (esqueleto).
- `docs/adr/` — una decisión por capa (cómputo, datos, secretos, IaC).
- `test/synth.test.mjs` — secret-scan + `cdk synth` (sin deploy).

## Cómo arrancar / How to start

```bash
npm install
npm run synth     # ES: genera el template, sin tocar cloud / EN: synthesize, no cloud
# cdk deploy      # ES: solo cuando el proyecto esté listo / EN: only when the project is ready
```

## Cómo escalar / How to scale (req #5)

- **N0** — serverless puro: pay-per-request, escala a cero.
- **N1** — `reservedConcurrentExecutions` / provisioned concurrency para latencia.
- **N2** — migrar un servicio a ECS Fargate si deja de encajar en Lambda.

## Seguridad / Security

ES: Secreto por referencia (`new sm.Secret`, sin valor), `grant*` específico (no `"*"`), tabla
cifrada (`TableEncryptionV2`), límite de concurrencia. No degrades esto al extender.
EN: Referenced secret, specific `grant*` (no `"*"`), encrypted table, concurrency cap. Don't weaken.

> ES: Al actualizar deps de CDK, verificá la sintaxis contra la doc vigente. Versiones pineadas en `package.json`.
> EN: When updating CDK deps, verify syntax against current docs. Versions pinned in `package.json`.
