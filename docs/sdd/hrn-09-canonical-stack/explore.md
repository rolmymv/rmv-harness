# HRN-09 — Explore: Stack canónico Serverless TS + escalado incremental

> Fecha: 2026-06-19 · SDD completo · Fase: Explore · Req #4, #5

---

## Objetivo del slice

Definir EL stack por defecto para las apps que genera el harness, como artefacto vivo:
**ADRs por capa + plantillas IaC ejecutables**. Dos plantillas paralelas y nativas — **AWS**
(default) y **GCP** (cuando el cliente lo pide). Cada proyecto elige UNA; nunca ambas.
Patrón de escalado: arranca serverless (costo ~$0, escala a cero) y crece con la demanda.

## Por qué este slice cierra un hueco

HRN-07/08/12 construyeron el aparato para que el cliente APRUEBE la "Solución" (`solution.md`).
Pero hoy esa solución no tiene una arquitectura canónica detrás: cada proyecto inventaría su
stack. HRN-09 da la base común → developers distribuidos (req #4) construyen sobre lo mismo, y el
`solution.md` que el cliente firma tiene arquitectura real y consistente.

## Stack por capa — propuesta inicial (se confirma en Design con ADRs)

| Capa | AWS (default) | GCP (variante nativa) |
|------|---------------|------------------------|
| Frontend | Next.js / React + TS | Next.js / React + TS (igual; el front es cloud-agnóstico) |
| Cómputo backend | Lambda + API Gateway | Cloud Functions + API Gateway (o Cloud Run) |
| Datos | DynamoDB · Aurora Serverless v2 (relacional) | Firestore · Cloud SQL (relacional) |
| IaC | AWS CDK (TS) | Terraform o GCP-equivalente en TS/CDKTF |
| Auth | Cognito | Identity Platform / Firebase Auth |
| Almacenamiento | S3 | Cloud Storage |

> El **frontend es el mismo** en ambos (React+TS) — solo cambia el backend/infra. Esto reduce la
> divergencia entre plantillas: la mitad del stack es común.

## Patrón de escalado incremental (req #5)

Principio "start small → scale": el default es **serverless que escala a cero** (sin tráfico =
sin costo de cómputo). El crecimiento es por configuración, no por reescritura:
- Nivel 0 (arranque): serverless puro, pay-per-request, costo casi nulo.
- Nivel 1 (tracción): provisioned concurrency / min instances para latencia.
- Nivel 2 (escala): si una carga deja de encajar en serverless, migrar ese servicio a contenedores
  (ECS Fargate / Cloud Run) — documentado como ruta, no como default.

## Superficie de riesgo (DevSecOps shift-left)

| ID | Riesgo | Severidad | Nota |
|----|--------|-----------|------|
| RE-1 | **IaC con secretos hardcodeados** (claves, connection strings en CDK/Terraform) | CRÍTICO | Plantilla DEBE usar Secrets Manager / Secret Manager; nunca valores en el código IaC |
| RE-2 | **IAM/permisos demasiado amplios** por defecto en la plantilla | ALTO | Least-privilege desde el template; roles mínimos por función |
| RE-3 | **Datos sin cifrar en reposo** (DynamoDB/Firestore/S3) | ALTO | Cifrado en reposo activado por defecto en la plantilla (política d del harness) |
| RE-4 | **Sintaxis IaC desactualizada** (CDK/Terraform evolucionan rápido) | MEDIO | Verificar contra docs vigentes (Context7) antes de escribir; pinear versiones |
| RE-5 | **Divergencia de mantenimiento** entre plantilla AWS y GCP | MEDIO | Front común; documentar paridad; tests de "el template despliega" por cloud |
| RE-6 | **Costo runaway** por mala config (sin límites) | MEDIO | Budgets/alertas en la plantilla; límites de concurrencia |

> RE-1 es CRÍTICO: una plantilla que enseñe a hardcodear secretos propaga el antipatrón a TODOS
> los proyectos que la usen. La plantilla es ejemplar por diseño.

## Preguntas abiertas — RESUELTAS (2026-06-19)

1. **Formato: directorio `templates/stack/{aws,gcp}/` en el harness.** Coherente con
   `templates/client-pack/` que ya existe. El orquestador/developer copia la plantilla al arrancar
   un proyecto. Versionado con el harness, sin infraestructura extra. (Generador CLI = evolución
   futura si la ergonomía lo amerita.)

2. **IaC: AWS → CDK en TS; GCP → Terraform (HCL).** Terraform es el estándar de facto en GCP, lo
   que un dev de GCP espera. Se asume la divergencia de lenguaje (TS vs HCL) a cambio de madurez y
   menos fricción de contratación/mantenimiento. El front (React+TS) es común a ambos.

3. **Esqueleto mínimo desplegable:** un endpoint `GET /health` + una tabla/colección de ejemplo
   (cifrada en reposo) + stub de auth. Suficiente para probar el camino completo (request → cómputo
   → datos) sin sobrecargar la plantilla. El developer extiende desde ahí.

4. **Validación sin gasto cloud:** `cdk synth` (AWS) y `terraform plan`/`validate` (GCP) en el test
   del template — verifica que la IaC es válida y sintetizable SIN hacer `apply`/`deploy` real.
   Cero costo, corre en CI.

5. **Sí: el stack canónico se inyecta como default del gate de stack greenfield** (ya existe en
   HARNESS.md). `rmv-architect`/`rmv-cloud-architect` proponen este stack por defecto en greenfield;
   el cliente puede pedir otro (queda como waiver/ADR, igual que hoy).

## Restricciones heredadas (no negociables)

- Políticas de plataforma del harness (HARNESS.md): API+MCP, DB cifrada en reposo, TLS, auth/roles.
  La plantilla las cumple por defecto.
- Comentarios bilingües ES/EN en todo el código de la plantilla.
- Sin secretos en git; gate secret-scan.
- Verificar sintaxis IaC contra docs vigentes (no escribir de memoria).

## Salida del Explore

Stack por capa propuesto (front común, backend/infra por cloud), patrón de escalado en 3 niveles,
y superficie de riesgo con 1 CRÍTICO (RE-1 secretos en IaC) + 2 ALTOS (RE-2 IAM, RE-3 cifrado).
5 preguntas abiertas. Listo para Propose: confirmar herramientas IaC, formato de plantilla, y
alcance del esqueleto desplegable.
