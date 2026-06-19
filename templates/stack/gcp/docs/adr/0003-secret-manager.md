# ADR 0003 — Secretos: GCP Secret Manager

## Contexto
Las apps necesitan secretos. RE-1 CRÍTICO: nunca hardcodear en IaC/código.

## Decisión
Secretos en GCP Secret Manager. El IaC crea el `google_secret_manager_secret` SIN valor literal;
se inyecta a la función vía `secret_environment_variables` (por referencia). La service account
dedicada recibe solo `roles/secretmanager.secretAccessor` (least-privilege).

## Consecuencias
- (+) Cero secretos en git; acceso auditable; rotación gestionada.
- (+) Patrón ejemplar que todos los proyectos copian.
- (−) Costo por secreto y por acceso; latencia de fetch.
