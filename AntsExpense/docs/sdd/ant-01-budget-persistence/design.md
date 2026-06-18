<!--
ES: Artefacto de la fase DESIGN del ciclo SDD para el slice ant-01-budget-persistence.
    Define el CÓMO (capas, límites, puertos/adaptadores, firmas), NO la implementación.
    Rol: rmv-architect (autor). Coordina con rmv-data (formato del registro persistido)
    y rmv-testing (plan de pruebas desde los AC). Stack APROBADO (stack-proposal.md).
EN: DESIGN-phase SDD artifact for slice ant-01-budget-persistence.
    Defines the HOW (layers, boundaries, ports/adapters, signatures), NOT the implementation.
    Role: rmv-architect (author). Coordinates with rmv-data (persisted record format)
    and rmv-testing (test plan from ACs). APPROVED stack (stack-proposal.md).
Topic-key engram / engram topic-key: rmv/antsexpenses/ant-01-budget-persistence/design
-->

# Design — `ant-01-budget-persistence`

> ES: Diseño detallado del **core TS ejecutable en Node** (domain + application + persistencia).
> UI React Native **DIFERIDA**. Persistencia SQLite local (`expo-sqlite` en prod; fake en memoria
> + adaptador SQLite probado aparte en tests). Dinero como **entero en menor unidad**. Local-only.
> EN: Detailed design of the **Node-runnable TS core** (domain + application + persistence).
> React Native UI **DEFERRED**. Local SQLite persistence (fake in tests). Money as **integer minor unit**.

> ES: **Esto es diseño, NO código.** Interfaces, firmas y responsabilidades. La implementación es
> de `rmv-developer` bajo TDD. El formato exacto del registro persistido lo detalla `rmv-data`
> (este doc fija el **contrato** del adaptador, no la fila SQL).
> EN: **Design, NOT code.** The persisted record format is detailed by `rmv-data`; this doc fixes
> the adapter **contract**, not the SQL row.

---

## 1. Principios y límites / Principles & boundaries

**ES:** Clean/Hexagonal. La **regla de dependencia** apunta SIEMPRE hacia el dominio. El dominio
es TS puro: NO importa React, ni React Native, ni `expo-sqlite`, ni `Intl` para decidir reglas
(el formateo de presentación queda fuera del dominio). La aplicación orquesta casos de uso y
depende del dominio y de **puertos** (interfaces), nunca de adaptadores concretos. La
infraestructura implementa los puertos y es el único lugar que conoce SQLite.

**EN:** Dependency rule points to the domain. Domain is pure TS; application depends on domain +
ports; infrastructure implements ports and is the only place that knows SQLite.

**Estructura de carpetas / Folder layout (target):**

```
AntsExpense/
  core/                         # core TS ejecutable en Node / Node-runnable TS core
    src/
      domain/budget/
        money.ts                # VO Money (entero menor-unidad) / Money VO (minor unit)
        currency.ts             # VO Currency (ISO 4217 whitelist) / Currency VO
        budget.ts               # entidad/agregado Budget / Budget aggregate
        budget-state.ts         # union "sin-presupuesto" | "con-presupuesto"
        errors.ts               # errores de dominio / domain errors
        result.ts               # tipo Result<T,E> / Result type
        amount-parser.ts        # parseo locale-aware → canónico / locale-aware parse
      application/budget/
        ports/budget-repository.ts   # puerto / port
        set-budget.ts           # caso de uso / use case
        edit-budget.ts
        get-budget.ts
        clear-budget.ts
      infrastructure/persistence/
        in-memory-budget-repository.ts   # fake para tests / test fake
        sqlite-budget-repository.ts      # adaptador prod (expo-sqlite) / prod adapter
        budget-record.ts                 # DTO persistido + schemaVersion (con rmv-data)
        budget-record.mapper.ts          # mapeo dominio <-> record / domain <-> record
      composition/
        compose.ts              # composition root (Node/CLI/tests) / composition root
      cli/
        smoke.ts                # CLI de smoke para UAT en vivo / smoke CLI
```

