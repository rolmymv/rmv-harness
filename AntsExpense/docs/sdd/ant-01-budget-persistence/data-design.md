<!--
ES: Artefacto de la fase DESIGN (rmv-data) para el slice ant-01-budget-persistence.
    Define el FORMATO DEL REGISTRO PERSISTIDO (esquema SQLite del presupuesto), la
    integridad/rehidratación, los reportes/analítica que estos datos habilitan y los KPIs del MVP.
    NO define el dominio ni el puerto (eso es rmv-architect); NO implementa código.
EN: DESIGN-phase artifact (rmv-data) for slice ant-01-budget-persistence.
    Defines the PERSISTED RECORD FORMAT (SQLite budget schema), integrity/rehydration, the
    reports/analytics these data enable and the MVP KPIs. Does NOT define domain/port; no code.
Topic-key engram / engram topic-key: rmv/antsexpenses/ant-01-budget-persistence/data-design
-->

# Data Design — `ant-01-budget-persistence`

> ES: El presupuesto es el **denominador** del "% consumido" (DoD) y la primera escritura del motor
> de persistencia local que reusarán `ant-02..06`. Este documento fija el **formato del registro
> persistido** (esquema SQLite), su integridad/rehidratación, y la **analítica forward** que el
> registro debe habilitar sin rediseño.
> EN: The budget is the **denominator** of the consumption % (DoD) and the first write of the local
> persistence engine reused by `ant-02..06`. This doc fixes the **persisted record format** (SQLite
> schema), its integrity/rehydration, and the **forward analytics** the record must enable without redesign.

> ES: **Alineación de stack (APROBADO):** SQLite local vía `expo-sqlite` tras el puerto
> `BudgetRepository`; dinero como **entero en menor unidad (céntimos)**; moneda como **código ISO 4217**;
> **sin cifrado en reposo** en el MVP (ratificado por `rmv-security` en threat-model). El dominio define
> el VO `Money`/`Budget`; aquí se detalla SOLO el registro persistido y la analítica.
> EN: **Stack alignment (APPROVED):** local SQLite via `expo-sqlite` behind `BudgetRepository`; money as
> **integer minor unit (cents)**; currency as **ISO 4217 code**; **no at-rest encryption** in the MVP.
> Domain owns the `Money`/`Budget` VO; here we detail ONLY the persisted record and analytics.

---

## 1. Esquema de persistencia SQLite / SQLite persistence schema

### 1.1 Tabla `budget` (singleton — ver §2) / `budget` table (singleton — see §2)

```sql
-- ES: Presupuesto mensual general (valor único, sin historial). Fila única forzada por CHECK id=1.
-- EN: Monthly general budget (single value, no history). Single row enforced by CHECK id=1.
CREATE TABLE IF NOT EXISTS budget (
  -- ES: Clave fija = 1 → garantiza fila única (singleton) sin tabla de configuración aparte.
  -- EN: Fixed key = 1 → guarantees a single row (singleton) without a separate config table.
  id              INTEGER PRIMARY KEY CHECK (id = 1),

  -- ES: Monto en MENOR UNIDAD (céntimos) como entero. NUNCA float. > 0 y <= tope (BR-A1, BR-A3, C1).
  -- EN: Amount in MINOR UNIT (cents) as integer. NEVER float. > 0 and <= cap (BR-A1, BR-A3, C1).
  amount_minor    INTEGER NOT NULL CHECK (amount_minor > 0 AND amount_minor <= 99999999999),

  -- ES: Código ISO 4217 (3 letras MAYÚSCULAS). Selección cerrada; texto libre inválido (BR-C1/2, C2).
  -- EN: ISO 4217 code (3 UPPERCASE letters). Closed selection; free text invalid (BR-C1/2, C2).
  currency_code   TEXT NOT NULL CHECK (length(currency_code) = 3 AND currency_code = upper(currency_code)),

  -- ES: Exponente de menor unidad de la moneda al persistir (p. ej. 2 para USD/COP, 0 para JPY).
  --     Congela cómo interpretar amount_minor aunque cambie la tabla curada en el futuro (RS1).
  -- EN: Currency minor-unit exponent at persist time (e.g. 2 for USD/COP, 0 for JPY). Freezes how to
  --     interpret amount_minor even if the curated table changes later (RS1).
  minor_unit      INTEGER NOT NULL DEFAULT 2 CHECK (minor_unit >= 0 AND minor_unit <= 4),

  -- ES: Timestamps en epoch ms UTC (enteros: aritmética exacta, locale-independiente, ordenables).
  -- EN: Timestamps in epoch ms UTC (integers: exact arithmetic, locale-independent, sortable).
  created_at      INTEGER NOT NULL,
  updated_at      INTEGER NOT NULL CHECK (updated_at >= created_at)
);
```

