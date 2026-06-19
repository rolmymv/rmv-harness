<!--
PLANTILLA — Client Approval Pack · Acta de entrega
Se DERIVA de: docs/sdd/{change}/verify + criterios de aceptación del spec
La genera: rmv-documentation · La materializa: rmv-orchestrator en docs/client-pack/{change}/delivery.md
Reglas: idioma del cliente, SIN jerga técnica. La seguridad se comunica como beneficio, no como acrónimo.
Reemplazá cada {{placeholder}}. Borrá estos comentarios al generar el documento final.
-->

# Acta de entrega — {{nombre_proyecto}}

> Documento para revisión y aprobación del cliente
> Fecha: {{fecha}} · Versión: {{version}}

---

## ¿Qué se entrega?

{{resumen_de_lo_entregado}}

## Lo que se construyó y quedó funcionando

Cada punto fue verificado antes de esta entrega:

| Funcionalidad | Estado |
|---------------|--------|
| {{funcionalidad_1}} | ✅ Verificada |
| {{funcionalidad_2}} | ✅ Verificada |
| {{funcionalidad_3}} | ✅ Verificada |

## ¿Cumple lo que se acordó?

Comparación contra el alcance aprobado al inicio:

| Lo que se pidió | ¿Se cumplió? |
|-----------------|--------------|
| {{criterio_1}} | {{si_no_nota}} |
| {{criterio_2}} | {{si_no_nota}} |

## Calidad y seguridad

- {{nota_calidad_pruebas}}
- {{nota_seguridad_en_lenguaje_simple}}

## Cómo acceder / usar

{{instrucciones_acceso_o_enlace}}

## Pendientes o acuerdos posteriores

> Si algo quedó fuera de esta entrega por acuerdo, se lista aquí.

- {{pendiente_1}}

---
## Aprobación

| Rol | Estado | Aprobado por | Fecha | Versión |
|-----|--------|--------------|-------|---------|
| Tech Lead | pending | — | — | — |
| Cliente   | pending | — | — | — |

> Esta entrega se da por aceptada solo cuando AMBAS aprobaciones están en `approved`.
> Estados: `pending` · `approved` · `changes-requested`.