> ES: `eslint-plugin-boundaries` (ADR-007) hace VERIFICABLE que `domain/` no importe de
> `application/`, `infrastructure/` ni libs de UI/persistencia, y que `application/` no importe de
> `infrastructure/`. EN: Boundaries enforced by ESLint, not aspirational.

---

## 2. Capa domain / Domain layer

> ES: Núcleo puro. Sin excepciones para flujo de validación: se usa `Result`. Las excepciones se
> reservan para errores de programación (invariantes rotas por bug), no para input inválido.
> EN: Pure core. No exceptions for validation flow — use `Result`. Exceptions only for bugs.

### 2.1 `Result<T, E>` — sin excepciones para validación / no exceptions for validation

```ts
// ES: Resultado explícito. ok=true => value; ok=false => error. Sin throw en validación.
// EN: Explicit result. No throw for validation.
export type Result<T, E> =
  | { readonly ok: true;  readonly value: T }
  | { readonly ok: false; readonly error: E };

export const ok  = <T>(value: T): Result<T, never> => ({ ok: true, value });
export const err = <E>(error: E): Result<never, E> => ({ ok: false, error });
```

### 2.2 Errores de dominio / Domain errors (`errors.ts`)

```ts
// ES: Unión cerrada y discriminada de errores de validación. Sin PII en el mensaje.
// EN: Closed, discriminated union of validation errors. No PII in messages.
export type DomainError =
  | { kind: 'AMOUNT_NOT_POSITIVE' }      // BR-A1  (AC-08)
  | { kind: 'AMOUNT_TOO_MANY_DECIMALS' } // BR-A2  (AC-09)
  | { kind: 'AMOUNT_EXCEEDS_CAP' }       // BR-A3  (AC-10)
  | { kind: 'AMOUNT_UNPARSEABLE' }       // BR-A4  (AC-11)
  | { kind: 'CURRENCY_NOT_SUPPORTED' };  // BR-C1/BR-C2 (AC-13)
```

### 2.3 VO `Currency` (`currency.ts`) — ISO 4217 whitelist / closed selection

```ts
// ES: Selección cerrada curada (subconjunto concreto lo fija rmv-data, RS2/D6).
// EN: Curated closed selection (concrete subset fixed by rmv-data).
export const SUPPORTED_CURRENCIES = ['COP', 'USD', 'EUR'] as const; // semilla / seed — rmv-data amplía
export type CurrencyCode = typeof SUPPORTED_CURRENCIES[number];

export class Currency {
  private constructor(public readonly code: CurrencyCode) {}
  // ES: Factory validante contra la whitelist. EN: Validating factory against whitelist.
  static create(raw: string): Result<Currency, DomainError>;
  equals(other: Currency): boolean;
}
```

> ES: La whitelist es **dato canónico**, no el símbolo (BR-C5/Q5). La cantidad de decimales por
> moneda (RS1/D2) se trata uniforme a 2 decimales en `ant-01`; el VO deja `code` listo para que
> `rmv-data` adjunte metadatos de minorUnit por moneda en un slice futuro sin romper el dominio.
> EN: Code is canonical, not symbol. Per-currency minor unit deferred; uniform 2 decimals for now.

### 2.4 VO `Money` (`money.ts`) — entero menor-unidad / integer minor unit

```ts
// ES: Dinero EXACTO. Almacena enteros (céntimos). NUNCA float. Sin aritmética en ant-01
//     (solo set/read), pero el VO ya garantiza la invariante para ant-02..06.
// EN: Exact money. Stores integer minor units. NEVER float.
export const MONEY_DECIMALS = 2 as const;                 // BR-A2 — 2 decimales fijos
export const MONEY_MAX_MINOR = 99_999_999_999 as const;   // BR-A3 — 999_999_999.99 en céntimos

export class Money {
  private constructor(
    public readonly amountMinor: number,   // ES: entero >0 en menor unidad / positive integer minor unit
    public readonly currency: Currency,
  ) {}

  // ES: Factory desde menor-unidad ya canónica (entero). Valida >0, tope, integralidad.
  // EN: Factory from already-canonical integer minor unit. Validates >0, cap, integer-ness.
  static fromMinor(amountMinor: number, currency: Currency): Result<Money, DomainError>;

  // ES: Factory locale-aware: parsea texto del usuario → canónico → fromMinor.
  //     Único punto que toca locale dentro del borde de dominio (parser dedicado, §2.5).
  // EN: Locale-aware factory: parse user text → canonical → fromMinor.
  static fromInput(raw: string, currency: Currency, locale: string): Result<Money, DomainError>;

  equals(other: Money): boolean;          // ES: igualdad por valor / value equality
  // ES: NO expone toFloat(); formateo es de presentación (Intl), fuera del dominio.
  // EN: No toFloat(); formatting is a presentation concern (Intl), outside the domain.
}
```

