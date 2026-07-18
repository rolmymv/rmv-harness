<!--
ES: Registro de cambios del IA Develop Harness (RMV). Formato Keep a Changelog, versionado SemVer.
EN: IA Develop Harness (RMV) changelog. Keep a Changelog format, SemVer.
-->

# Changelog

Todo cambio notable del harness RMV se documenta aquí. / All notable harness changes are documented here.
Formato basado en [Keep a Changelog](https://keepachangelog.com/); versionado [SemVer](https://semver.org/).

## [Unreleased]

### Changed / Cambiado
- **Wireframes sin Figma (HRN-13):** se retira Figma por completo (MCP `figma` de `.mcp.json`,
  skill `rmv-figma`, env `FIGMA_API_KEY`). Nueva skill `rmv-wireframe` (executor) que lee el
  `ux-spec`, aplica la disciplina visual de `frontend-design` y produce wireframes como **HTML
  self-contained** en `docs/sdd/{change}/wireframes/`, enlazados desde `solution.md`. El dev los
  abre en un navegador. El gate de validación de cliente sigue siendo **bloqueante**; solo cambia
  el medio (Figma → HTML). / Figma fully retired; new `rmv-wireframe` skill emits self-contained
  HTML wireframes, client-validation gate stays blocking, only the medium changes.
- **Gate de aprobación de una firma, sin Notion (HRN-14):** se retira Notion por completo (MCP
  `notion`, superficie `rmv.approvals/surfaces/notion-doc.mjs` + render, reference
  `rmv-notion-mirror.md`, env `NOTION_TOKEN`). El gate de doble aprobación se colapsa a **una
  firma: el Tech Lead vía review del PR de GitHub**, preservando la invariante fail-closed. La
  aprobación del CLIENTE se elimina del harness: es un acto de negocio que el PM gestiona FUERA,
  con los documentos del Client Approval Pack como insumo (el harness nunca está expuesto al
  cliente). / Notion fully retired; dual-approval gate collapsed to a single Tech Lead signature
  (fail-closed preserved); client approval removed from the harness (handled by the PM outside).

### Removed / Eliminado
- MCP externo `figma` y variable `FIGMA_API_KEY`. La skill `rmv-figma` deja de existir.
- MCP externo `notion` y variable `NOTION_TOKEN`. Superficie Notion del módulo de aprobaciones,
  su render y el reference `rmv-notion-mirror.md`. La firma del cliente sale del gate.

## [0.3.1] - 2026-06-17

### Added / Agregado
- **Onboarding scripts (HRN-01):** `install.sh` (Bash, Linux/macOS) and `install.ps1` (PS7, Windows)
  automate harness installation end-to-end: prerequisites check, version detection,
  archive download + SHA256 verification before extraction (RS-01/RS-02), file copy,
  conservative `jq` merge of `settings.json`, idempotent `CLAUDE.md` append, and
  post-install checklist. CI packaging via `scripts/package-release.sh` produces
  `tar.gz` + `zip` + `SHA256SUMS`.
- **Skill Discovery SessionStart hook (HRN-02):** `.claude/hooks/skill-discovery.js`
  reads only YAML frontmatter (first 2 KB) of each `rmv-*` `SKILL.md` and prints the
  skill list to stdout at session start. Always exits 0, never reads `.env`,
  uses `os.homedir()` for Windows compatibility. `install-hrn-02.ps1` installs the
  hook and patches `~/.claude/settings.json` idempotently.
- **Public README (HRN-03):** `README.md` (135 lines, 9 sections) — ASCII 3-layer
  architecture diagram, 18-row roles table, 8-phase SDD lifecycle table, model
  providers, external integrations, prerequisites, Quick Start.

### Known issues / Limitaciones conocidas
- M-01 (medium): `install.ps1` missing JSON roundtrip validation after writing
  `settings.json` — accepted as post-ship improvement.
- L-01 (low): README Quick Start has placeholder install URL — intentional, pending
  first published release.
- L-02 (low): `.mcp.json` may contain author-specific values — verify before release
  or ship `.mcp.json.example`.

---

## [0.3.0] - 2026-06-01

### Added / Agregado
- **Capacidad UI/UX** como dos skills nuevas (patrón define/ejecuta, igual que QA/UAT):
  `rmv-uxui` (LLM puro) define los puntos críticos de UI/UX —flujos, arquitectura de información,
  estados de pantalla, accesibilidad— en el artefacto `ux-spec`; `rmv-figma` (ejecutada por Claude
  vía MCP de Figma) materializa wireframes/pantallas iniciales para validación del cliente
  (`.claude/skills/{rmv-uxui,rmv-figma}/SKILL.md`).
- **Gate bloqueante de validación de wireframe**: en apps con UI, la aprobación del wireframe por el
  cliente/usuario bloquea el paso de Design a Tasks; en apps sin UI la fase UI/UX se omite vía waiver
  documentado (`docs/HARNESS.md`, matriz Design).
- **Capacidad de diseño de datos/reportes**: nueva skill `rmv-data` (LLM puro) define los reportes,
  KPIs y modelo analítico de la app a partir de los datos que genera (artefacto `data-design`).
- **Políticas de plataforma por defecto** (sección nueva en `docs/HARNESS.md`): toda app aplica por
  defecto API+MCP, DB encriptada, comunicación encriptada y usuarios/roles/perfiles; cada exención
  requiere un ADR justificado validado por el gate de seguridad en Design y Verify (defaults con
  waiver, no mandato universal duro).
- **Cableado de 3 MCP externos** en `.mcp.json` (`notion`, `figma`, `n8n`), con claves por nombre de
  env; quedan **no-verificados** hasta cargar credenciales y correr `rmv_health`. Notion es una
  proyección para humanos (Kanban/docs), NO reemplaza el almacén híbrido (`.md` versionable canónico).
- Bindings de modelo y rebanadas de memoria para los 3 roles nuevos (`rmv.config/*`).
- Roster: **15 → 18 skills**.

## [0.2.0] - 2026-05-29

### Added / Agregado
- Política de artefactos **hybrid** como estándar **fundamental** del harness: cada artefacto de
  fase se persiste en engram y se materializa como `.md` versionable en `{project}/docs/sdd/`
  (ver [docs/HARNESS.md](docs/HARNESS.md), sección «Almacén de artefactos»).
- Esquema de versionado **SemVer** del harness (`VERSION` + este `CHANGELOG.md`).
- Primeros artefactos SDD del proyecto de prueba **AntsExpenses** (`charter.md`, `backlog.md`,
  `ant-01-captura-gasto/explore.md`).
- Gate de **confirmación de stack en greenfield**: en proyectos sin stack existente, `rmv-architect`
  propone un stack coherente por capa (con ADRs) y lo confirma con el humano antes del design doc
  (`.claude/skills/rmv-architect/SKILL.md` + `docs/HARNESS.md`).
- **Registro de hallazgos de seguridad** como estándar: el threat model es artefacto propio con
  hallazgos abiertos (severidad/estado/criterio de cierre/fase límite); los gates de Apply/Verify lo
  leen y un hallazgo abierto **crítico o alto** bloquea el avance. Umbral de bloqueo elevado de
  «solo crítico» a «crítico o alto» (`.claude/skills/rmv-security/SKILL.md` + `docs/HARNESS.md`).

- **Prueba de usuario en vivo (UAT / smoke)** como capacidad y gate del harness: nueva skill
  `rmv-uat` (ejecutada por Claude) que levanta el producto ensamblado en un entorno efímero, corre
  un flujo happy-path estándar y verifica comportamiento observable; una smoke que falla bloquea
  Release, y si el runtime no está disponible reporta `not-executable` sin fingir
  (`.claude/skills/rmv-uat/SKILL.md` + `docs/HARNESS.md` + `rmv.config/*`). Roster: 14 → 15 skills.

### Fixed / Corregido
- El adaptador Ollama del router usa **timeout explícito y configurable** (`AbortSignal.timeout`,
  default 10 min, override `binding.params.timeout_ms`): evita `fetch failed` en generaciones
  largas de modelos locales (`rmv.router/adapters/ollama.mjs` + tests).

## [0.1.0] - 2026-05-29

### Added / Agregado
- Scaffold inicial del harness RMV: router multi-proveedor (MCP `rmv-model-router`),
  14 skills `rmv-*`, configuración de modelos (`rmv.config/rmv.models.yaml`) y memoria por
  rebanadas (`rmv.config/rmv.memory-map.yaml`), y documentación de proceso
  (`docs/HARNESS.md`, `CLAUDE.md`).
