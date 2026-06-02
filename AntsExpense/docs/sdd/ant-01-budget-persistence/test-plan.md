<!--
ES: Artefacto de la fase TASKS del ciclo SDD para el slice ant-01-budget-persistence.
    Define la ESTRATEGIA DE PRUEBAS (qué probar, en qué nivel, con qué datos), NO la implementación.
    Hace cumplir TDD: estos tests se escriben ANTES del código (rmv-developer red->green->refactor).
    Rol: rmv-testing (autor). Deriva de spec.md (16 AC) y design.md (firmas/contratos §2-§4, §7).
EN: TASKS-phase SDD artifact for slice ant-01-budget-persistence.
    Defines the TEST STRATEGY (what/level/data), NOT the implementation.
    Enforces TDD: tests written BEFORE code (rmv-developer red->green->refactor).
    Role: rmv-testing (author). Derived from spec.md (16 ACs) and design.md (signatures/contracts).
Topic-key engram / engram topic-key: rmv/antsexpenses/ant-01-budget-persistence/test-plan
-->

# Test Plan — `ant-01-budget-persistence`

> ES: Plan de pruebas del **core TS ejecutable en Node** (domain + application + persistencia).
> UI React Native **DIFERIDA** (fuera de este plan). TDD obligatorio: el test ROJO precede al código.
> Stack: TypeScript + **Vitest** (ADR-005). Umbral de cobertura **≥80% en `domain/` y `application/`**.
> EN: Test plan for the **Node-runnable TS core** (domain + application + persistence). RN UI **DEFERRED**.
> TDD mandatory: red test precedes code. Stack: TypeScript + **Vitest**. Coverage **≥80% in `domain/` and `application/`**.

---

## 1. Filosofía y disciplina TDD / Philosophy & TDD discipline

**ES:** Cada AC se traduce a uno o más tests **antes** de existir el código que lo satisface
(`rmv-developer` no escribe producción sin un test rojo previo). El plan prioriza:
1. **Dominio puro** (lógica de negocio) como objetivo del ≥80% — corre sin device, determinista.
2. **Aplicación** sobre un **fake** del puerto (`InMemoryBudgetRepository`) — sin disco, sin SQLite.
3. **Adaptador SQLite** probado **APARTE** como contract test (no contamina la cobertura del dominio).
4. **Smoke ejecutable en Node** para el UAT (set → reabrir-simulado → get → clear).

**EN:** Each AC becomes one or more tests **before** the satisfying code exists. Priority: pure domain
(coverage target), application over a fake port, SQLite adapter as a separate contract test, Node smoke for UAT.

> ES: **Regla dura:** un monto/moneda inválido **NUNCA** llega a `repo.save` (BR-A5). Los tests de
> aplicación verifican que `save` **no se invoca** ante input inválido (spy/contador en el fake).
> EN: Hard rule: invalid input never reaches `repo.save`. App tests assert `save` is NOT called on invalid input.

---

## 2. Estrategia de pruebas por capa / Test strategy per layer

### 2.1 `domain/` — unit puro (objetivo de cobertura / coverage target)

| Aspecto | Detalle |
|---|---|
| **Nivel / Level** | Unit puro, sin dobles, sin I/O. Determinista. |
| **Runtime** | Node (Vitest), sin device ni `expo-sqlite`. |
| **SUT / Bajo prueba** | `Result/ok/err`, `DomainError` (5 kinds), `Currency.create`, `Money.fromMinor`, `Money.fromInput`, `parseAmountToMinor`, `Budget.set/edit/relabelCurrency`, `BudgetState`/`NO_BUDGET`/`withBudget`. |
| **Estilo / Style** | **Table-driven** para el parser y los bordes de monto (un caso por fila). Aserción sobre `Result.ok` y, si `false`, sobre `error.kind` EXACTO. |
| **Archivos / Files** | `money.test.ts`, `currency.test.ts`, `amount-parser.test.ts`, `budget.test.ts`, `budget-state.test.ts`. |
| **Cubre AC / Covers** | AC-07 (dominio), AC-08, AC-09, AC-10, AC-11, AC-12, AC-13. |

