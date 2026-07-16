<!--
ES: Espejo Notion del harness RMV (proyección humana). Autor: RMV. Regla operada por
    rmv-orchestrator. NOTA: Notion es candidato a ELIMINACIÓN del harness; vive aislado
    en este reference para poder retirarlo sin tocar la lógica core del orquestador.
EN: RMV harness Notion mirror (human projection). Author: RMV. NOTE: Notion is a candidate
    for REMOVAL; kept isolated here so it can be retired without touching core logic.
-->

# Espejo Notion / Notion mirror (proyección humana, best-effort, NO bloqueante)

ES: El store híbrido (engram + `.md` en git) sigue siendo canónico; Notion solo refleja para
humanos. Es best-effort y **NUNCA** bloquea un gate.
EN: The hybrid store stays canonical; Notion only mirrors for humans. Best-effort, never blocks a gate.

## Modelo / Model
- ES: Kanban **DB-por-tarea**: Status `To Do` / `In Progress` / `Done`, propiedad `Slice`.
- EN: DB-per-task Kanban: Status To Do/In Progress/Done, `Slice` property.

## Reglas duras / Hard rules
- ES: Como `rmv-documentation` es no-Claude (LLM puro, no ejecuta MCP), el push de docs a Notion lo hace el orquestador con el contenido de ese rol. | EN: Since rmv-documentation is non-Claude, the orchestrator pushes its docs to Notion.
- ES: Si falta `NOTION_TOKEN`/MCP → `notion: skipped` y seguir; jamás bloquear un gate por Notion. | EN: No token/MCP → `notion: skipped` and continue.
- ES: Usar SOLO el MCP de proyecto (`mcp__notion__*`), **NUNCA** el conector de cuenta (`mcp__claude_ai_Notion__*`). | EN: Use ONLY the project MCP, never the account connector.
- ES: La vista Kanban (board) no es creable por la API oficial → el tablero queda vista tabla; la crea el humano una vez. | EN: The board view isn't API-creatable; it stays a table view, created once by a human.
- ES: El contenido que se publique honra `project.language` del Charter (español colombiano por defecto, o inglés de EE.UU. si se declaró al inicio). | EN: Published content honors the Charter's `project.language`.

## Flujo por fase / Per-phase flow (idempotente, sobre `notion-refs.database_id`)
- ES: **Tasks** → crear un card por tarea (Status `To Do`, `Slice` = slice); guardar page-id en `notion-refs.cards`. | EN: Tasks → one card per task; store page-id.
- ES: **Apply/Verify** → mover el Status del card (`To Do`→`In Progress`→`Done`). | EN: Apply/Verify → move card Status.
- ES: **Release** → publicar los docs de `rmv-documentation` como páginas Notion y enlazarlas a los cards del slice. | EN: Release → publish docs as Notion pages, link to slice cards.
- ES: Sin Notion → `notion: skipped` en el resumen de fase; no bloquear. | EN: No Notion → `notion: skipped`; don't block.

## Estado / Status
> ES: **Notion es candidato a eliminación del harness.** Si se retira, borrar este reference y la línea que lo enlaza en `SKILL.md`; nada más depende de él. | EN: Notion is a removal candidate; if retired, delete this file and its link in SKILL.md.
