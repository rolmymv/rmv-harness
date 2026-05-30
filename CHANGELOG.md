<!--
ES: Registro de cambios del IA Develop Harness (RMV). Formato Keep a Changelog, versionado SemVer.
EN: IA Develop Harness (RMV) changelog. Keep a Changelog format, SemVer.
-->

# Changelog

Todo cambio notable del harness RMV se documenta aquí. / All notable harness changes are documented here.
Formato basado en [Keep a Changelog](https://keepachangelog.com/); versionado [SemVer](https://semver.org/).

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