### 1.2 Versión de esquema / Schema version

```sql
-- ES: Versión del esquema del registro persistido. PRAGMA nativo de SQLite: 0 = DB recién creada.
--     Se usa como gate de migración y de rehidratación defensiva (BR-P3, AC-15, C3).
-- EN: Persisted-record schema version. Native SQLite PRAGMA: 0 = freshly created DB.
--     Used as the migration and defensive-rehydration gate (BR-P3, AC-15, C3).
PRAGMA user_version;            -- lectura / read
PRAGMA user_version = 1;        -- set tras aplicar la migración v1 / set after applying migration v1
```

> ES: **Decisión D-VER:** la versión vive en `PRAGMA user_version` (entero a nivel de base de datos),
> NO en una columna por fila. Motivo: la versión es del **esquema completo**, no del dato; `expo-sqlite`
> la expone nativamente; evita duplicar el número en cada tabla de `ant-02..06`. El registro de
> presupuesto NO necesita su propia columna de versión porque comparte el `user_version` de la DB.
> EN: **D-VER:** version lives in `PRAGMA user_version` (DB-level integer), NOT a per-row column. Reason:
> version is for the **whole schema**, not the row; `expo-sqlite` exposes it natively; avoids duplicating
> the number across `ant-02..06` tables. The budget record needs no own version column.

### 1.3 Resumen de columnas / Column summary

| Columna / Column | Tipo / Type | Semántica / Semantics | Constraint |
|---|---|---|---|
| `id` | INTEGER PK | Singleton lock | `CHECK (id = 1)` |
| `amount_minor` | INTEGER | Monto en céntimos (menor unidad) | `> 0 AND <= 99999999999` |
| `currency_code` | TEXT | ISO 4217 (3 letras MAYÚS) | `length=3 AND = upper(...)` |
| `minor_unit` | INTEGER | Exponente de menor unidad de la moneda | `>= 0 AND <= 4`, default 2 |
| `created_at` | INTEGER | Epoch ms UTC de creación | `NOT NULL` |
| `updated_at` | INTEGER | Epoch ms UTC de última edición | `>= created_at` |

> ES: **Tope a nivel persistencia:** `999.999.999,99` (BR-A3) = `99.999.999.999` céntimos con
> `minor_unit=2`. Cabe holgado en INTEGER de SQLite (64-bit). El CHECK del esquema es la **última
> línea de defensa**; la validación primaria vive en el dominio (VO `Money`/`Budget`).
> EN: **Persistence-level cap:** `999,999,999.99` (BR-A3) = `99,999,999,999` cents at `minor_unit=2`.
> Fits comfortably in SQLite 64-bit INTEGER. The schema CHECK is the **last line of defense**; primary
> validation lives in the domain.

### 1.4 Estrategia de migración v1 → ant-02..06 / Migration strategy

> ES: Migración **versionada, idempotente, hacia adelante**, ejecutada por el adaptador SQLite al abrir
> la DB, dentro de **una transacción por versión**. Patrón: `switch (user_version)` que aplica los pasos
> faltantes en orden y sube `user_version` al final de cada paso. El puerto `BudgetRepository` aísla al
> dominio del SQL de migración.
> EN: **Versioned, idempotent, forward-only** migration run by the SQLite adapter on open, **one
> transaction per version**. Pattern: `switch (user_version)` applying missing steps in order, bumping
> `user_version` after each. The port isolates the domain from migration SQL.

