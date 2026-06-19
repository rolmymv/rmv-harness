# HRN-07 — Propose (liviano): Gate de doble aprobación humana (Tech Lead + Cliente)

> Fecha: 2026-06-19 · SDD liviano (Propose → Apply directo) · Branch: feat/hrn-08-client-approval-pack

---

## Problema

HRN-08 dejó cada documento del Client Approval Pack con un **bloque de aprobación** vacío
(Tech Lead + Cliente, en `pending`). Pero hoy NO existe el mecanismo que: (1) detenga el ciclo
hasta que ambas firmas estén en `approved`, (2) registre quién aprobó qué versión y cuándo,
(3) maneje el caso `changes-requested`. El requerimiento #3 del producto exige exactamente eso:
"cada fase avanza luego de la aprobación del Tech Lead Y del cliente".

## Solución

Un **gate de doble aprobación** de primera clase en el ciclo SDD: dos fases producen un
documento del Approval Pack y NO avanzan hasta tener ambas firmas. El estado vive en un
artefacto que el orquestador (memory broker + aplicador de gates) controla.

## Decisiones de diseño

### DD-1: Qué fases tienen el gate (dos puntos de aprobación de cliente)

| Gate | Tras la fase | Documento que se firma | Bloquea el paso a |
|------|--------------|------------------------|-------------------|
| **Gate de Alcance** | Spec | `scope.md` | Design |
| **Gate de Solución** | Design | `solution.md` | Tasks |

El **Acta de entrega** (`delivery.md`) se firma en Verify pero NO bloquea un paso siguiente
(es el cierre); su firma es registro de aceptación, no compuerta de avance. Por eso el gate
bloqueante son DOS, no tres.

> Nota: el gate de Solución (tras Design) ABSORBE el gate de wireframe que ya existía en el
> harness (validación de wireframe por cliente, bloqueante). No se duplica: el wireframe es
> parte de `solution.md`, y su aprobación es la firma del Cliente en este gate.

### DD-2: Dos firmas, dos preguntas distintas

- **Tech Lead** → "¿es técnicamente correcto y construible?" (revisa contra el artefacto SDD técnico)
- **Cliente** → "¿es lo que pedí?" (revisa el documento del Approval Pack en su idioma)

Ambas deben estar en `approved`. Una sola no basta. `changes-requested` de cualquiera de los
dos DETIENE el avance y devuelve el slice a la fase que produjo el documento.

### DD-3: Dónde vive el estado — artefacto de aprobación por gate

Nuevo artefacto de fase: `approvals.md` bajo `{project}/docs/sdd/{change}/`, espejado en engram
como `rmv/{project}/{change}/approvals`. Es la FUENTE DE VERDAD del estado de las firmas. El
bloque de aprobación dentro de cada documento del Approval Pack (HRN-08) es la **proyección
legible** de este artefacto — mismo principio derivar-no-duplicar del pack.

El orquestador, al aplicar el gate, lee `approvals.md`; si ambas firmas no están `approved`,
el gate FALLA y el ciclo no avanza. Esto encaja en el Execution Step 4 del orquestador
("Fan-in: validá el contrato de resultado y aplicá el gate de la fase").

### DD-4: Modo manual por defecto (la firma es HUMANA)

La firma la pone un HUMANO, no la IA. El harness NO auto-aprueba. El orquestador, al llegar a un
gate de aprobación, PAUSA y espera la firma explícita de ambos roles en sus superficies (ver DD-7).
El humano NO edita `approvals.md` directamente: ese archivo es el ESPEJO que el orquestador escribe
leyendo las superficies de firma. En modo automático/CI, un gate de aprobación pendiente reporta
`awaiting-approval` y NO finge un pase — mismo principio que `rmv-uat` con `not-executable`.

### DD-5: Trazabilidad e idempotencia

