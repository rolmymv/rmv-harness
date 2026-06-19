<!--
PLANTILLA — Client Approval Pack · Alcance del proyecto
Se DERIVA de: docs/sdd/{change}/explore.md + spec.md
La genera: rmv-documentation · La materializa: rmv-orchestrator en docs/client-pack/{change}/scope.md
Reglas: idioma del cliente (default español), SIN jerga técnica (STRIDE/SAST/DAST/etc.).
Reemplazá cada {{placeholder}}. Borrá estos comentarios al generar el documento final.
-->

# Alcance del proyecto — {{nombre_proyecto}}

> Documento para revisión y aprobación del cliente
> Fecha: {{fecha}} · Versión: {{version}}

---

## ¿Qué vamos a construir?

{{resumen_en_una_frase_clara}}

En palabras simples: {{descripcion_para_no_tecnico}}

## Lo que SÍ incluye este proyecto

- {{funcionalidad_1}}
- {{funcionalidad_2}}
- {{funcionalidad_3}}

## Lo que NO incluye (fuera de alcance)

> Aclarar esto ahora evita malentendidos después.

- {{fuera_de_alcance_1}}
- {{fuera_de_alcance_2}}

## ¿Para quién es?

{{usuarios_objetivo}}

## ¿Cómo sabremos que está bien hecho?

Estos son los resultados que el proyecto debe lograr para considerarse exitoso:

- {{criterio_exito_1}}
- {{criterio_exito_2}}
- {{criterio_exito_3}}

## Tiempos y entregas estimadas

| Etapa | Qué recibe el cliente | Estimado |
|-------|------------------------|----------|
| {{etapa_1}} | {{entregable_1}} | {{tiempo_1}} |
| {{etapa_2}} | {{entregable_2}} | {{tiempo_2}} |

> Los tiempos son estimaciones; se confirman al aprobar este alcance.

---
## Aprobación

| Rol | Estado | Aprobado por | Fecha | Versión |
|-----|--------|--------------|-------|---------|
| Tech Lead | pending | — | — | — |
| Cliente   | pending | — | — | — |

> Este documento avanza el proyecto solo cuando AMBAS aprobaciones están en `approved`.
> Estados: `pending` · `approved` · `changes-requested`.