| Versión / Version | Slice | Cambio de esquema / Schema change | Compatibilidad con `budget` |
|:-:|---|---|---|
| **v1** | `ant-01` | `CREATE TABLE budget` (singleton). | — (base) |
| v2 | `ant-02` | `CREATE TABLE category (...)` (id, name, archived, timestamps). | Aditivo; `budget` intacta. |
| v3 | `ant-03` | `CREATE TABLE expense (id, amount_minor, currency_code, category_id FK, note, occurred_at, created_at)`. | Aditivo; FK a `category`. |
| v4 | `ant-04` | (Sin DDL nuevo) — consumo se calcula con `budget` + `SUM(expense)`. Posible índice. | Solo lectura sobre `budget`. |
| v5 | `ant-05` | Índice `expense(category_id, occurred_at)` para distribución. | No toca `budget`. |
| v6 | `ant-06` | Índice `expense(occurred_at DESC)` para listado reciente. | No toca `budget`. |

> ES: **Regla dura de migración (DoD "datos sobreviven"):** toda migración es **aditiva** sobre `budget`;
> nunca se hace `DROP`/rename destructivo de columnas con datos sin un paso de copia. Cada migración se
> testea con un fixture de DB de la versión anterior (round-trip). Una migración fallida hace **rollback**
> de su transacción y deja `user_version` sin avanzar (la app degrada a "sin presupuesto" si el registro
> queda ilegible, §4).
> EN: **Hard migration rule (DoD "data survives"):** every migration is **additive** on `budget`; no
> destructive `DROP`/rename without a copy step. Each migration tested with a prior-version DB fixture
> (round-trip). A failed migration rolls back its transaction and leaves `user_version` un-bumped.

---

## 2. Decisión single-row vs tabla con historial / Single-row vs history table

> ES: **DECISIÓN: fila única (singleton), reforzada por `id INTEGER PRIMARY KEY CHECK (id = 1)`.**
> EN: **DECISION: single row (singleton), enforced by `id INTEGER PRIMARY KEY CHECK (id = 1)`.**

**Motivo / Rationale:**
- ES: La spec resuelve **Q1 = valor único persistente** (no rollover, no reinicio mensual). El presupuesto
  es **un solo valor vigente** que se reemplaza al editar (BR-P6: "editar reemplaza, no acumula histórico").
  Un historial no aporta a ningún AC ni al DoD de este slice y violaría la **minimización de datos** (C5/R7).
  EN: Spec resolves **Q1 = single persistent value** (no rollover/monthly reset). The budget is **one
  current value** replaced on edit (BR-P6). History serves no AC/DoD here and breaks data minimization.
- ES: El singleton hace que la **rehidratación sea trivial y determinista**: `SELECT ... WHERE id = 1`
  devuelve 0 o 1 filas → mapea limpio a los estados `sin-presupuesto` / `con-presupuesto` (BR-S1).
  EN: The singleton makes rehydration trivial: `WHERE id = 1` returns 0 or 1 rows → clean mapping to the
  two states (BR-S1).
- ES: El **reset (Q6, AC-06)** es `DELETE FROM budget WHERE id = 1` (o `UPDATE` a estado base): transición
  explícita y confirmada a `sin-presupuesto`, sin ambigüedad de "qué fila es la vigente".
  EN: **Reset (Q6, AC-06)** is `DELETE ... WHERE id = 1`: explicit, confirmed transition to `no-budget`.
- ES: `CHECK (id = 1)` hace **imposible por construcción** tener dos presupuestos → no existe el bug de
  "dos filas vigentes" que sí tendría una tabla append-only sin disciplina de "fila activa".
  EN: `CHECK (id = 1)` makes two budgets **structurally impossible** → no "two active rows" bug.