**Invariantes garantizadas por la factory / Invariants enforced by the factory:**
- `amountMinor` es entero (`Number.isInteger`) — AC-12 (sin float binario).
- `amountMinor > 0` — AC-08 (BR-A1).
- `amountMinor <= MONEY_MAX_MINOR` — AC-10 (BR-A3).
- `> 2` decimales en el input → `AMOUNT_TOO_MANY_DECIMALS` — AC-09 (regla determinista: rechaza, no trunca silencioso).

### 2.5 `amount-parser.ts` — parseo locale-aware normalizado / locale-aware normalized parse

```ts
// ES: Normaliza "600.000,50" (es-CO) y "600,000.50" (en-US) al MISMO canónico en menor-unidad.
//     Determinista: mismo input + mismo locale ⇒ mismo entero. Rechaza no-numérico / >2 dec.
// EN: Normalizes locale-formatted text to the SAME canonical minor-unit integer. Deterministic.
export function parseAmountToMinor(
  raw: string,
  locale: string,
): Result<number, DomainError>; // value = entero menor-unidad / minor-unit integer
```

> ES: El parser separa **separador decimal vs miles** según el locale (sin `parseFloat`, que
> introduciría float). Estrategia: derivar separadores con `Intl.NumberFormat(locale).formatToParts`,
> limpiar miles, validar a ≤2 decimales, escalar ×100 a entero. Sin floats intermedios para el
> valor canónico. EN: Derive separators via Intl parts; strip grouping; validate ≤2 decimals; scale to integer. AC-11.

### 2.6 Entidad/agregado `Budget` (`budget.ts`) y estado (`budget-state.ts`)

```ts
// ES: Agregado raíz del presupuesto. Inmutable: editar/cambiar moneda devuelven NUEVO Budget.
// EN: Budget aggregate root. Immutable: edits return a NEW Budget.
export class Budget {
  private constructor(public readonly money: Money) {}

  static set(money: Money): Budget;                 // ES: crea presupuesto / create (AC-01)
  edit(newMoney: Money): Budget;                     // ES: reemplaza monto+moneda / replace (AC-03)
  // ES: Reetiqueta moneda CONSERVANDO el monto numérico (céntimos). Sin reconversión (Q2/BR-C3).
  // EN: Relabels currency keeping numeric amountMinor. No FX reconversion. (AC-07)
  relabelCurrency(newCurrency: Currency): Budget;
}

// ES: Estado del slice. "sin-presupuesto" como null-object explícito (no null disperso).
// EN: Slice state. "no-budget" as explicit null-object.
export type BudgetState =
  | { kind: 'no-budget' }                            // BR-S1 / AC-04
  | { kind: 'with-budget'; budget: Budget };

export const NO_BUDGET: BudgetState = { kind: 'no-budget' };
export const withBudget = (b: Budget): BudgetState => ({ kind: 'with-budget', budget: b });
```

> ES: `relabelCurrency` opera sobre `amountMinor` sin tocar el número → garantiza AC-07 a nivel de
> dominio, independiente del adaptador. EN: Relabel preserves amountMinor → AC-07 guaranteed in domain.

---

## 3. Capa application / Application layer

> ES: Casos de uso finos. Orquestan dominio + puerto. Devuelven `Result` (validación) o el estado.
> No conocen SQLite. El manejo de "sin presupuesto" es explícito vía `BudgetState` (null-object).
> EN: Thin use cases over domain + port. Return Result/state. SQLite-agnostic.

### 3.1 Puerto `BudgetRepository` (`ports/budget-repository.ts`) — CONTRATO

