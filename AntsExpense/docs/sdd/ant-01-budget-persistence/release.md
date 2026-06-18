# Release Sign-off & Runbook — `ant-01-budget-persistence`

> ES: Cierre del ciclo SDD del primer slice del MVP **AntsExpenses**. Fase **Release/Archive**.
> EN: SDD cycle closure for the first **AntsExpenses** MVP slice. **Release/Archive** phase.
>
> - **topic-key:** `rmv/antsexpenses/ant-01-budget-persistence/release`
> - **version:** `0.1.0`
> - **fecha / date:** 2026-06-02
> - **alcance / scope:** core TypeScript (Node), UI React Native **diferida** / deferred

---

## 1. ES: Resumen del entregable / EN: Deliverable summary

ES: Núcleo del **presupuesto mensual** (monto + moneda) con **persistencia local en SQLite**,
arquitectura hexagonal, dinero exacto en menor-unidad, validación de dominio y **rehidratación
defensiva** (la lectura nunca lanza por dato malo: degrada a `no-budget`). Local-only: sin red, sin
cuenta, sin telemetría.

EN: Core of the **monthly budget** (amount + currency) with **local SQLite persistence**, hexagonal
architecture, exact minor-unit money, domain validation and **defensive rehydration** (reads never
throw on bad data: they degrade to `no-budget`). Local-only: no network, no account, no telemetry.

---

## 2. ES: Resumen de verificación / EN: Verification summary

| ES: Control / EN: Gate            | ES: Resultado / EN: Result                                              |
| --------------------------------- | ----------------------------------------------------------------------- |
| Tests (Vitest)                    | **78 / 78 verdes / green** (`npm test`)                                  |
| ES: Cobertura dominio / domain cov| **96.47 %**                                                             |
| ES: Cobertura aplicación / app cov| **91.66 %**                                                             |
| Smoke CLI (UAT)                   | **OK** — set → reopen → get → edit → reopen → get → clear → reopen → get |
| Code review                       | **approve-with-nits** (ES: nits no bloqueantes / non-blocking nits)      |
| ES: Seguridad / Security sign-off | **0** ES: hallazgos alto/crítico / high/critical findings               |
| Typecheck / Lint                  | ES: limpio / clean (`npm run typecheck`, `npm run lint`)                 |

ES: La suite vive en `core/test/` espejando `domain/`, `application/` e `infrastructure/` (13 archivos
de prueba). El smoke (`core/src/budget/cli/smoke.ts`) reabre el archivo SQLite entre pasos para probar
persistencia REAL, no solo estado en memoria.

EN: The suite lives under `core/test/` mirroring `domain/`, `application/` and `infrastructure/` (13
test files). The smoke (`core/src/budget/cli/smoke.ts`) reopens the SQLite file between steps to prove
REAL persistence, not just in-memory state.

---

## 3. ES: Cadena de suministro / EN: Supply chain

- ES: **Runtime de producción: `npm audit --omit=dev` = 0 vulnerabilidades.** El core no arrastra
  dependencias de producción de terceros: la persistencia usa el built-in `node:sqlite` y, en la app,
  `expo-sqlite` tras el mismo puerto. La superficie de SCA en producción es mínima.
  EN: **Production runtime: `npm audit --omit=dev` = 0 vulnerabilities.** The core ships no third-party
  production dependencies: persistence uses built-in `node:sqlite` and, in the app, `expo-sqlite`
  behind the same port. Production SCA surface is minimal.
- ES: **DevDependencies del toolchain** (Vitest, ESLint, TypeScript, tsx, prettier, coverage-v8)
  presentan hallazgos **no bloqueantes**: viven solo en el entorno de desarrollo/CI, no se empaquetan
  ni se ejecutan en el dispositivo del usuario. Se aceptan para este slice y se revisarán en el ciclo
  de mantenimiento de dependencias.
  EN: **Toolchain devDependencies** show **non-blocking** findings: they live only in dev/CI, are not
  bundled and never run on the user's device. Accepted for this slice, to be revisited in the
  dependency-maintenance cycle.
- ES: Consultas SQL **siempre parametrizadas**; sin interpolación de SQL en ningún punto.
  EN: SQL queries **always parameterized**; no SQL interpolation anywhere.

---

