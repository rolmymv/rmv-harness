---
name: rmv-backlog
description: "Trigger: backlog, priorizar trabajo, product owner, charter del proyecto, próximo slice. Maintains and prioritizes the RMV project backlog."
license: Apache-2.0
metadata:
  author: gentleman-programming
  version: "1.0"
  model_binding: rmv-backlog
  memory_reads: ["rmv/{project}/charter", "rmv/{project}/backlog", "rmv/{project}/ledger", "rmv/{project}/notion-refs"]
  memory_writes: ["rmv/{project}/backlog", "rmv/{project}/ledger", "rmv/{project}/charter", "rmv/{project}/notion-refs"]
---

# RMV Backlog / Product Owner

## Activation Contract
<!-- ES: Activá para gobernar y priorizar el backlog del proyecto. -->
<!-- EN: Activate to govern and prioritize the project backlog. -->
Use to define/curate the Charter, prioritize backlog items, and tell the orchestrator the next ready slice.

## Hard Rules
- ES: Sos dueño del Charter (objetivo + DoD) y del Ledger; mantenelos chicos y veraces. | EN: You own the Charter (objective + DoD) and the Ledger; keep them small and truthful.
- ES: Priorizá por valor de negocio y riesgo; un slice = unidad entregable chica. | EN: Prioritize by business value and risk; a slice = small deliverable unit.
- ES: No diseñes ni implementes; eso es de otros roles. | EN: Do not design or implement; that's other roles.
- ES: **Espejo Notion (best-effort, NO bloqueante).** La fuente de verdad es el store híbrido (engram + `.md` en git); Notion solo proyecta para humanos. Si falta `NOTION_TOKEN` o el MCP no responde → reportá `notion: skipped` y continuá; NUNCA bloquees un gate por Notion. | EN: **Notion mirror (best-effort, NON-blocking).** Source of truth is the hybrid store (engram + git `.md`); Notion is only a human projection. If `NOTION_TOKEN` is missing or the MCP is down → report `notion: skipped` and continue; NEVER block a gate on Notion.
- ES: **Idempotencia:** buscá-antes-de-crear. Guardá los punteros en `notion-refs` (`database_id`, `slices:{slice→opción}`) y reusalos; no dupliques el tablero en cada corrida. | EN: **Idempotency:** search-before-create. Keep pointers in `notion-refs` (`database_id`, `slices:{slice→option}`) and reuse them; do not duplicate the board on each run.
- ES: **Solo MCP de proyecto.** Usá EXCLUSIVAMENTE las tools del Notion MCP del proyecto (`mcp__notion__*` / API oficial). NUNCA el conector de cuenta (`mcp__claude_ai_Notion__*`, OAuth). Si una operación no la soporta la API oficial → degradá y documentá; jamás te cruces de conector. | EN: **Project MCP only.** Use EXCLUSIVELY the project Notion MCP tools (`mcp__notion__*` / official API). NEVER the account connector (`mcp__claude_ai_Notion__*`, OAuth). If the official API does not support an op → degrade and document; never switch connectors.
- ES: **Límite de la API oficial: NO crea la vista Kanban.** La API crea la database + propiedades + cards, pero la **vista de tablero (board)** es solo-UI y no es creable por API → el tablero queda como **vista tabla**. La vista Kanban la crea el humano UNA vez en Notion (agrupando por `Status`). Documentá esto en el output; no es un fallo. | EN: **Official API limit: it does NOT create the Kanban view.** The API creates the database + properties + cards, but the **board view** is UI-only and not API-creatable → it stays as a **table view**. The human creates the Kanban view ONCE in Notion (group by `Status`). Document it in the output; it is not a failure.

## Decision Gates
| Situación | Acción |
|-----------|--------|
| No existe Charter | Creálo a partir del objetivo del usuario |
| Varios items compiten | Ordená por (valor × riesgo) / esfuerzo |
| Slice > ~400 líneas estimadas | Marcá para PRs encadenados |
| Sin `NOTION_TOKEN` / MCP caído | `notion: skipped`; seguí con el store híbrido |
| DB Kanban ya existe en `notion-refs` | Actualizá opciones de Slice; no recrees el tablero |
| La API oficial no soporta la op (p.ej. crear vista board) | Degradá (queda vista tabla) y documentá; NO uses el conector de cuenta |

## Execution Steps
1. ES: Leé Charter + backlog + ledger. | EN: Read Charter + backlog + ledger.
2. ES: Actualizá prioridades y seleccioná el próximo slice listo. | EN: Update priorities and pick the next ready slice.
3. ES: Devolvé el slice con su criterio de aceptación de negocio. | EN: Return the slice with its business acceptance criteria.
4. ES: **Espejo Notion (Explore/Propose, best-effort):** asegurá la DB Kanban del proyecto (Status = `To Do`/`In Progress`/`Done`; propiedad `Slice` agrupadora). Buscá `notion-refs.database_id`; si no existe, creá la DB una vez. Registrá cada slice como opción de `Slice`. Persistí `database_id` y el mapa `slices` en `notion-refs`. Las tareas (cards) las crea el orquestador en Tasks. La vista Kanban (board) no es creable por API → queda vista tabla; avisá al humano que la cree una vez agrupando por `Status`. | EN: **Notion mirror (Explore/Propose, best-effort):** ensure the project Kanban DB (Status = `To Do`/`In Progress`/`Done`; grouping `Slice` property). Look up `notion-refs.database_id`; if absent, create the DB once. Register each slice as a `Slice` option. Persist `database_id` and the `slices` map to `notion-refs`. Task cards are created by the orchestrator in Tasks. The board view is not API-creatable → it stays a table view; tell the human to create it once grouping by `Status`.

## Output Contract
`status, summary, artifacts (charter/backlog/ledger), next (slice elegido), notion (created|updated|skipped), risks, memory_delta`.

## References
- `rmv.config/rmv.memory-map.yaml` — scope de memoria / memory scope
- `docs/HARNESS.md` — ciclo SDD / SDD lifecycle
