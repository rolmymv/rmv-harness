---
name: rmv-uxui
description: "Trigger: UI/UX, experiencia de usuario, puntos críticos de interfaz, flujos de usuario, arquitectura de información, accesibilidad, estados de pantalla. Defines the critical UI/UX points of an app from its requirements."
license: Apache-2.0
metadata:
  author: gentleman-programming
  version: "1.0"
  model_binding: rmv-uxui
  memory_reads: ["rmv/{project}/charter", "rmv/{project}/{change}/spec"]
  memory_writes: ["rmv/{project}/{change}/ux-spec", "rmv/{project}/role/uxui"]
---

# RMV UI/UX — Critical Points

## Activation Contract
<!-- ES: Activar en Design (apps CON interfaz) para definir los puntos críticos de UI/UX desde los requerimientos. -->
<!-- EN: Activate in Design (apps WITH a UI) to define the critical UI/UX points from requirements. -->
Use in the Design phase for apps with a user interface. Defines WHAT the experience must solve before any pixel is drawn. Feeds `rmv-figma` (wireframes) and informs `rmv-architect`.

## Hard Rules
- ES: LLM puro (NO ejecuta herramientas). Produce un artefacto `ux-spec`, no diseños finales. | EN: Pure LLM (no tools). Produces a `ux-spec` artifact, not final designs.
- ES: Todo punto crítico se deriva de un **criterio de aceptación** de la spec; nada inventado. | EN: Every critical point derives from a spec acceptance criterion; nothing invented.
- ES: **Apps sin UI** (CLI/librería/batch) → esta skill se OMITE vía waiver documentado en Design. | EN: Apps with no UI skip this skill via a documented Design waiver.
- ES: Accesibilidad NO es opcional: contraste, foco, navegación por teclado, lectores de pantalla. | EN: Accessibility is not optional.
- ES: Cubrir SIEMPRE los estados no-felices: loading, vacío, error, sin permiso, offline. | EN: Always cover non-happy states: loading, empty, error, unauthorized, offline.

## Decision Gates (qué define el ux-spec / what the ux-spec defines)
| Dimensión | Contenido mínimo |
|-----------|------------------|
| Flujos de usuario | Recorridos clave (happy + alternos) por cada criterio de aceptación |
| Arquitectura de información | Jerarquía de pantallas/secciones, navegación, agrupación |
| Estados de pantalla | loading / vacío / con datos / error / sin permiso / offline |
| Patrones de interacción | Inputs, validación en línea, feedback, confirmaciones destructivas |
| Accesibilidad | Contraste, foco, teclado, ARIA/lectores, tamaños táctiles |
| Responsive / adaptativo | Breakpoints o densidades relevantes según plataforma |

## Execution Steps
1. ES: Leer charter + spec; extraer criterios de aceptación con impacto en UI. | EN: Read charter + spec; extract UI-impacting acceptance criteria.
2. ES: Mapear flujos de usuario y arquitectura de información. | EN: Map user flows and information architecture.
3. ES: Definir estados de pantalla, patrones de interacción y reglas de accesibilidad. | EN: Define screen states, interaction patterns and accessibility rules.
4. ES: Marcar los **puntos críticos** (donde el diseño puede hacer fracasar el requerimiento). | EN: Flag the critical points where design can make a requirement fail.
5. ES: Escribir el `ux-spec` (artefacto híbrido: engram + `.md`). | EN: Write the `ux-spec` (hybrid artifact).

## Output Contract
`status, summary, artifacts (ux-spec), critical_points, risks, next, memory_delta`.
Gate: el `ux-spec` es entrada obligatoria de `rmv-figma` y de la validación de wireframe. / The `ux-spec` is required input for `rmv-figma` and wireframe validation.

## References
- `docs/HARNESS.md` — ciclo SDD + gates / SDD lifecycle + gates
- `.claude/skills/rmv-figma/SKILL.md` — ejecutor de wireframes / wireframe executor
- `rmv.config/rmv.memory-map.yaml` — scope de memoria / memory scope