> ES: El parser (`amount-parser.test.ts`) es el de **mayor riesgo** (D-R1): se cubre exhaustivo con
> tabla es-CO/en-US + negativos. Aserción anti-float (AC-12): el canónico es `Number.isInteger` y
> `0.1 + 0.2` por la ruta de negocio produce `amountMinor === 30`, jamás `30.000000004`.
> EN: Parser is highest risk; exhaustive es-CO/en-US table + negatives. Anti-float assert: canonical is integer.

### 2.2 `application/` — unit con fake del puerto (objetivo de cobertura / coverage target)

| Aspecto | Detalle |
|---|---|
| **Nivel / Level** | Unit de caso de uso sobre `InMemoryBudgetRepository` (fake que CUMPLE el contrato del puerto). |
| **Dobles / Doubles** | El fake; con espía/contador sobre `save` para asegurar "no persiste inválido" (BR-A5). |
| **SUT / Bajo prueba** | `SetBudget`, `EditBudget`, `GetBudget`, `ClearBudget`, `composeBudgetApp`. |
| **Archivos / Files** | `set-budget.test.ts`, `edit-budget.test.ts`, `get-budget.test.ts`, `clear-budget.test.ts`. |
| **Cubre AC / Covers** | AC-01, AC-03, AC-04, AC-06, AC-07 (vía EditBudget), AC-08 (no-persistencia), AC-13 (no-persistencia). |

> ES: `EditBudget` sobre store vacío se comporta como `SetBudget` (crea) — decisión de diseño D-R6;
> se testea explícitamente. EN: EditBudget on empty store behaves as SetBudget (creates) — explicit test.

### 2.3 `infrastructure/` — contract test del adaptador SQLite (APARTE de la cobertura)

| Aspecto | Detalle |
|---|---|
| **Nivel / Level** | Contract/integration del adaptador contra una DB SQLite **real en memoria** (mismo driver-shape que `expo-sqlite`, inyectado vía constructor — D handle). |
| **SUT / Bajo prueba** | `SqliteBudgetRepository(db)`, `recordToState`, `budgetToRecord`, `BUDGET_SCHEMA_VERSION`, `BudgetRecord`. |
| **Patrón / Pattern** | (a) **Round-trip**: `save(b)` → nueva instancia de repo sobre el MISMO store → `load()` igual por valor. (b) **Defensivo**: corrupto / versión desconocida / ausente → `NO_BUDGET` sin throw. (c) **Minimización**: el registro tiene SOLO `schemaVersion + amountMinor + currencyCode`; columna `amountMinor` es INTEGER (no REAL); el monto NO aparece en logs. |
| **Archivos / Files** | `sqlite-budget-repository.contract.test.ts`, `budget-record.mapper.test.ts` (table-driven de `recordToState`). |
| **Cubre AC / Covers** | AC-02, AC-05, AC-06 (persistente), AC-14, AC-15, AC-16. |

> ES: La "reapertura" se simula creando una **nueva instancia** de `SqliteBudgetRepository` sobre la
> misma conexión/archivo SQLite — equivalente Node a cerrar/reabrir la app (AC-02/AC-05). El mismo
> contract test corre también contra el **fake** para garantizar que ambos honran el puerto.
> EN: "Reopen" = new repo instance over the same SQLite store. Contract suite also runs against the fake.

### 2.4 Smoke ejecutable en Node (UAT) / Node-runnable smoke (UAT)

| Aspecto | Detalle |
|---|---|
| **Nivel / Level** | End-to-end del core en Node, sin RN. Vía `cli/smoke.ts` + composition root con SQLite real. |
| **Secuencia / Sequence** | `set budget (600000.00 COP)` → simular reapertura (nueva instancia de repo/app sobre el mismo store) → `get budget` ⇒ DEBE devolver `with-budget` monto=600000.00 moneda=COP. Extiende: `edit` → reabrir → `get`; `clear` → reabrir → `get` ⇒ `no-budget`. |
| **Aserción / Assert** | Salida del smoke con código de salida 0 y valores esperados; sin excepciones no capturadas. |
| **Cubre AC / Covers** | AC-01 + AC-02 (+AC-05/AC-06 en extensión) end-to-end. |

---

## 3. Matriz AC → caso(s) de prueba / AC → test case matrix (16/16)

> ES: Nivel = D(domain unit) · A(application/fake) · C(adapter contract) · S(smoke). Datos = insumo concreto.
> EN: Level = D · A · C · S. Data = concrete inputs.

