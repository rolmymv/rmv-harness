# Harness RMV v0.3.0 — UI/UX, Data Design y MCP externos

<!--
ES: Documento de diseño (spec) de la actualización del harness RMV a v0.3.0.
EN: Design doc (spec) for the RMV harness update to v0.3.0.
-->

- **Fecha / Date:** 2026-06-01
- **Estado / Status:** Aprobado por el usuario / User-approved
- **Versión objetivo / Target version:** 0.2.0 → 0.3.0 (minor: nuevas capacidades)

## 1. Objetivo / Goal

Ampliar el harness con capacidades de UI/UX, diseño de datos/reportes, integración con
sistemas externos (Notion, Figma, n8n vía MCP) y un bloque de políticas de plataforma por
defecto. / Extend the harness with UI/UX, data/reporting design, external-system integration
(Notion, Figma, n8n via MCP) and a default platform-policy block.

## 2. Decisiones de fondo (gates de diseño) / Key decisions

1. **Políticas #7 = defaults con waiver documentado.** Las 4 políticas aplican por defecto a
   toda app; cada exención requiere un ADR justificado que el gate de seguridad valida. No es un
   mandato universal duro: una CLI local-first monousuario puede eximir API+MCP y auth vía ADR.
2. **MCP externos = cableado no-verificado.** No hay credenciales hoy; se deja `.mcp.json` +
   `.env.example` documentados y marcados como no-verificados. Verificación en vivo (`rmv_health`)
   queda pendiente de tokens.
3. **Validación de wireframe = gate bloqueante en apps con UI.** No se pasa de Design a Tasks sin
   aprobación del cliente/usuario. En apps sin UI se omite la fase UI/UX vía waiver documentado.

## 3. Skills nuevas / New skills (roster 15 → 18)

Se mantiene la separación de UI/UX en dos skills, replicando el patrón QA/UAT
(uno define, otro ejecuta con herramientas).

| Skill | Rol | Fase | Modelo | Ejecuta tools |
|-------|-----|------|--------|---------------|
| `rmv-uxui` | Define puntos críticos de UI/UX: flujos, arquitectura de información, estados (loading/vacío/error), accesibilidad, patrones de interacción, responsive | Design (colaborador) | Claude Sonnet | No (LLM puro) |
| `rmv-figma` | Crea wireframes + pantallas iniciales en Figma desde el `ux-spec`, para validación del cliente | Design (tras `rmv-uxui`) | Claude Sonnet (ejecutor) | Sí (Figma MCP) |
| `rmv-data` | Define los reportes de la app a partir de los datos que genera: modelo analítico, KPIs, specs de reportes, agregaciones | Design (colaborador) | Claude Sonnet | No (LLM puro) |

- `rmv-figma` debe ser Claude (invoca el MCP de Figma), igual que `rmv-vcs`/`rmv-uat`.
- `rmv-uxui` y `rmv-data` son LLM puros → reconfigurables a Ollama/DeepSeek.

### Rebanadas de memoria / Memory slices

| Skill | reads | writes |
|-------|-------|--------|
| `rmv-uxui` | charter, `{change}/spec` | `{change}/ux-spec`, `role/uxui` |
| `rmv-figma` | charter, `{change}/spec`, `{change}/ux-spec` | `{change}/wireframes` |
| `rmv-data` | charter, `{change}/spec`, `{change}/design` | `{change}/data-design`, `role/data` |

## 4. Cambios al ciclo SDD / SDD lifecycle changes

La fase **Design** incorpora los tres roles nuevos y dos validaciones de gate:

| Fase | Líder | Colaboradores | Gate DevSecOps |
|------|-------|---------------|----------------|
| Design | rmv-architect + rmv-cloud-architect | rmv-security, rmv-devops, **rmv-uxui, rmv-figma, rmv-data** | threat model + pipeline + confirmación de stack + **validación de wireframe por cliente (apps con UI)** + **cumplimiento de políticas #7 (o waiver ADR)** |

- **Gate bloqueante nuevo:** en apps con UI, la aprobación del wireframe por el cliente bloquea
  el paso a Tasks. En apps sin UI → waiver documentado; se omiten `rmv-uxui`/`rmv-figma`.

## 5. Políticas de plataforma por defecto / Default platform policies (#7)

Sección nueva en `docs/HARNESS.md`. Aplican por defecto; cada exención = ADR validado por el
gate de seguridad (se apoya en el registro de hallazgos/ADR existente).

| # | Política | Default | Waiver típico |
|---|----------|---------|---------------|
| a | API + MCP para interoperar con otros sistemas | Activa | CLI/librería/batch local-first monousuario |
| b | DB encriptada en reposo | Activa | Sin persistencia sensible (justificar) |
| c | Comunicación API/MCP encriptada (TLS) | Activa cuando hay API | N/A si no hay API |
| d | Usuarios/contraseñas/roles/perfiles | Activa | App monousuario sin acceso remoto |

Validación en dos gates: **Design** (el diseño cumple o tiene waiver) y **Verify** (la
implementación cumple).

## 6. MCP externos / External MCP wiring (no-verificados)

En `.mcp.json` + `.env.example` (sin secretos; solo nombres de variables de entorno).

| MCP | Paquete sugerido | Env | Lo usa |
|-----|------------------|-----|--------|
| Notion | `@notionhq/notion-mcp-server` | `NOTION_TOKEN` | rmv-backlog (Kanban/tracking), rmv-documentation (docs) |
| Figma | `figma-developer-mcp` (community) | `FIGMA_API_KEY` | rmv-figma |
| n8n | `n8n-mcp` (community) | `N8N_API_URL`, `N8N_API_KEY` | rmv-devops (automatizaciones) |

**Principio protegido:** Notion es una proyección para humanos (Kanban/docs), NO reemplaza el
almacén híbrido. El `.md` versionable en git sigue siendo la fuente canónica; Notion espeja.

## 7. Archivos a tocar / Files to change

- `.claude/skills/{rmv-uxui,rmv-figma,rmv-data}/SKILL.md` (+ sync a `~/.claude/skills/`)
- `rmv.config/rmv.models.yaml` — 3 bindings nuevos
- `rmv.config/rmv.memory-map.yaml` — 3 rebanadas nuevas
- `docs/HARNESS.md` — roster, matriz Design, sección políticas, sección MCP externos
- `.mcp.json` + `.env.example` — 3 servidores MCP
- `CHANGELOG.md` + `VERSION` (0.2.0 → 0.3.0)
- Sync repo ↔ global `~/.claude/rmv/` y `~/.claude/skills/`
- Commit vía `rmv-vcs` (conventional commits, sin atribución AI)

## 8. Fuera de alcance / Out of scope

- Verificación en vivo de los MCP (requiere credenciales).
- Cambios al `rmv.router` (los MCP externos son servidores propios registrados en `.mcp.json`).
- Implementación de reportes/UI en apps concretas (esto define capacidades del harness, no apps).
