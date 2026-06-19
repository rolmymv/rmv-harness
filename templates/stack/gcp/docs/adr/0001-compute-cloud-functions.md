# ADR 0001 — Cómputo: Cloud Functions 2nd gen

## Contexto
Apps generadas por el harness en GCP; arranque con costo mínimo, escala con la demanda (req #5).

## Decisión
Cloud Functions 2nd gen con trigger HTTP. Serverless, pay-per-use, escala a cero.

## Consecuencias
- (+) Costo ~$0 sin tráfico; escalado automático (2nd gen corre sobre Cloud Run).
- (+) Sin servidores que mantener.
- (−) Cold starts; mitigables con `min_instance_count` (N1).
- Ruta de escape: si una carga no encaja, migrar a Cloud Run directo (N2).