| AC | Nivel | Caso(s) de prueba / Test case(s) | Datos de prueba / Test data | Resultado esperado / Expected |
|----|:-----:|----------------------------------|------------------------------|-------------------------------|
| **AC-01** | A, S | `SetBudget.execute` desde `no-budget` persiste y devuelve Budget; smoke set | raw=`600.000` (es-CO) / `600000.00`, currency=`COP` | `ok=true`, `amountMinor=60000000`, `code=COP`; `load`→`with-budget`; `save` llamado 1× |
| **AC-02** | C, S | Round-trip save→reabrir(nueva instancia)→load igual por valor | `amountMinor=60000000`, `COP` | `load`→`with-budget` idéntico (sin pérdida) |
| **AC-03** | A, C | `EditBudget` reemplaza vigente; persiste el nuevo | prev `500000.00`→ new `600.000` es-CO | nuevo `amountMinor=60000000` reemplaza; `load` tras reabrir = nuevo |
| **AC-04** | A | `GetBudget` con store vacío | store sin dato | `BudgetState.kind='no-budget'`; sin throw |
| **AC-05** | C, S | Editar y re-`load` tras nueva instancia de repo | edit→`600000.00` | `load`→`with-budget` = `600000.00` (no revierte) |
| **AC-06** | A, C, S | `ClearBudget`→`clear`; `load` persistente `NO_BUDGET` | budget existente → clear | `load`→`no-budget`; persiste tras reabrir |
| **AC-07** | D, A | `Budget.relabelCurrency` conserva `amountMinor`; vía `EditBudget` misma cifra + USD | `600000.00 COP` → moneda `USD` | `amountMinor` SIN cambiar (`60000000`), `code=USD`; sin reconversión |
| **AC-08** | D, A | `Money.fromMinor`/`fromInput` rechaza ≤0; `SetBudget` no persiste | `0`, `-100`, ``(vacío), `abc` | `ok=false`, `error.kind='AMOUNT_NOT_POSITIVE'` (o `AMOUNT_UNPARSEABLE`); `save` NO llamado; estado previo conservado |
| **AC-09** | D | `parseAmountToMinor`/`Money.fromInput` con >2 decimales | `100.999` (en-US), `100,999` (es-CO) | `ok=false`, `error.kind='AMOUNT_TOO_MANY_DECIMALS'` (determinista, no trunca silencioso) |
| **AC-10** | D, C | `Money` factory rechaza > tope; adaptador soporta el tope | `1000000000.00` (tope+1); borde `999999999.99` (tope) | tope+1 ⇒ `ok=false` `AMOUNT_EXCEEDS_CAP`; tope ⇒ `ok=true` `amountMinor=99999999999`, round-trip exacto |
| **AC-11** | D | `parseAmountToMinor` table-driven es-CO vs en-US → MISMO canónico | `600.000,50` (es-CO) y `600,000.50` (en-US) | ambos ⇒ `ok=true`, `amountMinor=60000050` (idéntico) |
| **AC-12** | D | Anti-float: ruta de negocio sobre `0.1`+`0.2`; canónico entero | `0.30` y caso `0.1 + 0.2` por lógica | `amountMinor=30` exacto; `Number.isInteger`=true; NUNCA `30.000…04` |
| **AC-13** | D, A | `Currency.create` whitelist; `SetBudget` no persiste moneda inválida | `XYZ`, `pesos`, ``(vacío); válidas `COP/USD/EUR` | inválidas ⇒ `ok=false` `CURRENCY_NOT_SUPPORTED`, `save` NO llamado; válidas ⇒ `ok=true` |
| **AC-14** | C | `recordToState`/`load` defensivo (table-driven) | raw `null`/`{}`/JSON corrupto; `amountMinor` no entero; moneda fuera de whitelist | cada caso ⇒ `NO_BUDGET`, **sin throw** |
| **AC-15** | C | Versión: registro lleva `schemaVersion`; versión desconocida degrada | `schemaVersion=999` (futura); falta el campo | versión != `BUDGET_SCHEMA_VERSION` ⇒ `NO_BUDGET`; registro válido incluye `schemaVersion=1` |
| **AC-16** | C, review | `budgetToRecord` solo 3 campos; INTEGER no REAL; sin log del monto | budget `600000.00 COP` | record = `{schemaVersion, amountMinor, currencyCode}` exactamente; columna INTEGER; ningún log contiene el monto (spy de logger) |

