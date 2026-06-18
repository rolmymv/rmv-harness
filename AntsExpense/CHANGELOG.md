# Changelog

ES: Todos los cambios notables de **AntsExpenses** se documentan en este archivo.
EN: All notable changes to **AntsExpenses** are documented in this file.

ES: El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y el proyecto se
adhiere a [Versionado Semántico](https://semver.org/lang/es/).
EN: Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project adheres to
[Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.1.0] - 2026-06-02

ES: Primer slice del MVP — `ant-01-budget-persistence`. Núcleo TypeScript del presupuesto mensual con
persistencia local. UI React Native diferida a un slice posterior.
EN: First MVP slice — `ant-01-budget-persistence`. TypeScript core of the monthly budget with local
persistence. React Native UI deferred to a later slice.

### Added

- ES: **Presupuesto mensual** (monto + moneda): fijar, leer, editar y borrar un presupuesto único.
  EN: **Monthly budget** (amount + currency): set, read, edit and clear a single budget.
- ES: **Persistencia local en SQLite** detrás del puerto `BudgetRepository`, con adaptador Node
  (`node:sqlite`) y versión de esquema en `PRAGMA user_version` (v1).
  EN: **Local SQLite persistence** behind the `BudgetRepository` port, with a Node adapter
  (`node:sqlite`) and schema version tracked in `PRAGMA user_version` (v1).
- ES: **Dinero exacto**: `Money` como entero en menor-unidad (céntimos), nunca float; parseo de monto
  *locale-aware* (`es-CO`, `en-US`, …) con validación de integralidad, positividad y tope máximo.
  EN: **Exact money**: `Money` as integer minor-unit (cents), never float; locale-aware amount parsing
  with integer-ness, positivity and max-cap validation.
- ES: **Moneda validada** contra una whitelist (códigos ISO-4217 de 3 letras, mayúsculas).
  EN: **Validated currency** against a whitelist (3-letter uppercase ISO-4217 codes).
- ES: **Rehidratación defensiva**: la lectura degrada con seguridad a `no-budget` ante DB inaccesible,
  versión de esquema desconocida, datos corruptos, moneda fuera de whitelist o monto inválido — nunca lanza.
  EN: **Defensive rehydration**: reads degrade safely to `no-budget` on unreadable DB, unknown schema
  version, corrupt data, off-whitelist currency or invalid amount — never throws.
- ES: **Manejo de errores como valor** (`Result<T,E>` + `DomainError`), sin excepciones para flujos esperados.
  EN: **Errors as values** (`Result<T,E>` + `DomainError`), no exceptions for expected flows.
- ES: **Smoke CLI de UAT** (`npm run smoke`) que ejerce el ciclo completo set → reopen → get → edit →
  clear sobre un archivo SQLite real.
  EN: **UAT smoke CLI** (`npm run smoke`) exercising the full set → reopen → get → edit → clear cycle on a real SQLite file.

### Security

- ES: Consultas SQL **siempre parametrizadas** (sin interpolación); minimización de datos (solo 3
  campos persistidos); el monto **nunca** se escribe a logs (regla de privacidad BR-P5).
  EN: SQL queries **always parameterized** (no interpolation); data minimization (only 3 persisted
  fields); the amount is **never** written to logs (privacy rule BR-P5).
- ES: `npm audit --omit=dev` = **0 vulnerabilidades** en el runtime de producción.
  EN: `npm audit --omit=dev` = **0 vulnerabilities** in the production runtime.

### Notes

- ES: El adaptador usa el built-in **`node:sqlite`**, aún **experimental** (bandera
  `--experimental-sqlite`). En producción la UI usará `expo-sqlite` tras el mismo puerto.
  EN: The adapter uses the built-in **`node:sqlite`**, still **experimental** (`--experimental-sqlite`
  flag). In production the UI will use `expo-sqlite` behind the same port.
- ES: **Alcance:** solo core; la UI React Native (Expo) se entrega en un slice posterior.
  EN: **Scope:** core only; the React Native (Expo) UI ships in a later slice.

[Unreleased]: https://example.invalid/antsexpenses/compare/v0.1.0...HEAD
[0.1.0]: https://example.invalid/antsexpenses/releases/tag/v0.1.0