**Cómo escala sin rediseño / Forward path without redesign:**
- ES: Si v2 (futuro, OUT del MVP) introdujera **rollover mensual o presupuesto por categoría**, NO se
  rompe el singleton: se crea una tabla nueva (`budget_period(period, amount_minor, ...)` o
  `category_budget(...)`) y `budget` queda como "presupuesto general por defecto". Es una **migración
  aditiva**, alineada con §1.4. La elección singleton de hoy no cierra esa puerta.
  EN: If a future v2 adds monthly rollover or per-category budget, the singleton is NOT broken: add a new
  table and keep `budget` as the default general budget — an additive migration.

---

## 3. Reportes/analítica que ESTOS datos habilitan / Reports & analytics these data enable

> ES: Mirada **forward** (DoD + slices futuros). El presupuesto es **operacional** (lectura en tiempo
> real, una fila); la analítica de consumo/distribución es **operacional sobre datos vivos** (no batch,
> volumen pequeño en el dispositivo). Cada reporte se justifica contra un objetivo del Charter.
> EN: **Forward** view. The budget is **operational** (real-time, one row); consumption/distribution
> analytics are operational over live on-device data. Each report maps to a Charter goal.

| Reporte / Report | Slice | Propósito (Charter) | Cálculo / Calculation | Qué exige al registro de presupuesto / Requirement on budget record |
|---|---|---|---|---|
| **Consumo vs presupuesto (% consumido)** | `ant-04` | "% consumido en tiempo real" (DoD núcleo) | `pct = SUM(expense.amount_minor) / budget.amount_minor * 100`, ambos en céntimos de la **misma moneda** | `amount_minor` (denominador) > 0 garantizado por CHECK → **sin división por cero**; `currency_code` + `minor_unit` para asegurar misma base monetaria que los gastos |
| **Saldo restante** | `ant-04` | Cuánto queda del presupuesto | `remaining = budget.amount_minor - SUM(expense.amount_minor)` (puede ser negativo = sobregiro) | Mismo registro; aritmética **entera exacta** (sin float) |
| **Distribución por categoría** | `ant-05` | "entender en qué categorías gasta más" | `SUM(expense.amount_minor) GROUP BY category_id`; cada porción `/ budget.amount_minor` para % del presupuesto | El presupuesto es el **denominador común** para expresar cada categoría como % del presupuesto, no solo % del gasto |
| **Listado reciente de gastos** | `ant-06` | "listado reciente en el dashboard" | `SELECT ... FROM expense ORDER BY occurred_at DESC LIMIT n` | No depende del registro de presupuesto (se incluye por completitud del dashboard) |

**Pre-requisitos del modelo de presupuesto para soportarlos sin rediseño / Prerequisites:**
1. ES: **Moneda y exponente persistidos** (`currency_code` + `minor_unit`): garantizan que el `SUM` de
   gastos y el presupuesto se comparen en la **misma base** (mismos céntimos). Si en el futuro un gasto
   llega en otra moneda, el reporte puede **detectarlo** (comparar `currency_code`) y degradar/avisar en
   vez de sumar peras con manzanas. / EN: Persisted currency + exponent guarantee budget and expense SUM
   share the same base; future cross-currency expenses are **detectable** rather than silently wrong.
2. ES: **Denominador siempre válido** (`amount_minor > 0` por CHECK + estado `sin-presupuesto` cuando no
   hay fila): el `%` de `ant-04`/`ant-05` nunca divide por cero ni por un valor inválido (AC-14).
   / EN: Always-valid denominator: % never divides by zero/invalid.
3. ES: **Aritmética entera** end-to-end: presupuesto y gastos en céntimos enteros → el `%` y el saldo son
   exactos y testeables (DoD ≥80%, AC-12). / EN: End-to-end integer arithmetic → exact, testable % and balance.
4. ES: **Ningún rediseño necesario** para `ant-04..06`: son **solo lecturas/agregaciones** sobre `budget`
   (1 fila) + `expense`; no requieren columnas nuevas en `budget`. / EN: No redesign needed; ant-04..06 are
   read-only aggregations over `budget` + `expense`.

