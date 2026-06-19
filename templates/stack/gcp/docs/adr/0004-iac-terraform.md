# ADR 0004 — IaC: Terraform (HCL)

## Contexto
La infraestructura GCP debe ser declarativa, versionable y revisable.

## Decisión
Terraform (HCL) con el provider `hashicorp/google` pineado. Es el estándar de facto en GCP — lo
que un dev de GCP espera encontrar — con enorme comunidad y documentación.

## Consecuencias
- (+) Madurez, comunidad, docs; menos fricción de contratación/mantenimiento en GCP.
- (−) Lenguaje distinto (HCL) al CDK de AWS (TS): el equipo maneja dos sintaxis de IaC. Aceptado a
  cambio de usar lo idiomático en cada cloud. El frontend común reduce la divergencia total.
- Alternativa descartada: CDKTF (TS, coherente con CDK) — menos maduro/adoptado que Terraform puro.
- Nota: verificar sintaxis contra docs vigentes al actualizar el provider.
