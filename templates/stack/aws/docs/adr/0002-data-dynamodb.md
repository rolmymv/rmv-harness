# ADR 0002 — Datos: DynamoDB (TableV2)

## Contexto
Persistencia para apps serverless; cifrado en reposo obligatorio (política del harness).

## Decisión
DynamoDB `TableV2` con cifrado en reposo (`TableEncryptionV2.awsManagedKey()`). Pay-per-request.

## Consecuencias
- (+) Escala a cero; sin gestión de capacidad inicial; cifrado por default.
- (−) Modelo NoSQL: requiere diseño de acceso por clave; no apto para queries relacionales complejas.
- Ruta de escape: para cargas relacionales fuertes, usar Aurora Serverless v2 (decidir por proyecto).