```ts
// ES: Puerto de salida. La aplicación depende de ESTA interfaz, no de SQLite.
//     load() devuelve BudgetState: "no-budget" cuando no hay dato O cuando la lectura es defensiva
//     (ausente/corrupto/versión desconocida) — el adaptador degrada, nunca lanza por dato malo.
// EN: Outbound port. load() returns BudgetState; "no-budget" on missing OR defensive read.
export interface BudgetRepository {
  // ES: Persiste el presupuesto vigente (reemplaza). EN: Persist current budget (replace).
  save(budget: Budget): Promise<void>;          // AC-01, AC-03, AC-05
  // ES: Rehidrata. Lectura DEFENSIVA: degrada a "no-budget" sin crashear. EN: Defensive rehydrate.
  load(): Promise<BudgetState>;                 // AC-02, AC-14
  // ES: Resetea a "sin-presupuesto" de forma persistente. EN: Persistent reset.
  clear(): Promise<void>;                        // AC-06
}
```

**Contrato del puerto / Port contract (obligaciones del adaptador / adapter obligations):**
1. `save(b)` reemplaza el presupuesto vigente; tras `save` un `load` devuelve un `Budget` **igual por valor** (round-trip exacto del `amountMinor` y `code`). — AC-02/AC-03/AC-05.
2. `load()` **NUNCA lanza** por dato ausente, corrupto o de versión desconocida → devuelve `NO_BUDGET`. Solo puede rechazar (Promise reject) ante fallo de infraestructura irrecuperable (p. ej. DB inaccesible), no ante dato malo. — AC-14.
3. `clear()` deja el store en un estado que `load` interpreta como `NO_BUDGET`, y persiste entre sesiones. — AC-06.
4. El adaptador persiste **solo** `amountMinor` (INTEGER) + `currencyCode` (TEXT) + `schemaVersion` (INTEGER). Sin símbolo, sin derivados, sin logs del monto. — AC-15/AC-16 (BR-P2/P3/P5).
5. Storage **privado** de la app (sandbox SO; SQLite en directorio privado de `expo-sqlite`). — AC-16 (BR-P1).

> ES: El **formato exacto** del registro (nombres de columna/tabla, DDL, estrategia de upsert,
> migraciones) lo detalla **rmv-data** en su artefacto; este puerto fija el contrato semántico.
> EN: Exact record format owned by rmv-data; this port fixes the semantic contract.

### 3.2 Casos de uso / Use cases

```ts
// SetBudget — fijar por primera vez (o sobre-escribir). AC-01.
export class SetBudget {
  constructor(private readonly repo: BudgetRepository) {}
  // ES: Valida (Money.fromInput) y persiste. Devuelve el Budget o el DomainError; nunca persiste inválido.
  // EN: Validate + persist. Returns Budget or DomainError; never persists invalid (BR-A5).
  execute(input: { rawAmount: string; currencyRaw: string; locale: string }):
    Promise<Result<Budget, DomainError>>;
}

// EditBudget — editar el vigente. AC-03/AC-05. Si no hay vigente, se comporta como SetBudget (crea).
export class EditBudget {
  constructor(private readonly repo: BudgetRepository) {}
  execute(input: { rawAmount: string; currencyRaw: string; locale: string }):
    Promise<Result<Budget, DomainError>>;
}

// GetBudget — leer/rehidratar. AC-02/AC-04/AC-14. Nunca lanza por dato malo (delega en load defensivo).
export class GetBudget {
  constructor(private readonly repo: BudgetRepository) {}
  execute(): Promise<BudgetState>;     // ES: NO_BUDGET o with-budget / no-budget or with-budget
}

// ClearBudget — reset confirmado a "sin-presupuesto". AC-06.
export class ClearBudget {
  constructor(private readonly repo: BudgetRepository) {}
  // ES: La CONFIRMACIÓN del usuario (Q6/BR-S1) es responsabilidad de la capa UI (diferida);
  //     el caso de uso asume intención ya confirmada. EN: User confirmation is a UI concern (deferred).
  execute(): Promise<void>;
}
```