Cada firma registra: rol (Tech Lead | Cliente), estado, identidad de quien aprobó, fecha,
y la **versión del documento** aprobada. Si el documento cambia tras una aprobación (nueva
versión), las firmas de esa versión se INVALIDAN y vuelven a `pending` — no se aprueba a ciegas
una versión que el firmante no vio. La versión es el ancla.

### DD-6: Quién opera el gate

`rmv-orchestrator` (executor, ya es aplicador de gates y memory broker). NO se crea un rol nuevo.
El orquestador escribe `approvals.md` y sincroniza el bloque de aprobación de los documentos del
pack. Es coherente con su rol actual; el memory-map ya le da `writes: rmv/{project}/**`.

### DD-7: Dónde firma cada humano — superficies de firma

`approvals.md` NO es donde se firma; es el espejo versionado de dos superficies reales donde el
humano hace click. Cada rol firma donde YA trabaja:

| Rol | Superficie de firma | Cómo firma (el click) | Cómo lo lee el orquestador |
|-----|---------------------|------------------------|----------------------------|
| **Tech Lead** | Pull Request de GitHub | Botón **"Approve"** del review del PR. El review aprobado ES la firma técnica. | Estado del review del PR (vía `gh`/API). `changes-requested` del review → `changes-requested` en el gate. |
| **Cliente** | Página de Notion (espejo humano ya cableado) | **Dropdown de estado** `pending → approved` en la página del documento. Sin git, sin Markdown. | Propiedad de estado vía `mcp__notion__*`. |

**Flujo de sincronización (orquestador):**
1. Al abrir un gate, el orquestador asegura el PR (Tech Lead) y la página Notion del documento
   (Cliente), ambos en `pending`.
2. El humano hace click en su superficie. NO toca `approvals.md`.
3. El orquestador lee ambas superficies, escribe el estado resultante en `approvals.md`
   (fuente de verdad versionada) y refleja el bloque de aprobación del documento del pack.
4. Gate abierto SOLO si ambas superficies = `approved` sobre la versión vigente (DD-5).

**Degradación (best-effort, como el espejo Notion):**
- Sin `gh`/PR disponible → la firma del Tech Lead se registra manualmente en `approvals.md` con
  trazabilidad (fallback documentado), nunca se omite.
- Sin `NOTION_TOKEN`/MCP → el gate reporta la firma del Cliente como `awaiting-approval`; el
  orquestador registra `notion: skipped` para la superficie, pero el gate NO se da por aprobado.
- Regla dura: la ausencia de una superficie NUNCA equivale a un `approved`. Sin firma real, el
  gate permanece bloqueado.

> Evolución futura (no en este slice): una mini-app de aprobación propia como superficie única
> para el cliente, parte del harness como producto vendible (#10). Notion cubre el caso hoy.

## Alcance de este slice

**Incluye**: el artefacto `approvals.md` (plantilla + esquema de estados), la regla del gate
bloqueante en `docs/HARNESS.md` integrada al ciclo SDD, la conexión con el bloque de aprobación
de HRN-08, y el manejo de `changes-requested` / invalidación por versión.

**NO incluye**: UI de aprobación, notificaciones por email, integración con un sistema de firma
externo (DocuSign, etc.), automatización de la identidad del firmante. La firma es una edición
manual trazable del `.md` por ahora.

## Riesgos

| ID | Riesgo | Mitigación |
|---|---|---|
| R-1 | El humano aprueba sin leer (firma de goma) | DD-5: la firma ancla a una VERSIÓN; cambios la invalidan |
| R-2 | El gate se saltea en modo automático | DD-4: `awaiting-approval`, nunca finge pase (como rmv-uat) |
| R-3 | Desincronía entre `approvals.md` y el bloque del pack | DD-3: `approvals.md` es la fuente; el bloque del pack se regenera desde él |
| R-4 | Duplica el gate de wireframe existente | DD-1: el gate de Solución ABSORBE el de wireframe, no lo duplica |
