<!--
PLANTILLA — Gate de doble aprobación (HRN-07) · Artefacto de estado de firmas
Fuente de verdad del estado de aprobación de un slice. Se materializa en:
  docs/sdd/{change}/approvals.md  (y espejo engram rmv/{project}/{change}/approvals)
La opera: rmv-orchestrator (aplicador de gates + memory broker).
NO se firma editando este archivo a mano. El humano firma en su SUPERFICIE (DD-7):
  - Tech Lead → botón "Approve" del Pull Request de GitHub.
  - Cliente   → dropdown de estado en la página Notion del documento.
El orquestador LEE ambas superficies y ESCRIBE este archivo (espejo versionado, fuente de verdad).
El bloque de aprobación de cada documento del Client Approval Pack es su proyección legible.
Reemplazá cada {{placeholder}}. Borrá estos comentarios al generar el documento final.
-->

# Estado de aprobaciones — {{nombre_proyecto}} · {{slice}}

> Fuente de verdad de las firmas. Estados: `pending` · `approved` · `changes-requested`.
> Un gate avanza SOLO cuando AMBAS firmas (Tech Lead + Cliente) están en `approved`
> sobre la versión vigente del documento. La firma la pone un HUMANO; el harness no auto-aprueba.

---

## Gate de Alcance — bloquea el paso de Spec → Design

**Documento firmado:** `docs/client-pack/{{change}}/scope.md` · **Versión:** {{version_scope}}

| Rol | Estado | Aprobado por | Fecha | Versión aprobada |
|-----|--------|--------------|-------|------------------|
| Tech Lead | {{estado_tl}} | {{quien_tl}} | {{fecha_tl}} | {{ver_aprob_tl}} |
| Cliente   | {{estado_cli}} | {{quien_cli}} | {{fecha_cli}} | {{ver_aprob_cli}} |

**Resultado del gate:** {{abierto_o_bloqueado}}
<!-- abierto SOLO si ambas = approved sobre la versión vigente; si no, bloqueado -->

---

## Gate de Solución — bloquea el paso de Design → Tasks

> Este gate ABSORBE la validación de wireframe por cliente (el wireframe es parte de `solution.md`).

**Documento firmado:** `docs/client-pack/{{change}}/solution.md` · **Versión:** {{version_solution}}

| Rol | Estado | Aprobado por | Fecha | Versión aprobada |
|-----|--------|--------------|-------|------------------|
| Tech Lead | {{estado_tl_s}} | {{quien_tl_s}} | {{fecha_tl_s}} | {{ver_aprob_tl_s}} |
| Cliente   | {{estado_cli_s}} | {{quien_cli_s}} | {{fecha_cli_s}} | {{ver_aprob_cli_s}} |

**Resultado del gate:** {{abierto_o_bloqueado_s}}

---

## Acta de entrega — registro de aceptación (NO bloquea avance)

> Se firma en Verify. Es el cierre del slice; no es compuerta hacia una fase siguiente.

**Documento firmado:** `docs/client-pack/{{change}}/delivery.md` · **Versión:** {{version_delivery}}

| Rol | Estado | Aprobado por | Fecha | Versión aprobada |
|-----|--------|--------------|-------|------------------|
| Tech Lead | {{estado_tl_d}} | {{quien_tl_d}} | {{fecha_tl_d}} | {{ver_aprob_tl_d}} |
| Cliente   | {{estado_cli_d}} | {{quien_cli_d}} | {{fecha_cli_d}} | {{ver_aprob_cli_d}} |

---

## Reglas de invalidación por versión

- ES: Una firma aprueba una VERSIÓN específica del documento. Si el documento cambia (nueva
  versión), las firmas de la versión anterior se INVALIDAN automáticamente → vuelven a `pending`.
  Nadie aprueba a ciegas una versión que no vio.
- ES: `changes-requested` de cualquiera de los dos roles DETIENE el avance y devuelve el slice a
  la fase que produjo el documento (Alcance→Spec, Solución→Design).
- ES: En modo automático/CI, un gate con firmas pendientes reporta `awaiting-approval` y NO finge
  un pase (mismo principio que `rmv-uat` con `not-executable`).