**Conteo / Count: 16/16 AC mapeados**, sin huecos. Niveles usados: D=7 AC, A=8 AC, C=9 AC, S=4 AC (con solape intencional para defensa en profundidad).

---

## 4. Casos de borde y negativos (table-driven) / Edge & negative cases

### 4.1 Parser de dinero `parseAmountToMinor` (es-CO / en-US) — riesgo D-R1

| # | `raw` | `locale` | Esperado / Expected |
|---|-------|----------|---------------------|
| P1 | `0.01` | en-US | `ok` → `1` (mínimo positivo) |
| P2 | `600.000` | es-CO | `ok` → `60000000` (punto = miles) |
| P3 | `600,000` | en-US | `ok` → `60000000` (coma = miles) |
| P4 | `600.000,50` | es-CO | `ok` → `60000050` |
| P5 | `600,000.50` | en-US | `ok` → `60000050` (igual canónico que P4) |
| P6 | `999999999.99` | en-US | `ok` → `99999999999` (tope exacto) |
| P7 | `100.999` | en-US | `err` `AMOUNT_TOO_MANY_DECIMALS` |
| P8 | `100,999` | es-CO | `err` `AMOUNT_TOO_MANY_DECIMALS` |
| P9 | `abc` | en-US | `err` `AMOUNT_UNPARSEABLE` |
| P10 | `1.2.3.4` | en-US | `err` `AMOUNT_UNPARSEABLE` |
| P11 | `` (vacío) | en-US | `err` `AMOUNT_UNPARSEABLE` |
| P12 | `-100` | en-US | `err` `AMOUNT_NOT_POSITIVE` |
| P13 | `0` | en-US | `err` `AMOUNT_NOT_POSITIVE` |

### 4.2 Bordes de `Money.fromMinor` (límites de monto)

| # | `amountMinor` | Esperado / Expected |
|---|---------------|---------------------|
| M1 | `0` | `err` `AMOUNT_NOT_POSITIVE` |
| M2 | `-1` | `err` `AMOUNT_NOT_POSITIVE` |
| M3 | `1` | `ok` (mínimo) |
| M4 | `99999999999` (tope) | `ok` |
| M5 | `100000000000` (tope+1) | `err` `AMOUNT_EXCEEDS_CAP` |
| M6 | `1.5` (no entero) | `err` `AMOUNT_TOO_MANY_DECIMALS` (viola integralidad / invariante de menor unidad) |

### 4.3 Bordes de `Currency.create`

| # | `raw` | Esperado / Expected |
|---|-------|---------------------|
| C1 | `COP` / `USD` / `EUR` | `ok` |
| C2 | `XYZ` | `err` `CURRENCY_NOT_SUPPORTED` |
| C3 | `pesos` (texto libre) | `err` `CURRENCY_NOT_SUPPORTED` |
| C4 | `` (vacío) | `err` `CURRENCY_NOT_SUPPORTED` |
| C5 | `cop` (minúsculas) | decisión: normalizar a mayúsculas ⇒ `ok`, o rechazar ⇒ `err`. **El test fija el comportamiento esperado y `rmv-developer` lo implementa de forma determinista.** |

### 4.4 Rehidratación defensiva `recordToState` — riesgo D-R2

| # | `raw` | Esperado / Expected |
|---|-------|---------------------|
| R1 | `null` / `undefined` | `NO_BUDGET` |
| R2 | `{}` (sin campos) | `NO_BUDGET` |
| R3 | JSON/objeto corrupto (campos mal tipados) | `NO_BUDGET` |
| R4 | `{schemaVersion:999, amountMinor:1, currencyCode:'COP'}` (versión futura) | `NO_BUDGET` |
| R5 | `{schemaVersion:1, amountMinor:1.5, currencyCode:'COP'}` (monto no entero) | `NO_BUDGET` |
| R6 | `{schemaVersion:1, amountMinor:100000000000, currencyCode:'COP'}` (excede tope) | `NO_BUDGET` |
| R7 | `{schemaVersion:1, amountMinor:1, currencyCode:'XYZ'}` (moneda fuera de whitelist) | `NO_BUDGET` |
| R8 | `{schemaVersion:1, amountMinor:0, currencyCode:'COP'}` (no positivo) | `NO_BUDGET` |
| R9 | `{schemaVersion:1, amountMinor:60000000, currencyCode:'COP'}` (válido) | `with-budget` igual por valor |

