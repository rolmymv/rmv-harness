<!--
ES: Explore de HRN-13 — retiro de Figma y reemplazo por wireframes HTML self-contained.
EN: HRN-13 Explore — retire Figma, replace with self-contained HTML wireframes.
-->

# HRN-13 — Retirar Figma → wireframes HTML · Explore

- **Fecha / Date:** 2026-07-17
- **Fase / Phase:** Explore (SDD)
- **Conducido por / Led by:** rmv-orchestrator

## Problema / Problem

El harness materializa wireframes vía el MCP externo `figma` (rol `rmv-figma`, executor con `figma-developer-mcp`). Esto ata la validación de cliente a una cuenta Figma + `FIGMA_API_KEY`. Se quiere **retirar Figma por completo** (MCP, skill, invocaciones) y entregar los wireframes como **HTML self-contained**, que el desarrollador abre en un browser o carga manualmente en "Claude design".

## Objetivo rector / Governing objective

Preservar el VALOR del paso (validación temprana de UI con el cliente, como gate bloqueante) cambiando solo el MEDIO (Figma → HTML). No degradar el gate ni la integración con el Approval Pack.

## Decisiones de alcance (cerradas con el humano)

1. **Gate bloqueante se mantiene** — el cliente aprueba el wireframe (ahora HTML) antes de Design → Tasks. Solo cambia el soporte.
2. **Skill propia nueva** `rmv-wireframe` — reemplaza `rmv-figma`. Lee el `ux-spec` (QUÉ: pantallas/estados/flujos, producido por `rmv-uxui`) y aplica la disciplina visual de `frontend-design` (CÓMO se ve). Emite HTML.
3. **Entregable** = `.html` self-contained en `docs/sdd/{change}/wireframes/`, **enlazado desde `solution.md`** con ruta relativa. El cliente lo abre en browser junto al Approval Pack.
4. **execution_mode = executor** — escribe el archivo `.html` vía FS/tools; pierde solo la dependencia del MCP figma-console.
5. **"Claude design" = trabajo manual del dev**, FUERA del harness. El harness solo produce el `.html`.

## Superficie del cambio (evidencia — grep `figma`, 29 archivos)

| Capa | Archivo(s) | Acción |
|------|-----------|--------|
| MCP | `.mcp.json` | Quitar el server `figma` |
| Skill | `.claude/skills/rmv-figma/` | Retirar; crear `.claude/skills/rmv-wireframe/` |
| Config modelo | `rmv.config/rmv.models.yaml` | `rmv-figma` → `rmv-wireframe` (sigue `provider: claude`, `execution_mode: executor`) |
| Config memoria | `rmv.config/rmv.memory-map.yaml` | slice `rmv-figma` → `rmv-wireframe` (writes `{change}/wireframes`) |
| Registry | `docs/sdd/rmv-hard-rules.json` | Regenerar con `tools/rmv-extract-musts.mjs` |
| Doc flujo | `docs/HARNESS-FLUJO-PASO-A-PASO.md` | Paso 4 (Design) + tabla MCP + quitar Figma |
| Doc harness | `docs/HARNESS.md` | Roster, matriz fase→agente, sección UI/UX, MCP externos, roles executor |
| Skill upstream | `.claude/skills/rmv-uxui/SKILL.md` | Referencias a `rmv-figma` → `rmv-wireframe` |
| Env | `.env.example` | Quitar `FIGMA_API_KEY` |
| Docs de venta | `README.md`, `CHANGELOG.md` | Referencias a Figma |
| Backlog | `docs/sdd/backlog.md` | Registrar HRN-13 |

> Nota: los `.md` históricos de HRN-04/05 y `hrn-00` mencionan Figma como registro histórico — NO se tocan (son trazabilidad congelada).

## Hallazgos que condicionan el diseño / Findings

1. **`rmv-figma` es executor por el MCP, no por el FS.** Al emitir HTML self-contained, ya no necesita `figma-developer-mcp`; sigue executor solo por escribir el archivo. Rol más simple.
2. **El wireframe está atado al gate de Solución** (HRN-07/08/12): `solution.md` absorbe la validación de wireframe. El cambio DEBE preservar esa integración — `solution.md` pasará a enlazar el `.html`.
3. **`rmv-uxui` declara a `rmv-figma` como su consumidor** (`ux-spec` → wireframes). Renombrar exige actualizar esas referencias, pero el contrato del `ux-spec` NO cambia.
4. **`frontend-design` es una skill ya instalada** (disciplina visual, no artefacto). `rmv-wireframe` la usará como el CÓMO-se-ve; el `ux-spec` sigue siendo el QUÉ.

## Riesgos / Risks

- **R1** — Romper la integración `solution.md` ↔ wireframe del Approval Pack (HRN-07/08/12). Mitigación: enlace por ruta relativa, validado en Verify.
- **R2** — HTML no self-contained (assets externos) que no cargue offline en browser. Mitigación: regla dura de self-contained (inline CSS/JS, sin CDNs) en la skill.
- **R3** — Referencias huérfanas a Figma tras el retiro. Mitigación: grep de cierre en Verify (0 referencias vivas fuera de históricos).

## Próximo / Next

Propose: enfoque de retiro + diseño de `rmv-wireframe` (contrato, hard rules, self-contained, integración Approval Pack).
