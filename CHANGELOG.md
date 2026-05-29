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
- Primeros artefactos SDD del proyecto de prueba **AntsExpenses** (`AntsExpense/docs/sdd/charter.md`,
  `AntsExpense/docs/sdd/backlog.md`).

## [0.1.0] - 2026-05-29

### Added / Agregado
- Scaffold inicial del harness RMV: router multi-proveedor (MCP `rmv-model-router`),
  14 skills `rmv-*`, configuración de modelos (`rmv.config/rmv.models.yaml`) y memoria por
  rebanadas (`rmv.config/rmv.memory-map.yaml`), y documentación de proceso
  (`docs/HARNESS.md`, `CLAUDE.md`).
