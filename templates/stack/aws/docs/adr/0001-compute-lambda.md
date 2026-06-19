# ADR 0001 — Cómputo: AWS Lambda + API Gateway

## Contexto
Apps generadas por el harness; arranque con costo mínimo, escala con la demanda (req #5).

## Decisión
Cómputo serverless: AWS Lambda detrás de API Gateway (RestApi). Pay-per-request, escala a cero.

## Consecuencias
- (+) Costo ~$0 sin tráfico; escalado automático.
- (+) Sin servidores que mantener.
- (−) Cold starts; mitigables con provisioned concurrency (N1).
- Ruta de escape: si una carga long-running no encaja, migrar ese servicio a ECS Fargate (N2).
