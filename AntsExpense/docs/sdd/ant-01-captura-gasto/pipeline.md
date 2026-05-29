<!--
ES: Diseño del pipeline CI/CD para ANT-01 (app Flutter local-first). Artefacto de rmv-devops, fase Design.
EN: CI/CD pipeline design for ANT-01 (Flutter local-first app). rmv-devops artifact, Design phase.
Topic-key engram: rmv/antsexpenses/ant-01-captura-gasto/pipeline
-->

# Pipeline CI/CD — ANT-01 (Flutter/Dart local-first)

7 etapas secuenciales, 5 gates DevSecOps shift-left. Todo bloqueante salvo reportes informativos.
Firma y publicación se difieren a Release.

## Prerequisitos
- Versión de Flutter **fija** (`.flutter-version` / constraint en `pubspec.yaml`), no flotante.
- Runner: GitHub Actions `ubuntu-latest`; runner macOS solo para IPA en `main`.
- Herramientas: `gitleaks`/`truffleHog` (secret-scan), `dart analyze` + `dart_code_metrics` (SAST/lint), `dart pub audit` + OSV API (SCA), `flutter test --coverage` + `lcov` (cobertura).
- Registro de hallazgos versionado: `docs/security/findings-register.md` (tabla con severidad/estado/fase límite).

## Etapas y gates

| # | Etapa | Gate | Bloqueante |
|---|-------|------|------------|
| pre-commit | secret-scan (diff) + `dart format` | secret-scan | **Sí** (rechaza commit) |
| E1 | Lint y análisis estático (`dart analyze --fatal-infos`, métricas) | SAST básico | **Sí** |
| E2 | Secret-scan CI completo (`gitleaks detect`) | secret-scan | **Sí** |
| E3 | Tests + cobertura (`flutter test --coverage`) | **cobertura dominio ≥80%** | **Sí**; reporte global informativo |
| E4 | SCA de dependencias (`dart pub audit` / OSV) | vuln crítica/alta | **Sí** si crítico/alto; licencias informativo |
| E5 | SAST profundo + permisos de manifests | SAST | **Sí** si crítico/alto |
| E6 | **Gate del registro de hallazgos** | sin crítico/alto ABIERTO | **Sí** |
| E7 | Build (`apk`/`appbundle`/`ipa --no-codesign`) | build reproducible | **Sí** |

DAST no aplica (local-first sin backend); se añadiría tras introducir un endpoint.

### Gate de cobertura (E3)
Filtra `coverage/lcov.info` a `lib/**/domain/**`, calcula % con `lcov --summary`, **falla si < 80%**.

### Gate del registro de hallazgos (E6)
Parsea `findings-register.md`, filtra `status=OPEN AND severity in (CRITICAL,HIGH)` → **bloquea**.
Desbloqueo solo con entrada `ACCEPTED` firmada (nombre + fecha + justificación).

## Diferido a Release
Firma Android (keystore) e iOS (provisioning) vía Fastlane; publicación Play/App Store; tag + changelog
desde conventional commits (ejecutado por `rmv-vcs` tras sign-off de `rmv-release`).

## Riesgos
- `dart pub audit` puede no existir en la versión fijada → fallback a OSV REST API con `pubspec.lock`.
- Runner macOS costoso → IPA solo en push a `main`; PRs validan APK.
- `findings-register.md` necesita esquema estricto para el parseo del gate E6.