> ES: **No se proponen métricas que exijan capturar datos de más** (minimización C5/R7). P. ej., NO se
> persiste histórico de cambios de presupuesto ni timestamps de consumo en el registro de presupuesto:
> el consumo se deriva de `expense` cuando exista. / EN: No metric requires extra data capture; consumption
> is derived from `expense`, not stored on the budget record.

---

## 4. Integridad y rehidratación / Integrity & defensive rehydration

> ES: El activo real es la **integridad** del registro (threat-model: R2 validación, R4 corrupción).
> La rehidratación es **defensiva por capas**: cualquier fallo degrada a `sin-presupuesto` sin crashear
> y sin exponer un `%` derivado de dato inválido (BR-P4, AC-14, AC-15, C3).
> EN: The real asset is record **integrity**. Rehydration is **layered-defensive**: any failure degrades
> to `no-budget` without crashing and without exposing a % from invalid data.

**Capas de defensa al rehidratar (en orden) / Defense layers on rehydrate (in order):**

| # | Chequeo / Check | Acción si falla / On failure |
|:-:|---|---|
| L0 | ¿Abre la DB? (archivo ausente/ilegible/corrupto) | `sin-presupuesto`; opcionalmente recrear esquema vacío |
| L1 | `PRAGMA user_version` ∈ versiones soportadas (1..N). Versión **futura/desconocida** | `sin-presupuesto` (NO migrar hacia atrás, NO adivinar) — AC-15 |
| L2 | `SELECT * FROM budget WHERE id = 1` devuelve exactamente 1 fila | 0 filas ⇒ `sin-presupuesto` (estado base normal, NO error) |
| L3 | Constraints de columna se cumplen (`amount_minor > 0` y `<= tope`, `currency_code` 3-letras MAYÚS) | Fila inválida ⇒ `sin-presupuesto`; el dato corrupto NO se promueve a la UI |
| L4 | `currency_code` ∈ lista ISO 4217 curada (validación de dominio, no solo de esquema) | Moneda desconocida ⇒ `sin-presupuesto` (no se puede formatear/comparar con confianza) |
| L5 | Reconstrucción del VO `Money`/`Budget` en el dominio (último juez) | Excepción del VO ⇒ capturada por el adaptador ⇒ `sin-presupuesto` |

**Garantías / Guarantees:**
- ES: **Lectura parametrizada** siempre (`?` placeholders) — sin construir SQL por concatenación (R2/SQLi
  local). / EN: Always parameterized reads — no string-built SQL.
- ES: El adaptador **traduce todo fallo de L0–L5 a `Result`/estado seguro**; NO propaga excepciones crudas
  al dominio/UI (apoya "0 crashes happy-path"). / EN: Adapter maps all L0–L5 failures to a safe state.
- ES: **El monto NUNCA se escribe en logs ni telemetría** (BR-P5, R4-privacidad): los logs de error de
  rehidratación registran *qué capa falló*, no el valor. / EN: Amount never logged; only which layer failed.
- ES: **Sin cifrado en reposo** (MVP, ratificado): se confía en el sandbox del SO + `storage privado de
  la app`; el registro NO es world-readable ni externo (C4/AC-16). / EN: No at-rest encryption (MVP);
  rely on OS sandbox + app-private storage.
- ES: **Backups del SO (RS5/C5):** decisión = **permitir** el backup por defecto del SO en el MVP (dato de
  baja sensibilidad, sin PII fuerte); revisable si la sensibilidad sube. / EN: OS backup allowed by default
  in MVP (low-sensitivity data); revisitable.

---

## 5. KPIs / métricas del MVP derivadas del presupuesto / MVP KPIs derived from the budget

> ES: KPIs **derivables del registro de presupuesto** (solo, o como denominador). Cada uno se ata al DoD.
> Granularidad = en tiempo real sobre datos del dispositivo. / EN: KPIs derivable from the budget record
> (alone or as denominator), each tied to the DoD; real-time on-device granularity.

