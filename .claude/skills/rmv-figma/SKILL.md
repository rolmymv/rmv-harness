---
name: rmv-figma
description: "Trigger: wireframe, Figma, pantallas iniciales, mockup, prototipo para validación del cliente, diseño visual de UI. Creates wireframes and initial screens in Figma for client/user validation."
license: Apache-2.0
metadata:
  author: gentleman-programming
  version: "1.0"
  model_binding: rmv-figma
  memory_reads: ["rmv/{project}/charter", "rmv/{project}/{change}/spec", "rmv/{project}/{change}/ux-spec", "rmv/{project}/notion-refs"]
  memory_writes: ["rmv/{project}/{change}/wireframes"]
---

# RMV Figma — Wireframes & Initial Screens

## Activation Contract
<!-- ES: Activar en Design (tras rmv-uxui) para materializar wireframes y pantallas iniciales en Figma. -->
<!-- EN: Activate in Design (after rmv-uxui) to build wireframes and initial screens in Figma. -->
Use after `rmv-uxui` to turn the `ux-spec` into wireframes/initial screens in Figma, then send them to client/user validation. Gates the transition Design → Tasks for apps with UI.

## Hard Rules
- ES: Ejecutada por **Claude** (usa el MCP de Figma). Si el MCP/credenciales no están → reportar `not-executable`, NUNCA fingir. | EN: Claude-executed (uses Figma MCP); if MCP/credentials are missing, report `not-executable`, never fake.
- ES: Solo materializa lo que está en el `ux-spec`. No agrega features ni pantallas no especificadas. | EN: Only materializes what the `ux-spec` defines; no unspecified features/screens.
- ES: La salida es WIREFRAME/baja fidelidad para validar flujo y contenido, no UI final pulida. | EN: Output is wireframe/low-fidelity to validate flow and content, not polished final UI.
- ES: **Gate bloqueante:** sin aprobación del cliente/usuario NO se pasa a Tasks (apps con UI). | EN: Blocking gate: no client approval, no Tasks (UI apps).
- ES: Registrar links de Figma + inventario de pantallas en el artefacto `wireframes`. | EN: Record Figma links + screen inventory in the `wireframes` artifact.
- ES: Para el espejo Notion (adjuntar links al card del slice) usá SOLO el MCP de proyecto (`mcp__notion__*`); NUNCA el conector de cuenta (`mcp__claude_ai_Notion__*`). | EN: For the Notion mirror (attach links to the slice card) use ONLY the project MCP (`mcp__notion__*`); NEVER the account connector.

## Decision Gates (disponibilidad / availability)
| Situación | Acción |
|-----------|--------|
| Figma MCP + token disponibles | Crear/actualizar wireframes en Figma; devolver links |
| MCP presente, sin token | `not-executable`: pedir `FIGMA_API_KEY` al humano |
| Sin MCP de Figma | Fallback: entregar wireframes en formato textual/markdown y marcar Figma pendiente |

## Execution Steps
1. ES: Verificar disponibilidad del MCP de Figma y credenciales. | EN: Check Figma MCP + credentials.
2. ES: Leer `ux-spec`: flujos, pantallas, estados, jerarquía. | EN: Read `ux-spec`: flows, screens, states, hierarchy.
3. ES: Crear los wireframes/pantallas iniciales en Figma (una por estado clave). | EN: Build wireframes/initial screens in Figma (one per key state).
4. ES: Registrar links + inventario en el artefacto `wireframes`. | EN: Record links + inventory in the `wireframes` artifact.
5. ES: **Espejo Notion (best-effort):** si hay `notion-refs.database_id`, adjuntá los links de Figma a los cards del slice actual (propiedad/sección de wireframe). Si falta Notion → `notion: skipped`, NO bloquees. | EN: **Notion mirror (best-effort):** if `notion-refs.database_id` exists, attach the Figma links to the current slice's cards (wireframe property/section). If Notion is absent → `notion: skipped`, do NOT block.
6. ES: Enviar a validación del cliente/usuario; registrar veredicto (aprobado/cambios). | EN: Send to client/user validation; record verdict.

## Output Contract
`status (pass|fail|not-executable), summary, artifacts (wireframes + Figma links), validation (aprobado|cambios|pendiente), risks, next, memory_delta`.
Gate: en apps con UI, `validation != aprobado` BLOQUEA el paso a Tasks. / In UI apps, `validation != approved` BLOCKS the move to Tasks.

## References
- `docs/HARNESS.md` — ciclo SDD + gates / SDD lifecycle + gates
- `.claude/skills/rmv-uxui/SKILL.md` — define el ux-spec / defines the ux-spec
- `.mcp.json` / `.env.example` — cableado del MCP de Figma / Figma MCP wiring
- `rmv.config/rmv.memory-map.yaml` — scope de memoria / memory scope
