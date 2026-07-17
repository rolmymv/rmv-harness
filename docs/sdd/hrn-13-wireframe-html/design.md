<!--
ES: Diseño consolidado de HRN-13 (Propose+Spec+Design+Tasks) — retiro de Figma y skill rmv-wireframe (HTML).
EN: HRN-13 consolidated design (Propose+Spec+Design+Tasks) — Figma retirement and rmv-wireframe (HTML) skill.
-->

# HRN-13 — Retirar Figma → wireframes HTML · Diseño consolidado

- **Fecha / Date:** 2026-07-17 · **Fases:** Propose + Spec + Design + Tasks (corrido)
- **Precede a:** Apply (checkpoint humano ANTES de tocar código)

---

## 1. Propose — enfoque

**Enfoque elegido:** reemplazo 1-a-1 de `rmv-figma` por `rmv-wireframe`, manteniendo su lugar en el flujo (Design, executor, gate bloqueante) y cambiando solo el MEDIO del entregable (Figma MCP → archivo `.html` self-contained). Retiro total de la dependencia Figma (MCP + env + menciones).

**Descartado:** dejar Figma como opción secundaria (contradice "retirar por completo") · generar HTML como `llm-pure` (el humano eligió executor).

## 2. Spec — criterios de aceptación (verificables)

- **AC1** — No queda NINGUNA referencia viva a Figma en config/skills/docs operativos (`.mcp.json`, `rmv.models.yaml`, `rmv.memory-map.yaml`, `HARNESS.md`, `HARNESS-FLUJO-PASO-A-PASO.md`, `rmv-uxui`, `.env.example`, README, CHANGELOG). Los `.md` históricos (hrn-00/04/05) se conservan como trazabilidad.
- **AC2** — Existe la skill `rmv-wireframe` (`author: RMV`, inglés, ≤1000 tokens, reglas `MUST/NEVER` parseables) que lee `ux-spec` y produce `.html`.
- **AC3** — El `.html` generado es **self-contained**: CSS y JS inline, sin CDNs ni assets externos; abre en un browser offline.
- **AC4** — El entregable vive en `docs/sdd/{change}/wireframes/` y `solution.md` lo enlaza por ruta relativa (integración Approval Pack HRN-07/08/12 intacta).
- **AC5** — El gate sigue bloqueante: en apps con UI, `validation != approved` BLOQUEA Design → Tasks.
- **AC6** — Binding y slice renombrados; `rmv-hard-rules.json` regenerado; `rmv-uxui` apunta a `rmv-wireframe`.
- **AC7** — `.mcp.json` ya no declara el server `figma`; el harness arranca sin `FIGMA_API_KEY`.

## 3. Design — skill `rmv-wireframe`

### Contrato / Frontmatter
- `name: rmv-wireframe`, `author: RMV`, `model_binding: rmv-wireframe`, `execution_mode: executor`.
- `memory_reads`: charter, `{change}/spec`, `{change}/ux-spec`, `notion-refs`.
- `memory_writes`: `{change}/wireframes`.

### Hard rules (parseables)
- **MUST:** Emit self-contained HTML — all CSS/JS inline, no external CDNs, fonts, or remote assets; the client must open it offline in a browser.
- **MUST:** Materialize only what the `ux-spec` defines (screens, states, flows); invent no screen or feature — additions bypass requirements and inflate scope silently.
- **MUST:** Apply the `frontend-design` skill for visual discipline — a raw wireframe with no typographic/spacing intent reads as broken, not as low-fidelity.
- **MUST:** Deliver low/mid-fidelity wireframes, not polished final UI — high fidelity here anchors the client to visuals instead of function.
- **MUST:** Write the `.html` under `docs/sdd/{change}/wireframes/` and link it from `solution.md` by relative path — an unlinked wireframe never reaches the Solution gate.
- **NEVER:** Let the slice move to Tasks without client approval of the wireframe (UI apps) — this is a blocking gate; skipping it ships a UI nobody signed off.
- **ALWAYS:** Record the `.html` paths + screen inventory in the `wireframes` artifact — without trace the validation cannot be audited.

### Decision gates (fidelity/availability)
| Situation | Action |
|-----------|--------|
| ux-spec present | Generate one HTML per key screen/state (or a single multi-screen HTML) |
| No ux-spec | `not-executable`: ux-spec is required input |
| App has no UI | Skipped via documented Design waiver |

### Execution steps
1. Read `ux-spec`: flows, screens, states, hierarchy, accessibility rules.
2. Apply `frontend-design` for visual direction.
3. Emit self-contained `.html` per key screen/state under `docs/sdd/{change}/wireframes/`.
4. Link the files from `solution.md` (`{{enlaces_o_imagenes_wireframes}}`).
5. Record paths + inventory in the `wireframes` artifact.
6. Notion mirror (best-effort): attach the wireframe file paths/links to the slice card; no Notion → `notion: skipped`.
7. Send to client validation; record verdict (approved/changes).

### Output contract
`status (pass|fail|not-executable), summary, artifacts (wireframes: .html paths + inventory), validation (approved|changes|pending), risks, next, memory_delta`.

## 4. Tasks — plan de aplicación (orden)

1. **Crear** `.claude/skills/rmv-wireframe/SKILL.md` (contrato §3) — project + sync global.
2. **Retirar** `.claude/skills/rmv-figma/` (git rm).
3. **`.mcp.json`** — quitar el server `figma` (bloque + su comentario).
4. **`rmv.models.yaml`** — `rmv-figma:` → `rmv-wireframe:` (mantiene `provider: claude`, `execution_mode: executor`).
5. **`rmv.memory-map.yaml`** — slice `rmv-figma` → `rmv-wireframe` (writes `{change}/wireframes`).
6. **`rmv-uxui/SKILL.md`** — referencias `rmv-figma` → `rmv-wireframe` (líneas 16, 44, 48) — project + global.
7. **`templates/client-pack/solution.template.md`** — comentario línea 3 y placeholder: "wireframes (Figma)" → "wireframes (HTML)".
8. **`.env.example`** — quitar `FIGMA_API_KEY`.
9. **Docs:** `HARNESS.md` (roster, matriz, sección UI/UX, MCP externos, roles executor), `HARNESS-FLUJO-PASO-A-PASO.md` (Paso 4 + tabla MCP), `README.md`, `CHANGELOG.md`.
10. **`docs/sdd/backlog.md`** — registrar HRN-13 + ledger.
11. **Regenerar** `docs/sdd/rmv-hard-rules.json` (`node tools/rmv-extract-musts.mjs`).
12. **Verify:** grep de cierre (0 referencias Figma vivas), secret-scan, coherencia doc.

> Tamaño estimado: doc-heavy + 1 skill nueva. Probable < 400 líneas de diff efectivo → PR único vía `rmv-vcs`. Si supera, chained PRs.

## 5. Riesgos y mitigación

| Riesgo | Mitigación |
|--------|-----------|
| R1 romper integración Approval Pack | Task 7 explícita + AC4 verificada en Verify |
| R2 HTML no self-contained | Hard rule MUST self-contained + AC3 |
| R3 referencias huérfanas a Figma | Task 12 grep de cierre + AC1 |