> ES: **Cambio de moneda** (AC-07) en `ant-01` se ejerce vía `EditBudget` con misma cifra + moneda
> distinta; el dominio (`relabelCurrency`/igual `amountMinor`) garantiza no-reconversión. Un caso de
> uso `ChangeCurrency` dedicado es refinamiento opcional cuando exista UI. EN: Currency change via
> EditBudget; domain guarantees no FX reconversion.

---

## 4. Capa infrastructure / Infrastructure layer

### 4.1 `InMemoryBudgetRepository` (fake para tests / test fake)

```ts
// ES: Fake en memoria que CUMPLE el contrato del puerto (round-trip, clear, load defensivo).
//     Permite ≥80% de cobertura del dominio/aplicación sin tocar disco ni device.
// EN: In-memory fake honoring the port contract. Enables coverage without disk/device.
export class InMemoryBudgetRepository implements BudgetRepository {
  // ES: Helpers de test para simular corrupción/ausencia/versión desconocida (AC-14/AC-15).
  // EN: Test helpers to simulate corrupt/missing/unknown-version records.
  seedRaw(record: unknown): void;     // ES: inyecta dato crudo posiblemente inválido / inject raw
  seedUnknownVersion(): void;
  corrupt(): void;
  save(budget: Budget): Promise<void>;
  load(): Promise<BudgetState>;
  clear(): Promise<void>;
}
```

### 4.2 `SqliteBudgetRepository` (adaptador prod / prod adapter) — CONTRATO

```ts
// ES: Adaptador SQLite (expo-sqlite en prod). Implementa el puerto; único lugar con SQL.
//     Se prueba APARTE (test de adaptador con SQLite real/em memoria SQLite), NO en los tests de dominio.
// EN: SQLite adapter (expo-sqlite). Implements the port; the only SQL-aware place. Tested separately.
export class SqliteBudgetRepository implements BudgetRepository {
  // ES: Recibe una conexión/abstracción de DB inyectada (testeable). EN: Injected DB handle.
  constructor(private readonly db: SqliteDatabase);

  save(budget: Budget): Promise<void>;   // ES: upsert single-row + schemaVersion / upsert
  load(): Promise<BudgetState>;          // ES: lee + valida versión → mapea o NO_BUDGET defensivo
  clear(): Promise<void>;                // ES: borra la fila / delete row
}
```

**Lectura defensiva + default seguro + `schemaVersion` / Defensive read + safe default + schemaVersion:**

```ts
// ES: Versión de esquema del registro persistido (BR-P3). Owner del valor concreto: rmv-data.
// EN: Persisted schema version (BR-P3). Concrete value owned by rmv-data.
export const BUDGET_SCHEMA_VERSION = 1 as const;

// ES: DTO persistido — forma del registro. El DDL/columnas exactas las define rmv-data.
// EN: Persisted DTO — record shape. Exact DDL/columns defined by rmv-data.
export interface BudgetRecord {
  schemaVersion: number;   // AC-15
  amountMinor: number;     // INTEGER, entero menor-unidad / integer minor unit
  currencyCode: string;    // TEXT, ISO 4217
}

// ES: Mapeo defensivo record -> dominio. Valida versión, integralidad, moneda whitelist, monto válido.
//     CUALQUIER fallo => NO_BUDGET (sin throw). EN: Defensive mapping; any failure => NO_BUDGET.
export function recordToState(raw: unknown): BudgetState;     // AC-14/AC-15
export function budgetToRecord(b: Budget): BudgetRecord;      // AC-16 (solo campos mínimos)
```

> ES: `recordToState` es el guardián de AC-14: si `raw` no es objeto, le falta versión, la versión
> no es `BUDGET_SCHEMA_VERSION`, el `amountMinor` no es entero positivo ≤tope, o la moneda no está en
> la whitelist ⇒ devuelve `NO_BUDGET`. Reusa las factories de dominio (`Money.fromMinor`,
> `Currency.create`) para no duplicar reglas. EN: recordToState reuses domain factories; any failure → NO_BUDGET.

---

## 5. Composition root (`composition/compose.ts`)

