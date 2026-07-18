<!--
ES: Diseño consolidado de HRN-14 (Propose+Spec+Design+Tasks) — retiro de Notion y gate de una firma.
EN: HRN-14 consolidated design (Propose+Spec+Design+Tasks) — Notion retirement and single-signature gate.
-->

# HRN-14 — Retirar Notion → gate de una firma · Diseño consolidado

- **Fecha / Date:** 2026-07-17 · **Fases:** Propose + Spec + Design + Tasks (corrido)
- **Precede a:** Apply (checkpoint humano ANTES de tocar código)
- **Gate rmv-security:** OBLIGATORIO sobre `state.mjs` (invariante fail-closed)

---

## 1. Propose — enfoque

**Enfoque:** retiro total de Notion + colapso del gate de doble aprobación a **una sola firma** (Tech Lead/Dev vía GitHub PR). La aprobación del cliente se ELIMINA del harness (no se reemplaza) — es un acto de negocio que el PM gestiona afuera con los documentos del Approval Pack como insumo.

**Descartado:** mantener Notion como opción (contradice el retiro) · reemplazar la firma del cliente por otra superficie interna (el humano decidió eliminarla, no migrarla).

## 2. Spec — criterios de aceptación (verificables)

- **AC1** — El gate `evaluateGate` abre (OPEN) SOLO con la firma del Tech Lead `approved` sobre la versión vigente, sin error. Todo lo demás → BLOCKED. **Invariante fail-closed preservada** (RE-5): default BLOCKED, comparación estricta, sin truthy.
- **AC2** — No queda superficie ni lógica de firma de cliente en `rmv.approvals/` (ni `readClientSignature`, ni `validateSignerIdentity`, ni fila "Cliente" en `approvals.md`).
- **AC3** — Notion retirado por completo: `.mcp.json` sin server `notion`; `notion-doc.mjs` + render huérfano eliminados; `rmv-notion-mirror.md` eliminado; `NOTION_TOKEN` fuera de env/install.
- **AC4** — Todos los tests fail-closed del gate se conservan (adaptados a una firma); baseline 33 → N sin regresión de cobertura de seguridad. Suite verde.
- **AC5** — `sanitize` se conserva (útil para tokens GitHub) pero sin depender de `NOTION_TOKEN`; patrones Notion pueden quedar (defensa) o retirarse — decisión de `rmv-security`.
- **AC6** — Approval Pack sigue generándose como insumo del PM; su bloque de aprobación refleja UNA firma.
- **AC7** — Ninguna referencia viva a Notion en config/skills/código/docs operativos (históricos conservados).
- **AC8** — HRN-12 marcado `[SUPERSEDED]` por HRN-14 en el backlog.

## 3. Design — gate de una firma (código de seguridad)

### `state.mjs` — nuevo contrato
```
evaluateGate({ techLead, docVersion }):
  if docVersion == null            -> BLOCKED   # sin versión no se valida
  if isApproved(techLead, docVersion) -> OPEN
  else                             -> BLOCKED   # default + catch-all
```
- `isApproved` **sin cambios** (existe + state==="approved" + version===docVersion + error==null). Comparación estricta preservada.
- `hasChangesRequested({ techLead })` — solo Tech Lead.
- **Invariante fail-closed intacta:** el default sigue siendo BLOCKED; se elimina una condición (`&& isApproved(client)`), no se relaja ninguna.

### `index.mjs` — `syncApprovals` simplificado
- Elimina el paso 1 (publicar página Notion) y la lectura de firma de cliente (paso 2b).
- Queda: leer firma Tech Lead (GitHub) → evaluar gate → escribir `approvals.md`.
- `ctx.ports` pierde `notion` y `renderer`; conserva `ghRunner`, `fsWriter`.

### `security.mjs` — poda
- `validateSignerIdentity` → **eliminar** (era identidad del cliente Notion).
- `sanitize` → **conservar**; quitar la dependencia de `process.env.NOTION_TOKEN`; mantener patrones GitHub (`ghp_/gho_/github_pat_`). Patrones Notion: retirar (ya no hay token Notion que redactar).

### `approvals-file.mjs` — una fila
- `renderApprovalsMarkdown` pierde el parámetro `client` y la fila `row("Cliente", client)`.
- Determinismo/idempotencia (F9) preservado.

### `surfaces/` y `render/`
- Eliminar `surfaces/notion-doc.mjs`, `render/md-to-blocks.mjs`, `render/mermaid.mjs` (solo Notion los usa — verificado).
- Conservar `surfaces/github-pr.mjs`.

## 4. Tasks — plan de aplicación (orden)

1. **`state.mjs`** — colapsar gate a una firma (preservar fail-closed).
2. **`approvals-file.mjs`** — quitar fila/param cliente.
3. **`security.mjs`** — eliminar `validateSignerIdentity`; podar `sanitize` (sin NOTION_TOKEN).
4. **`index.mjs`** — `syncApprovals` sin Notion; ajustar `ctx.ports`.
5. **Eliminar** `surfaces/notion-doc.mjs`, `render/md-to-blocks.mjs`, `render/mermaid.mjs`.
6. **Tests** — reescribir `state.test.mjs` (una firma, todos los fail-closed), podar `surfaces.test.mjs`/`idempotency.test.mjs`/`security.test.mjs` de lo Notion. Suite verde.
7. **`.mcp.json`** — quitar server `notion` + menciones en comentarios.
8. **`rmv-notion-mirror.md`** — eliminar + su enlace en `rmv-orchestrator/SKILL.md`.
9. **Skills** — quitar menciones Notion: `rmv-orchestrator`, `rmv-backlog`, `rmv-requirements`, `rmv-vcs`.
10. **`rmv.memory-map.yaml`** — quitar `notion-refs` de reads/writes.
11. **`approvals.template.md`** — una firma (Tech Lead).
12. **Env** — `NOTION_TOKEN` fuera de `.env.example` (usuario), `install.sh`, `install.ps1`.
13. **Docs** — `HARNESS.md`, `HARNESS-FLUJO-PASO-A-PASO.md`, `README.md`, `CHANGELOG.md`.
14. **Backlog** — registrar HRN-14, marcar HRN-12 `[SUPERSEDED]`, ledger.
15. **Regenerar** `rmv-hard-rules.json`.
16. **Verify** — gate `rmv-security` sobre `state.mjs`; suite `rmv.approvals` verde; grep de cierre; secret-scan.

> Tamaño estimado: código + tests + docs. Probable > 400 líneas → evaluar chained PRs (código de seguridad separable de docs). Decisión final en Apply según diff real.

## 5. Riesgos y mitigación

| Riesgo | Mitigación |
|--------|-----------|
| R1 (alto) romper fail-closed | Conservar TODOS los tests fail-closed adaptados + gate `rmv-security` sobre `state.mjs` (AC1/AC4) |
| R2 deps muertas en index.mjs | Revisar contrato `ctx.ports` completo, no solo imports (Task 4) |
| R3 refs huérfanas Notion | Grep de cierre en Verify (AC7) |
| R4 código muerto en security.mjs | Task 3 revisa reuso antes de podar |

## 6. Gate rmv-security (obligatorio)

`state.mjs` es la superficie de decisión del gate de aprobación. El rediseño DEBE ser revisado por `rmv-security` con foco en: (1) el default sigue BLOCKED; (2) no se introduce ninguna ruta que abra el gate sin firma válida; (3) la comparación de versión sigue estricta; (4) no hay regresión en los casos fail-closed. Sin este visto bueno, el cambio NO avanza a Release.