> ES: Ninguno de R1–R8 puede lanzar excepción (BR-P4/AC-14). `recordToState` **reusa** las factories de
> dominio (`Money.fromMinor`, `Currency.create`) — no duplica reglas. EN: None of R1–R8 may throw; reuses domain factories.

---

## 5. Objetivo de cobertura y medición / Coverage target & measurement

- **ES:** Umbral duro **≥80% en `domain/` y `application/`** (líneas y ramas). El adaptador SQLite y la
  UI RN quedan **fuera** del cómputo del umbral (probados por contract test / diferidos).
  **EN:** Hard threshold **≥80% in `domain/` and `application/`** (lines & branches). SQLite adapter and RN UI excluded.
- **Herramienta / Tool:** `vitest --coverage` (provider v8). Comando: `npm test -- --coverage` o `vitest run --coverage`.
- **Configuración esperada (gate verificable) / Expected config (verifiable gate):**

```ts
// vitest.config.ts (resumen / excerpt) — bilingüe / bilingual
// ES: Umbral por ruta. EN: Per-path thresholds.
coverage: {
  provider: 'v8',
  include: ['core/src/domain/**', 'core/src/application/**'],
  // ES: Excluir adaptador (contract test) y composition/CLI del UMBRAL. EN: Exclude adapter & CLI from threshold.
  exclude: ['core/src/infrastructure/**', 'core/src/composition/**', 'core/src/cli/**', '**/*.test.ts'],
  thresholds: { lines: 80, branches: 80, functions: 80, statements: 80 },
}
```

> ES: El umbral hace **fallar** el run si `domain/`+`application/` bajan de 80%. La cobertura del
> adaptador se reporta pero no bloquea por umbral (su garantía es el contract test, no el %).
> EN: Threshold fails the run below 80% on domain+application; adapter coverage reported, gated by contract test not %.

---

## 6. Definición de "verde" para el gate de Verify / "Green" definition for the Verify gate

El gate de **Verify** está **VERDE** si y solo si **TODAS** estas condiciones se cumplen:

1. **ES:** `vitest run` pasa con **0 tests fallidos** y **0 skips no justificados**. **EN:** All tests pass, no unjustified skips.
2. **ES:** Cobertura **≥80%** en `domain/` y `application/` (líneas Y ramas) — `vitest --coverage` no falla por umbral. **EN:** ≥80% lines & branches on domain+application.
3. **ES:** Los **16/16 AC** tienen al menos un test asociado **y verde** (trazabilidad §3 completa). **EN:** 16/16 ACs each have a passing test.
4. **ES:** El **contract test del adaptador SQLite** pasa: round-trip exacto (incluido el tope `99999999999`), los casos defensivos R1–R8 devuelven `NO_BUDGET` **sin throw**, y el registro contiene solo los 3 campos. **EN:** SQLite contract test passes (round-trip incl. cap, defensive→NO_BUDGET no-throw, 3-field record).
5. **ES:** El **smoke en Node** corre con código de salida 0 y la secuencia set→reabrir→get devuelve el presupuesto esperado. **EN:** Node smoke exits 0; set→reopen→get returns expected budget.
6. **ES:** **TDD respetado:** no hay código de producción sin un test que lo cubra (verificable por cobertura + revisión del historial rojo→verde). **EN:** TDD respected; no production code uncovered.
7. **ES:** Aserciones de **seguridad** verdes: `save` NO se invoca ante input inválido (BR-A5/AC-08/AC-13), el monto NO aparece en logs (AC-16), `amountMinor` se persiste como INTEGER (AC-16/D-R4). **EN:** Security asserts green: no save on invalid, no amount in logs, INTEGER persistence.

> ES: Cualquier condición en rojo ⇒ gate **BLOQUEA** el avance a Release/Archive (regla dura del harness;
> un hallazgo abierto crítico/alto bloquea). EN: Any red condition blocks progress (hard harness rule).

---

## 7. Estado / Status

**PLANNED — listo para fase Apply (TDD) / ready for Apply (TDD).** `rmv-developer` escribe primero los
tests rojos de §3–§4 (empezando por `domain/`), luego el código mínimo para verde, luego refactor.
El gate de Verify (§6) decide el avance. / rmv-developer writes red tests first (domain), then minimal code, then refactor.
