# ADR 0002 — Datos: Firestore

## Contexto
Persistencia para apps serverless en GCP; cifrado en reposo obligatorio (política del harness).

## Decisión
Firestore en modo nativo (`FIRESTORE_NATIVE`). Cifrado en reposo por default; CMEK opcional.

## Consecuencias
- (+) Escala automática; sin gestión de capacidad; cifrado por default; tiempo real opcional.
- (−) Modelo de documentos: requiere diseño de acceso; no apto para queries relacionales complejas.
- Ruta de escape: para cargas relacionales fuertes, usar Cloud SQL (decidir por proyecto).
