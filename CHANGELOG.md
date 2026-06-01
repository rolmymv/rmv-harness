<!--
ES: Registro de cambios del IA Develop Harness (RMV). Formato Keep a Changelog, versionado SemVer.
EN: IA Develop Harness (RMV) changelog. Keep a Changelog format, SemVer.
-->

# Changelog

Todo cambio notable del harness RMV se documenta aquí. / All notable harness changes are documented here.
Formato basado en [Keep a Changelog](https://keepachangelog.com/); versionado [SemVer](https://semver.org/).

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
