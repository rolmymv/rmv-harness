# ADR 0003 — Secretos: AWS Secrets Manager

## Contexto
Las apps necesitan secretos (API keys, credenciales). RE-1 CRÍTICO: nunca hardcodear en IaC/código.

## Decisión
Secretos en AWS Secrets Manager. El IaC crea el `sm.Secret` SIN valor; el valor se carga fuera
del código. La Lambda obtiene acceso de lectura vía `secret.grantRead(fn)` (least-privilege).

## Consecuencias
- (+) Cero secretos en git; rotación gestionada; acceso auditable.
- (+) Patrón ejemplar que todos los proyectos copian.
- (−) Costo por secreto; latencia de fetch (mitigable con la capa Parameters & Secrets).