## 4. ES: Hallazgos residuales aceptados / EN: Accepted residual findings

| ID  | ES: Descripción / EN: Description                                                                                                                                       | ES: Estado / EN: Status                          |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| R1  | ES: Hallazgo de menor severidad documentado en seguridad; sin impacto en confidencialidad/integridad del dato local. EN: Low-severity finding; no impact on local data CIA. | ES: Aceptado / Accepted                          |
| R6  | ES: Hallazgo de menor severidad del toolchain dev; fuera del runtime de producción. EN: Low-severity dev-toolchain finding; outside production runtime.                  | ES: Aceptado / Accepted                          |
| PRIV| ES: **Privacidad del archivo a nivel SO** (permisos/cifrado en reposo del `.db`) — se trata en el **slice de UI**, donde existe el contexto de almacenamiento del dispositivo. EN: **OS-level file privacy** (permissions/at-rest encryption of the `.db`) — handled in the **UI slice**, where the device storage context exists. | ES: Diferido al slice de UI / Deferred to UI slice |

ES: Ningún residual es alto/crítico; ninguno bloquea el release de ESTE slice (core). La privacidad de
archivo a nivel SO es una decisión de la capa de app, no del core.

EN: No residual is high/critical; none blocks THIS slice's release (core). OS-level file privacy is an
app-layer decision, not a core concern.

---

## 5. Runbook

### ES: Correr y verificar / EN: Run & verify

```bash
# ES: desde core/ | EN: from core/
npm install
npm test                 # 78/78
npm run test:coverage    # domain 96.47% / application 91.66%
npm run smoke            # UAT lifecycle sobre SQLite real / on real SQLite
npm run typecheck && npm run lint
```

### ES: Requisitos / EN: Requirements

- ES: **Node ≥ 22.5.0** (`engines`). El adaptador usa `node:sqlite`, **experimental** en esta línea de
  Node — el smoke se lanza con `--experimental-sqlite` (puede emitir un *warning*, es esperado).
  EN: **Node ≥ 22.5.0** (`engines`). The adapter uses `node:sqlite`, **experimental** on this Node line
  — the smoke runs with `--experimental-sqlite` (may print a warning; expected).

### ES: Rollback / EN: Rollback

ES: Slice aditivo, local-only, sin migración destructiva (esquema v1 creado idempotentemente con
`CREATE TABLE IF NOT EXISTS` y `PRAGMA user_version = 1`). Rollback = revertir el cambio de código; no
hay datos remotos ni migración irreversible que deshacer.

EN: Additive, local-only slice, no destructive migration (schema v1 created idempotently via
`CREATE TABLE IF NOT EXISTS` and `PRAGMA user_version = 1`). Rollback = revert the code change; there
is no remote data or irreversible migration to undo.

---

## 6. ES: Sign-off de cierre / EN: Closure sign-off

ES: Con 78/78 tests verdes, cobertura por encima del umbral en dominio y aplicación, smoke de UAT OK,
code-review *approve-with-nits*, 0 hallazgos alto/crítico de seguridad y `npm audit --omit=dev` limpio
en producción, el slice **`ant-01-budget-persistence` queda APROBADO para release como `0.1.0`** y se
archiva. Los residuales R1/R6 y la privacidad de archivo a nivel SO quedan aceptados/diferidos según §4.
Próximo trabajo: slice de **UI React Native (Expo)** reusando este core tras el mismo puerto.

EN: With 78/78 tests green, coverage above threshold in domain and application, UAT smoke OK,
code-review *approve-with-nits*, 0 high/critical security findings and a clean production
`npm audit --omit=dev`, slice **`ant-01-budget-persistence` is APPROVED for release as `0.1.0`** and
archived. Residuals R1/R6 and OS-level file privacy are accepted/deferred per §4. Next up: the **React
Native (Expo) UI** slice reusing this core behind the same port.

---

### ES: Roles del harness / EN: Harness roles

- ES: Documentación + release ejecutados por Claude (rmv-documentation + rmv-release).
  EN: Documentation + release executed by Claude (rmv-documentation + rmv-release).
- ES: Operaciones git las ejecuta `rmv-vcs` (este artefacto NO hace commit/push).
  EN: Git operations are executed by `rmv-vcs` (this artifact does NOT commit/push).
