# AntsExpenses — Core (`ant-01-budget-persistence`)

> ES: Núcleo TypeScript del MVP **AntsExpenses** (control de "gastos hormiga", 100 % local).
> Primer slice entregado: **presupuesto mensual** (monto + moneda) con persistencia local.
> EN: TypeScript core of the **AntsExpenses** MVP (tracking small recurring "ant" expenses, fully local).
> First delivered slice: **monthly budget** (amount + currency) with local persistence.

---

## ES: ¿Qué es esto? / EN: What is this?

ES: `antsexpense-core` es la lógica de negocio pura del slice `ant-01-budget-persistence`, ejecutable
en Node sin React Native. Permite **fijar, leer, editar y borrar** un presupuesto mensual (un monto
en menor-unidad entera + una moneda de una whitelist), persistido localmente en SQLite. El dato nunca
sale del dispositivo: no hay red, ni cuenta, ni telemetría.

EN: `antsexpense-core` is the pure business logic of slice `ant-01-budget-persistence`, runnable on
Node without React Native. It lets you **set, read, edit and clear** a monthly budget (an integer
minor-unit amount + a whitelisted currency), persisted locally in SQLite. Data never leaves the
device: no network, no account, no telemetry.

### ES: Alcance / EN: Scope

- ✅ ES: **Core only.** Dominio, casos de uso, puerto de persistencia y adaptador SQLite, con su smoke
  CLI de UAT. / EN: **Core only.** Domain, use cases, persistence port and SQLite adapter, plus a UAT smoke CLI.
- ⏸️ ES: **UI React Native diferida.** La interfaz (Expo) se construirá en un slice posterior, reusando
  ESTE core a través del mismo puerto. / EN: **React Native UI deferred.** The Expo UI is a later slice
  that reuses THIS core through the same port.

---

## ES: Arquitectura (Hexagonal / Puertos y Adaptadores) / EN: Architecture (Hexagonal / Ports & Adapters)

ES: El núcleo no conoce SQLite ni Expo. La aplicación depende de una **interfaz** (`BudgetRepository`),
y los detalles de almacenamiento son **adaptadores** intercambiables. El SQL vive en UN solo lugar.

EN: The core knows nothing about SQLite or Expo. The application depends on an **interface**
(`BudgetRepository`); storage details are swappable **adapters**. SQL lives in ONE place only.

```
src/budget/
├── domain/                 # ES: Reglas puras, sin I/O   | EN: Pure rules, no I/O
│   ├── money.ts            #   Money VO (entero en menor-unidad, NUNCA float)
│   ├── currency.ts         #   Currency VO (whitelist, ISO-4217 de 3 letras)
│   ├── amount-parser.ts    #   Parseo locale-aware de texto -> menor-unidad
│   ├── budget.ts           #   Budget aggregate (inmutable: edit/relabel devuelven NUEVO)
│   ├── budget-state.ts     #   BudgetState = no-budget | with-budget
│   ├── result.ts           #   Result<T,E> (errores como valor, sin throw)
│   ├── errors.ts           #   DomainError (uniones discriminadas)
│   └── money-constants.ts  #   Decimales y tope de monto
│
├── application/            # ES: Casos de uso + PUERTO   | EN: Use cases + PORT
│   ├── ports/
│   │   └── budget-repository.ts   # ← PUERTO de salida (save/load/clear)
│   ├── set-budget.ts       #   AC-01: fijar presupuesto
│   ├── edit-budget.ts      #   AC-03: editar (reemplaza monto+moneda)
│   ├── get-budget.ts       #   AC-02: leer (rehidrata)
│   └── clear-budget.ts     #   AC-06: borrar (reset persistente)
│
├── infrastructure/        # ES: ADAPTADORES (detalle)   | EN: ADAPTERS (detail)
│   ├── budget-record.ts                #   DTO persistido + mapeo defensivo dominio<->record
│   ├── sqlite-budget-repository.ts     #   Adaptador SQLite (ÚNICO lugar con SQL)
│   └── in-memory-budget-repository.ts  #   Adaptador en memoria (tests/dev)
│
├── composition/           # ES: Composition root        | EN: Composition root
│   └── compose.ts          #   Inyecta el repo concreto en los casos de uso
│
└── cli/                   # ES: Driver de UAT           | EN: UAT driver
    └── smoke.ts            #   Smoke CLI: set->reopen->get->edit->clear

test/                       # ES: Espejo de src (domain/application/infrastructure)
                            # EN: Mirrors src layout (domain/application/infrastructure)
```

### ES: La regla de dependencia / EN: The dependency rule