```ts
// ES: Ensamblado para Node (tests/CLI de smoke). Inyecta el adaptador concreto en los casos de uso.
//     La UI (diferida) tendrá su propio root que inyecta SqliteBudgetRepository con expo-sqlite.
// EN: Node assembly (tests/smoke CLI). Wires the concrete adapter into use cases.
export interface BudgetApp {
  setBudget: SetBudget;
  editBudget: EditBudget;
  getBudget: GetBudget;
  clearBudget: ClearBudget;
}

// ES: Para tests/CLI: por defecto fake en memoria; opcionalmente SQLite real para el adaptador.
// EN: Default in-memory fake; optional real SQLite for adapter tests.
export function composeBudgetApp(repo: BudgetRepository): BudgetApp;
```

> ES: **CLI de smoke** (`cli/smoke.ts`) para el UAT en vivo de `ant-01` sin RN: secuencia set → read →
> edit → reabrir-simulado (nueva instancia de repo sobre el mismo store SQLite) → clear → verificar
> persistencia. Cumple "ejecutable en Node" del gate de stack. EN: Smoke CLI exercises set/read/edit/reopen/clear.

---

## 6. Diagrama de dependencias por capa / Layered dependency diagram

```mermaid
flowchart TD
    subgraph UI["UI (React Native) — DIFERIDA / DEFERRED"]
        RN[Screens / Zustand store]
    end
    subgraph APP["application (TS puro / pure TS)"]
        UC["SetBudget / EditBudget / GetBudget / ClearBudget"]
        PORT["BudgetRepository (port / interface)"]
    end
    subgraph DOM["domain (TS puro / pure TS — sin deps externas)"]
        M[Money VO]
        C[Currency VO]
        B[Budget aggregate]
        S[BudgetState / Result / DomainError]
        P[amount-parser]
    end
    subgraph INFRA["infrastructure"]
        MEM[InMemoryBudgetRepository]
        SQL[SqliteBudgetRepository -> expo-sqlite]
        MAP[BudgetRecord + mapper]
    end
    ROOT["composition root (Node / CLI smoke)"]

    RN --> UC
    UC --> PORT
    UC --> M & C & B & S
    M --> C
    M --> P
    B --> M
    MEM -.implements.-> PORT
    SQL -.implements.-> PORT
    SQL --> MAP
    MAP --> M & C & B & S
    ROOT --> UC
    ROOT --> MEM
    ROOT --> SQL

    classDef domain fill:#1b5e20,color:#fff;
    class M,C,B,S,P domain;
```

> ES: **Clave:** las flechas de `domain` NO salen del subgrafo `DOM` (no hay arista domain→infra ni
> domain→UI). `infrastructure` depende del puerto (línea punteada `implements`) y del dominio para
> mapear, nunca al revés. El dominio NO conoce SQLite ni React Native. EN: No arrow leaves the domain;
> domain knows neither SQLite nor RN. Dependency rule holds.

---

## 7. Mapa AC → componente → prueba / AC → component → test traceability

> ES: 16/16 AC mapeados. La prueba la deriva `rmv-testing`; aquí se fija DÓNDE vive la garantía y el
> NIVEL de prueba. EN: 16/16 ACs mapped; test owner is rmv-testing.