| KPI | Fórmula / Formula | Granularidad | Umbral/Uso / Threshold | Habilitado por / Enabled by |
|---|---|---|---|---|
| **% presupuesto consumido** | `SUM(expense.amount_minor) / budget.amount_minor * 100` | Tiempo real | Alertas visuales 80% / 100% (UX futura) | `amount_minor` > 0 (denominador) |
| **Saldo restante** | `budget.amount_minor - SUM(expense.amount_minor)` (céntimos) | Tiempo real | < 0 ⇒ sobregiro | Aritmética entera del registro |
| **% del presupuesto por categoría** | `SUM(expense WHERE category) / budget.amount_minor * 100` | Tiempo real | — | Presupuesto como denominador común |
| **¿Presupuesto configurado?** (activación) | `EXISTS(SELECT 1 FROM budget WHERE id=1)` (booleano) | Por sesión | Métrica de adopción del flujo base | Singleton (`id=1`) |
| **Días desde último cambio de presupuesto** | `(now - budget.updated_at) / 86_400_000` | Por sesión | Señal de presupuesto "envejecido" | `updated_at` (epoch ms) |
| **Supervivencia del dato** (DoD) | rehidrata idéntico tras cerrar/reabrir (round-trip OK) | Por arranque | 100% (DoD "datos sobreviven") | Esquema versionado + rehidratación L0–L5 |

> ES: Estos KPIs **NO requieren persistir nada adicional** en `budget` salvo lo ya definido en §1
> (`updated_at` y el singleton ya alcanzan). Cumple minimización de datos. / EN: These KPIs require **no
> extra persisted fields** beyond §1; data minimization holds.

---

## 6. Dependencias y handoff / Dependencies & handoff

| Rol / Role | Qué consume de este data-design / What it consumes |
|---|---|
| `rmv-architect` | Esquema SQLite (§1) + decisión singleton (§2) → contrato del adaptador `BudgetRepository`; mapeo VO `Money` ↔ `amount_minor`/`currency_code`/`minor_unit`. |
| `rmv-testing` | Capas de rehidratación L0–L5 (§4) + datos de prueba de la spec §6 → casos de migración/round-trip y degradación a `sin-presupuesto`. |
| `rmv-security` | §4 (parametrización, sin cifrado MVP, monto fuera de logs, backups) → cierre de R2/R4/R6 en el threat-model STRIDE. |
| `rmv-data` (futuro) | §3 reportes `ant-04..06` → modelo analítico cuando llegue `expense`. |

---

## 7. Riesgos / Risks

| # | Riesgo / Risk | Mitigación / Mitigation |
|:-:|---|---|
| D1 | Migración SQLite mal gestionada pierde el presupuesto (rompe DoD "datos sobreviven"). | Migraciones **aditivas, versionadas, transaccionales** con fixtures de round-trip por versión (§1.4). |
| D2 | Decimales por moneda (JPY/COP sin centavos) tratados uniforme. | Se persiste `minor_unit` por registro (§1.1) → la presentación respeta el exponente real; cierra RS1. |
| D3 | Comparar presupuesto y gastos en monedas distintas (futuro multimoneda). | `currency_code` persistido permite **detectar** mismatch antes de sumar (§3, pre-req 1); reconversión es decisión humana diferida (RS3). |
| D4 | `CHECK` de esquema diverge de la validación de dominio (doble fuente de verdad). | El dominio es la fuente primaria; el `CHECK` es **última línea de defensa**, no la regla canónica (§1.3). |
| D5 | Sin cifrado en reposo en MVP. | Aceptado y ratificado por `rmv-security`; dato de baja sensibilidad + sandbox del SO (§4). |
| D6 | Lista ISO 4217 curada y su subconjunto aún no fijados (RS2). | Validación L4 (§4) asume una lista curada provista por el dominio; el subconjunto concreto lo cierra dominio/UI. |

---

## 8. Estado / Status

**COMPLETED — data-design listo para Design.** ES: Define el formato del registro persistido, la
decisión singleton, la analítica forward, la integridad/rehidratación y los KPIs del MVP. Entrega a
`rmv-architect` (contrato de adaptador) y `rmv-testing` (casos de migración/rehidratación).
EN: Defines persisted record format, singleton decision, forward analytics, integrity/rehydration and MVP KPIs.
