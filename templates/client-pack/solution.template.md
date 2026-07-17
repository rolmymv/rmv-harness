<!--
PLANTILLA — Client Approval Pack · Solución y diseño
Se DERIVA de: docs/sdd/{change}/design.md + wireframes (HTML self-contained en docs/sdd/{change}/wireframes/)
La genera: rmv-documentation · La materializa: rmv-orchestrator en docs/client-pack/{change}/solution.md
Reglas: idioma del cliente, SIN jerga técnica. El diagrama es Mermaid AGNÓSTICO de proveedor (DD-6):
  cajas conceptuales + notas de beneficio, NUNCA iconos ni nombres de servicio AWS/GCP.
Reemplazá cada {{placeholder}}. Borrá estos comentarios al generar el documento final.
-->

# Solución y diseño — {{nombre_proyecto}}

> Documento para revisión y aprobación del cliente
> Fecha: {{fecha}} · Versión: {{version}}

---

## ¿Cómo se va a ver?

A continuación, las pantallas principales de la aplicación tal como las usará el cliente final.

{{enlaces_o_imagenes_wireframes}}

> Estos son los diseños iniciales (wireframes HTML — se abren en un navegador). Su aprobación nos permite avanzar a construir.

## ¿Cómo funciona por dentro? (en simple)

Este es el recorrido de la información en la aplicación, sin tecnicismos:

```mermaid
flowchart LR
    U[Usuario] --> W[App Web]
    W --> API[Servicios de la app]
    API --> DB[(Base de datos<br/>encriptada)]
    API --> F[Archivos / Media]
```

**Qué significa cada parte:**

- **App Web** — {{que_ve_el_usuario}}
- **Servicios de la app** — {{que_hacen}}
- **Base de datos encriptada** — {{que_datos_guarda}}

## ¿Por qué este diseño?

| Beneficio | Qué significa para el cliente |
|-----------|-------------------------------|
| Arranca con costo mínimo | {{explicacion_costo_bajo_inicial}} |
| Escala automáticamente | A medida que entran más usuarios, la app crece sola sin caerse |
| Datos protegidos | La información viaja y se guarda encriptada |
| Disponible cuando se necesita | {{nota_disponibilidad}} |

## Si en el futuro crece

{{nota_escalabilidad_incremental}}

---
## Aprobación

| Rol | Estado | Aprobado por | Fecha | Versión |
|-----|--------|--------------|-------|---------|
| Tech Lead | pending | — | — | — |
| Cliente   | pending | — | — | — |

> Este documento avanza el proyecto solo cuando AMBAS aprobaciones están en `approved`.
> Estados: `pending` · `approved` · `changes-requested`.
