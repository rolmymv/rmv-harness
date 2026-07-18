<!--
PLANTILLA — Gate de aprobación (HRN-07, actualizado por HRN-14) · Artefacto de estado de firma
Fuente de verdad del estado de aprobación de un slice. Se materializa en:
  docs/sdd/{change}/approvals.md  (y espejo engram rmv/{project}/{change}/approvals)
La opera: rmv-orchestrator (aplicador de gates + memory broker).
NO se firma editando este archivo a mano. El humano firma en su SUPERFICIE (DD-7):
  - Tech Lead → botón "Approve" del Pull Request de GitHub.
El orquestador LEE la superficie y ESCRIBE este archivo (espejo versionado, fuente de verdad).
Nota (HRN-14): el gate es de UNA firma (Tech Lead). La aprobación del CLIENTE se gestiona
FUERA del harness — el PM la maneja con los documentos del Client Approval Pack como insumo
(p. ej. Word por email). El harness NO captura ni valida la firma del cliente.
Reemplazá cada {{placeholder}}. Borrá estos comentarios al generar el documento final.
-->

# Estado de aprobaciones — {{nombre_proyecto}} · {{slice}}

> Fuente de verdad de la firma. Estados: `pending` · `approved` · `changes-requested`.
> Un gate avanza SOLO cuando la firma del Tech Lead está en `approved` sobre la versión
> vigente del documento. La firma la pone un HUMANO; el harness no auto-aprueba.

---

## Gate de Alcance — bloquea el paso de Spec → Design

**Documento firmado:** `docs/client-pack/{{change}}/scope.md` · **Versión:** {{version_scope}}

| Rol | Estado | Aprobado por | Fecha | Versión aprobada |
|-----|--------|--------------|-------|------------------|
| Tech Lead | {{estado_tl}} | {{quien_tl}} | {{fecha_tl}} | {{ver_aprob_tl}} |

**Resultado del gate:** {{abierto_o_bloqueado}}
<!-- abierto SOLO si la firma del Tech Lead = approved sobre la versión vigente; si no, bloqueado -->

---

## Gate de Solución — bloquea el paso de Design → Tasks

> Este gate ABSORBE la validación de wireframe (el wireframe HTML es parte de `solution.md`).

**Documento firmado:** `docs/client-pack/{{change}}/solution.md` · **Versión:** {{version_solution}}

| Rol | Estado | Aprobado por | Fecha | Versión aprobada |
|-----|--------|--------------|-------|------------------|
| Tech Lead | {{estado_tl_s}} | {{quien_tl_s}} | {{fecha_tl_s}} | {{ver_aprob_tl_s}} |

**Resultado del gate:** {{abierto_o_bloqueado_s}}

---

## Acta de entrega — registro de aceptación (NO bloquea avance)

> Se firma en Verify. Es el cierre del slice; no es compuerta hacia una fase siguiente.

**Documento firmado:** `docs/client-pack/{{change}}/delivery.md` · **Versión:** {{version_delivery}}

| Rol | Estado | Aprobado por | Fecha | Versión aprobada |
|-----|--------|--------------|-------|------------------|
| Tech Lead | {{estado_tl_d}} | {{quien_tl_d}} | {{fecha_tl_d}} | {{ver_aprob_tl_d}} |

---

## Reglas de invalidación por versión

- ES: La firma aprueba una VERSIÓN específica del documento. Si el documento cambia (nueva
  versión), la firma de la versión anterior se INVALIDA automáticamente → vuelve a `pending`.
  Nadie aprueba a ciegas una versión que no vio.
- ES: `changes-requested` del Tech Lead DETIENE el avance y devuelve el slice a la fase que
  produjo el documento (Alcance→Spec, Solución→Design).
- ES: En modo automático/CI, un gate con firma pendiente reporta `awaiting-approval` y NO finge
  un pase (mismo principio que `rmv-uat` con `not-executable`).
- ES: La aprobación del cliente vive FUERA del harness (la gestiona el PM). Los documentos del
  Client Approval Pack son el insumo para ese proceso externo; el harness no la registra.
