<!--
ES: Explore de HRN-14 — retiro de Notion y colapso del gate de aprobación a una sola firma (Tech Lead/Dev).
EN: HRN-14 Explore — retire Notion and collapse the approval gate to a single signature (Tech Lead/Dev).
-->

# HRN-14 — Retirar Notion → gate de una firma · Explore

- **Fecha / Date:** 2026-07-17
- **Fase / Phase:** Explore (SDD)
- **Conducido por / Led by:** rmv-orchestrator

## Problema / Problem

Notion es hoy la superficie donde el CLIENTE firma el gate de doble aprobación (HRN-07/12), leído por el harness vía `rmv.approvals/surfaces/notion-doc.mjs`. Se quiere retirar Notion por completo (MCP, skill mirror, módulo de superficie, env).

## Insight rector (cambia el alcance) / Governing insight

**El harness NUNCA está expuesto al cliente.** Por tanto, capturar la firma del cliente como gate técnico interno (dropdown Notion + `readClientSignature` + validación de identidad) fue un modelado incorrecto desde HRN-07. La aprobación del cliente es un acto de NEGOCIO que ocurre FUERA del harness (el PM la gestiona: Word por email, aprobación por correo).

**Decisión del humano:** eliminar la aprobación del cliente del harness POR COMPLETO (no como firma, no como confirmación del Dev). El gate de aprobación se colapsa a **UNA sola firma: el Dev/Tech Lead en el PR de GitHub**. Los documentos del Approval Pack quedan como **insumo** que el PM usa en su proceso externo, sin bucle de retorno al harness.

## Decisiones de alcance (cerradas con el humano)

1. **Gate = una firma.** `evaluateGate` abre solo con la firma del Tech Lead (GitHub PR) `approved` sobre la versión vigente. Se preserva la invariante **fail-closed** (RE-5): default BLOCKED.
2. **Sin aprobación de cliente** en el harness — se elimina, no se reemplaza por otra superficie.
3. **Retiro total de Notion:** MCP `notion` (`.mcp.json`), reference `rmv-notion-mirror.md`, superficie `notion-doc.mjs` + su render (solo la usa Notion), env `NOTION_TOKEN`, menciones en skills/docs.
4. **Approval Pack sobrevive** como insumo del PM (los `.md` de scope/solution/delivery se siguen generando); solo cambia que su bloque de aprobación refleja una firma, no dos.

## Superficie del cambio (evidencia — grep `notion`, 41 archivos)

| Capa | Archivo(s) | Acción |
|------|-----------|--------|
| MCP | `.mcp.json` | Quitar el server `notion` |
| Código: superficie | `rmv.approvals/surfaces/notion-doc.mjs` | Eliminar |
| Código: render (solo Notion) | `rmv.approvals/render/md-to-blocks.mjs`, `render/mermaid.mjs` | Eliminar (verificado: sin reuso fuera de Notion) |
| Código: gate | `rmv.approvals/state.mjs` | `evaluateGate`/`hasChangesRequested` → una firma; preservar fail-closed |
| Código: orquestación | `rmv.approvals/index.mjs` | Quitar `publishDocPage`/`readClientSignature`; `syncApprovals` solo Tech Lead |
| Código: seguridad | `rmv.approvals/security.mjs` | Revisar: `validateSignerIdentity` del cliente puede quedar sin uso |
| Código: archivo | `rmv.approvals/approvals-file.mjs` | `approvals.md` refleja una firma |
| Tests | `rmv.approvals/test/{state,surfaces,idempotency,security}.test.mjs` | Reescribir para una firma; eliminar tests de superficie Notion |
| Skill mirror | `.claude/skills/rmv-orchestrator/references/rmv-notion-mirror.md` | Eliminar + su enlace en `SKILL.md` |
| Skills | `rmv-orchestrator`, `rmv-backlog`, `rmv-requirements`, `rmv-vcs` | Quitar menciones a Notion mirror/Kanban |
| Config memoria | `rmv.config/rmv.memory-map.yaml` | Quitar `notion-refs` de reads/writes |
| Registry | `docs/sdd/rmv-hard-rules.json` | Regenerar |
| Templates | `templates/client-pack/approvals.template.md` | Una firma (Tech Lead) |
| Env | `.env.example`, `install.sh`, `install.ps1` | Quitar `NOTION_TOKEN` |
| Docs | `HARNESS.md`, `HARNESS-FLUJO-PASO-A-PASO.md`, `README.md`, `CHANGELOG.md`, `backlog.md` | Retiro + gate de una firma |

> Nota: los `.md` históricos (hrn-01/03/07/08/12, RELEASE-v0.3.1, hrn-00) conservan menciones a Notion como trazabilidad congelada — NO se tocan.

## Hallazgos que condicionan el diseño / Findings

1. **`state.mjs` es código de SEGURIDAD** con invariante fail-closed (RE-5). El colapso a una firma DEBE preservar: default BLOCKED, comparación estricta de versión, sin "truthy". Es el punto más delicado del cambio → gate `rmv-security`.
2. **El módulo es hexagonal** (puertos inyectables): la superficie Notion está aislada, se puede quitar sin tocar la superficie GitHub. Buena noticia para el retiro quirúrgico.
3. **`render/` (md-to-blocks, mermaid) solo lo usa Notion** — verificado por grep. Se elimina con ella.
4. **Baseline de tests: 33/33** en `rmv.approvals/`. Muchos son tests de gate de dos firmas → reescribir para una, conservando los casos fail-closed.
5. **HRN-12 (automatización del portal Notion) queda obsoleto** funcionalmente — su código es lo que se está retirando. El backlog debe reflejar que HRN-14 supersede la parte Notion de HRN-12.

## Riesgos / Risks

- **R1 (alto)** — Romper la invariante fail-closed del gate al reescribir `state.mjs`. Mitigación: mantener TODOS los tests fail-closed (adaptados a una firma) + gate `rmv-security` obligatorio.
- **R2** — Dejar `syncApprovals`/`index.mjs` con dependencias muertas (notion port). Mitigación: revisar el contrato completo, no solo borrar imports.
- **R3** — Referencias huérfanas a Notion tras el retiro. Mitigación: grep de cierre en Verify.
- **R4** — `security.mjs` con código muerto (`validateSignerIdentity` era para el cliente). Mitigación: revisar reuso antes de borrar.

## Próximo / Next

Propose + Design: rediseño del gate a una firma (contrato de `state.mjs`/`index.mjs`), plan de retiro de Notion, reescritura de tests. Gate `rmv-security` sobre `state.mjs`.