ES: `domain` no importa nada de fuera; `application` importa `domain` y SU puerto; `infrastructure`
implementa el puerto; `composition` y `cli` son los únicos que conocen ambos lados. Las flechas de
dependencia apuntan SIEMPRE hacia el dominio. El parser, las factories `Money.fromMinor/fromInput` y
`Currency.create` concentran las invariantes (entero, `>0`, tope, whitelist) para que NADIE las duplique.

EN: `domain` imports nothing external; `application` imports `domain` and ITS port; `infrastructure`
implements the port; only `composition`/`cli` see both sides. Dependency arrows always point inward.
Domain factories own every invariant so no adapter re-implements them.

### ES: Rehidratación defensiva / EN: Defensive rehydration

ES: `load()` NUNCA lanza por dato malo. Capas L0..L5 (DB inaccesible, versión de esquema desconocida,
fila ausente, tipos inválidos, moneda fuera de whitelist, monto fuera de invariantes) **degradan a
`no-budget`** reusando las factories del dominio. El monto **nunca** se loguea (regla de privacidad BR-P5).

EN: `load()` NEVER throws on bad data. Layers L0..L5 (unreadable DB, unknown schema version, missing
row, wrong types, off-whitelist currency, off-invariant amount) **degrade to `no-budget`** by reusing
the domain factories. The amount is **never** logged (privacy rule BR-P5).

---

## ES: Cómo correr / EN: How to run

ES: Requiere **Node ≥ 22.5.0** (declarado en `engines`; verificado en Node 24). El adaptador SQLite usa
el built-in **`node:sqlite`**, todavía **experimental** en esta línea de Node, por eso el smoke se lanza
con la bandera `--experimental-sqlite`.

EN: Requires **Node ≥ 22.5.0** (`engines`; verified on Node 24). The SQLite adapter uses the built-in
**`node:sqlite`**, still **experimental** on this Node line, hence the smoke runs with `--experimental-sqlite`.

```bash
# ES: 1) instalar dependencias del toolchain | EN: install toolchain deps
npm install

# ES: 2) tests (Vitest) | EN: tests (Vitest)
npm test

# ES: 3) tests con cobertura (v8) | EN: tests with coverage (v8)
npm run test:coverage

# ES: 4) smoke CLI de UAT (ejerce set->reopen->get->edit->clear en un SQLite real)
#     EN: UAT smoke CLI (exercises set->reopen->get->edit->clear on a real SQLite file)
npm run smoke

# ES: extra — chequeo de tipos y lint | EN: extra — typecheck & lint
npm run typecheck
npm run lint
```

> ⚠️ ES: La bandera `--experimental-sqlite` puede emitir un *warning* de Node; es esperado mientras
> `node:sqlite` siga marcado experimental. / EN: `--experimental-sqlite` may print a Node warning; this
> is expected while `node:sqlite` remains experimental.

---

## ES: Nota sobre persistencia y portabilidad / EN: Note on persistence & portability

ES: En Node usamos `node:sqlite` (`DatabaseSync`) como adaptador del puerto `BudgetRepository`. En
**producción**, la UI React Native (Expo) usará **`expo-sqlite`** detrás del **MISMO puerto**: solo
cambia el adaptador de infraestructura, el dominio y los casos de uso no se tocan. El adaptador define
una abstracción mínima de DB (`exec` / `prepare` con `run/get/all`) compatible con ambos motores, y
TODAS las consultas son parametrizadas (sin interpolación de SQL).

EN: On Node we use `node:sqlite` (`DatabaseSync`) as the `BudgetRepository` adapter. In **production**,
the React Native (Expo) UI will use **`expo-sqlite`** behind the **SAME port**: only the infrastructure
adapter changes; domain and use cases stay untouched. The adapter declares a minimal DB abstraction
(`exec` / `prepare` with `run/get/all`) compatible with both engines, and ALL queries are parameterized.

---

## ES: Estado del slice / EN: Slice status

ES: `ant-01-budget-persistence` está **completo y verificado**: 78/78 tests verdes, cobertura
domain+application 96.47 % / 91.66 %, smoke OK, code-review *approve-with-nits*, sign-off de seguridad
con 0 hallazgos alto/crítico. Detalle en
[`../docs/sdd/ant-01-budget-persistence/release.md`](../docs/sdd/ant-01-budget-persistence/release.md)
y en [`../CHANGELOG.md`](../CHANGELOG.md).

EN: `ant-01-budget-persistence` is **complete and verified**: 78/78 tests green, domain+application
coverage 96.47 % / 91.66 %, smoke OK, code-review *approve-with-nits*, security sign-off with 0
high/critical findings. See the release sign-off and the CHANGELOG linked above.