| AC | Regla | Componente que lo garantiza / Guaranteeing component | Nivel de prueba / Test level |
|----|-------|------------------------------------------------------|------------------------------|
| AC-01 | BR-A1/BR-C1 | `SetBudget` + `Money.fromInput` + `Currency.create` + `repo.save` | use-case (fake repo) |
| AC-02 | BR-P1/P6 | Contrato `save`→`load` round-trip; `recordToState`/mapper | adapter contract (fake + SQLite) |
| AC-03 | BR-P6/A1 | `EditBudget` + `Budget.edit` + `repo.save` | use-case |
| AC-04 | BR-S2 | `GetBudget`→`NO_BUDGET`; `BudgetState.no-budget` | use-case (store vacío) |
| AC-05 | BR-P6 | `EditBudget`+`save`; re-`load` tras nueva instancia de repo | adapter contract |
| AC-06 | Q6/BR-S1 | `ClearBudget`+`repo.clear`; `load`→`NO_BUDGET` persistente | use-case + adapter |
| AC-07 | Q2/BR-C3 | `Budget.relabelCurrency` (conserva `amountMinor`) vía `EditBudget` | domain unit + use-case |
| AC-08 | BR-A1/A5 | `Money.fromMinor`/`fromInput` → `AMOUNT_NOT_POSITIVE`; no `save` | domain unit |
| AC-09 | BR-A2 | `parseAmountToMinor`/`Money` → `AMOUNT_TOO_MANY_DECIMALS` (determinista) | domain unit |
| AC-10 | BR-A3 | `Money` factory → `AMOUNT_EXCEEDS_CAP` (`MONEY_MAX_MINOR`) | domain unit |
| AC-11 | BR-A4 | `parseAmountToMinor` (es-CO y en-US → mismo canónico) | domain unit (table-driven) |
| AC-12 | BR-A2 | `Money.amountMinor` entero (`Number.isInteger`); sin float | domain unit (0.1+0.2 ⇒ 30) |
| AC-13 | BR-C1/C2 | `Currency.create` whitelist → `CURRENCY_NOT_SUPPORTED` | domain unit |
| AC-14 | BR-P4 | `recordToState`/`load` defensivo → `NO_BUDGET` sin throw | adapter unit (raw/corrupt/unknown-version) |
| AC-15 | BR-P3 | `BUDGET_SCHEMA_VERSION` en `BudgetRecord`; validación en `recordToState` | adapter unit |
| AC-16 | BR-P1/P2/P5 | `budgetToRecord` (solo 3 campos); storage privado; sin log de monto | adapter unit + review |

**Cobertura / Coverage:** AC-08..AC-13 (lógica de negocio pura) son objetivo directo del ≥80% en
`domain/`; corren en Node sin device (Vitest, ADR-005). AC-14..AC-16 viven en el adaptador y se
prueban aparte del dominio.

---

## 8. Coordinación con rmv-data / Hand-off to rmv-data

ES: Este diseño le **entrega** a `rmv-data`: (a) el DTO `BudgetRecord` (3 campos) como contrato de
forma; (b) `BUDGET_SCHEMA_VERSION` como ancla de versionado; (c) la obligación de single-row /
reemplazo. `rmv-data` **define**: DDL exacto (tabla/columnas/tipos SQLite), estrategia de upsert,
política de migración entre versiones de esquema, y subconjunto concreto de la whitelist ISO 4217
(RS2/D6) y minorUnit por moneda (RS1/D2, diferido). / EN: Hand to rmv-data: record DTO, schema
version anchor, single-row obligation. rmv-data owns DDL, upsert, migration, currency subset.

---

## 9. Riesgos de diseño / Design risks

| # | Riesgo / Risk | Mitigación / Mitigation |
|:-:|---|---|
| D-R1 | Parser locale-aware mal derivado (separadores) produce canónico erróneo (AC-11) | `formatToParts` para derivar separadores; suite table-driven es-CO/en-US; sin `parseFloat` |
| D-R2 | `recordToState` que olvida un caso de corrupción → crash en rehidratación (AC-14) | Reusar factories de dominio; tests de raw/corrupt/unknown-version; default `NO_BUDGET` |
| D-R3 | Fuga de límites: alguien importa `expo-sqlite` en `domain/` | `eslint-plugin-boundaries` (ADR-007) como gate verificable |
| D-R4 | Round-trip SQLite pierde precisión si `amountMinor` se guarda como REAL | Columna INTEGER estricta; test de adaptador con tope `MONEY_MAX_MINOR` |
| D-R5 | minorUnit por moneda (JPY/COP sin centavos) tratada uniforme (RS1) | Diferido; `Currency.code` listo para metadata por moneda sin tocar dominio |
| D-R6 | `EditBudget` sobre store vacío: ¿error o crea? | Decisión de diseño: se comporta como `SetBudget` (crea), documentado en §3.2 |

---

## 10. Estado / Status

**DESIGNED — listo para fase Tasks / Apply.** Pendiente: artefacto de `rmv-data` (formato de
registro) y plan de `rmv-testing` (deriva de §7). Sin código en este artefacto. / DESIGNED — ready
for Tasks/Apply. Pending rmv-data record format + rmv-testing plan.
