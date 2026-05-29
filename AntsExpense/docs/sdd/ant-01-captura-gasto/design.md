<!--
ES: Documento de diseño del slice ANT-01 (captura de gasto hormiga). Artefacto de la fase Design.
EN: Design document for slice ANT-01 (capture small expense). Design-phase artifact.
Topic-key engram: rmv/antsexpenses/ant-01-captura-gasto/design
Líder: rmv-architect · Gate de fase: arquitectura coherente + cierre de R1/CA-SEC-1 a nivel diseño.
-->

# Design — ANT-01: Captura de gasto hormiga (Node/TS)

**Estado:** READY (stack Node/TS confirmado por el humano · gate greenfield superado) · **Fecha:** 2026-05-29

## 0. Stack confirmado (entrada, no decisión de este doc)

TypeScript ESM sobre **Node 24** · `tsx` en dev, `tsc` en build [ADR-09] · Tests `node:test` + `c8`,
umbral ≥80% en dominio [ADR-10] · Persistencia **`node:sqlite` (`DatabaseSync`) + cifrado at-rest
AES-256-GCM a nivel de aplicación** con `node:crypto` (SQLCipher diferido, no hay MSVC) [ADR-11] ·
Entrega MVP por **CLI** (`add`/`list`); UI móvil diferida [ADR-12] · Paquete único ESM, tsconfig
estricto, scripts npm [ADR-13]. Arquitectura **hexagonal** (ports & adapters) + **Screaming** por
feature; dependencias apuntando al dominio.

> Cambio de toolchain frente al diseño previo: se sustituye Flutter/Dart/Drift/SQLite3MultipleCiphers
> por Node/TS/`node:sqlite`/cifrado app-level. El **dominio se conserva intacto** (entidad, VOs,
> invariantes, puertos, caso de uso). Lo que cambia es la periferia: adaptadores y entrega.

---

## 1. Estructura de carpetas (Screaming por feature `expense_capture`)

Regla de dependencia: **todo apunta hacia adentro**. El dominio no conoce `node:sqlite`, ni
`node:crypto`, ni la CLI. Los adaptadores dependen de los puertos (interfaces TS) que el dominio define.

```
AntsExpense/
  package.json                        # ESM ("type":"module"), scripts npm [ADR-13]
  tsconfig.json                       # strict, moduleResolution NodeNext [ADR-13]
  src/
    expense_capture/                  # grita "captura de gasto" (Screaming por feature)
      domain/
        expense.ts                    # entidad Expense (inmutable)
        value-objects/
          monto.ts                    # Monto (int > 0)        [ADR-06]
          nota.ts                     # Nota (≤140, saneada)   [ADR-07]
          categoria-id.ts             # CategoriaId
          moneda.ts                   # Moneda (fija global)
          expense-id.ts               # ExpenseId (UUID v4)
          fecha-hora.ts               # FechaHora (vía Clock)  [ADR-08]
        ports/
          expense-repository.ts       # puerto persistencia
          note-sanitizer.ts           # puerto saneamiento
          secure-key-provider.ts      # puerto clave de cifrado
          clock.ts                    # puerto reloj
        result.ts                     # Result<T,E> (tipo discriminado)
        errors.ts                     # RegisterExpenseError (unión discriminada)
      application/
        register-expense.ts           # caso de uso RegisterExpense
      infrastructure/
        sqlite/
          sqlite-expense-repository.ts # implementa ExpenseRepository (node:sqlite + AES-256-GCM)
          db.ts                        # apertura DatabaseSync + DDL del esquema
          field-cipher.ts             # cifra/descifra campo (IV + authTag) con node:crypto
        env-secure-key-provider.ts     # implementa SecureKeyProvider (env RMV_DB_KEY / keystore)
        system-clock.ts                # implementa Clock (Date en UTC)
        default-note-sanitizer.ts      # implementa NoteSanitizer (HTML strip + CSV)
      cli/
        main.ts                        # entrypoint (#!/usr/bin/env node)
        commands/
          add.ts                       # `add` → RegisterExpense
          list.ts                      # `list` → repo.findAll
        composition-root.ts            # wiring DI: arma puertos+adaptadores y los inyecta
  test/
    expense_capture/
      domain/                          # unit puro: VOs, entidad, invariantes (≥80%)
      application/                     # register-expense con fakes (FakeClock, InMemoryRepo)
      infrastructure/                  # integración: round-trip cifrado SqliteExpenseRepository
      cli/                             # e2e CLI: add/list sobre DB temporal
```

> Nota de límites: la **fila SQLite** es un DTO de persistencia, NO la entidad de dominio.
> `SqliteExpenseRepository` mapea `Expense (dominio) <-> ExpenseRow (SQLite)`. El dominio nunca
> importa `node:sqlite` ni `node:crypto`.

---

## 2. Dominio: entidad, value objects e invariantes (CONSERVADO)

### 2.1 Value Objects (encapsulan invariantes; construcción validada → estado inválido imposible)

| VO | Encapsula | Invariante(s) | Regla de construcción |
|----|-----------|---------------|------------------------|
| `Monto` | entero positivo de unidades menores | I-01, I-02 | `Monto.parse(raw)` normaliza ceros a la izquierda (CA-08b), rechaza decimal/negativo/cero/no numérico (CA-SEC-2, CA-07). Internamente `number` entero > 0 (validado con `Number.isInteger`). |
| `Nota` | texto opcional saneado | I-04, I-05 | `Nota.create(raw, sanitizer)` → aplica `NoteSanitizer` (HTML strip + neutralización CSV) y trunca a 140 (CA-04b). Vacío permitido (CA-04). |
| `CategoriaId` | referencia no huérfana | I-03 | nunca vacío; `CategoriaId.general` como default. |
| `Moneda` | código fijo global | — | valor único de config (p. ej. "COP"); no editable por gasto. |
| `ExpenseId` | identidad inmutable | — | `ExpenseId.generate()` vía `crypto.randomUUID()` (UUID v4). |
| `FechaHora` | instante de registro | I-06 | asignada por el caso de uso vía `Clock`, no por la entrada externa. |

**Decisión clave [ADR-06] conservada: `Monto` es un entero de unidades menores, NO `float`.** En TS se
modela como `number` validado con `Number.isInteger` (y `> 0`). Evita el error de punto flotante
binario (CA-SEC-2) y materializa I-01/I-02 en el tipo.

### 2.2 Entidad `Expense` (firma TS de diseño — NO implementación)

```ts
// ES: Entidad de dominio. TS puro, sin dependencias de framework/infra. Inmutable (readonly).
// EN: Domain entity. Pure TS, no framework/infra deps. Immutable (readonly).
export class Expense {
  private constructor(
    readonly id: ExpenseId,
    readonly monto: Monto,           // I-01, I-02 (entero > 0, sin decimales)
    readonly categoriaId: CategoriaId, // I-03     (nunca huérfana)
    readonly fechaHora: FechaHora,   // I-06       (asignada por el sistema)
    readonly nota: Nota,             // I-04, I-05 (≤140, saneada; puede ser vacía)
    readonly moneda: Moneda,         //            (fija global)
  ) {}

  // ES: Único punto de creación. Recibe VOs ya validados → la entidad no puede
  //     existir en estado inválido (invariantes garantizadas por construcción).
  // EN: Single creation point. Receives pre-validated VOs → the entity cannot
  //     exist in an invalid state (invariants guaranteed by construction).
  static register(props: {
    monto: Monto;
    categoriaId: CategoriaId;
    fechaHora: FechaHora;
    nota: Nota;
    moneda: Moneda;
  }): Expense {
    return new Expense(
      ExpenseId.generate(),
      props.monto, props.categoriaId, props.fechaHora, props.nota, props.moneda,
    );
  }
}
```

| Invariante | Dónde se garantiza |
|-----------|---------------------|
| I-01 monto entero > 0 | `Monto.parse` (rechaza ≤0) |
| I-02 sin separador decimal | `Monto.parse` (rechaza/normaliza decimal) |
| I-03 categoría nunca huérfana | `CategoriaId` no vacío + repo garantiza "General" existe |
| I-04 nota ≤ 140 | `Nota.create` trunca |
| I-05 nota sin HTML/CSV inyectable | `Nota.create` vía `NoteSanitizer` (CA-SEC-3) |
| I-06 fechaHora por el sistema | `RegisterExpense` la toma de `Clock`, no de la entrada |
| I-07 "General" no borrable | regla de `CategoriaId`/repo (borrado de "General" fuera de alcance ANT-01) |

### 2.3 `Result<T, E>` — tipo discriminado (CONSERVADO, ahora en TS)

```ts
// ES: Result en vez de excepciones: el caso de uso devuelve éxito o error tipado;
//     el adaptador primario (CLI) hace pattern-matching exhaustivo sobre `ok`.
// EN: Result instead of exceptions: the use case returns typed success or error;
//     the primary adapter (CLI) does exhaustive pattern matching over `ok`.
export type Result<T, E> =
  | { readonly ok: true;  readonly value: T }
  | { readonly ok: false; readonly error: E };

export const Ok  = <T, E>(value: T): Result<T, E> => ({ ok: true,  value });
export const Err = <T, E>(error: E): Result<T, E> => ({ ok: false, error });
```

```ts
// ES: Error del caso de uso como unión discriminada → CLI/UI ramifican por `kind`
//     sin estados ocultos (exhaustividad verificada por el compilador con strict).
// EN: Use-case error as discriminated union → CLI/UI branch by `kind` with no
//     hidden states (exhaustiveness checked by the compiler under strict).
export type RegisterExpenseError =
  | { readonly kind: 'montoInvalido';      readonly raw: string }
  | { readonly kind: 'notaInvalida';       readonly reason: string }
  | { readonly kind: 'persistenciaFallida'; readonly cause: string };
```

---

## 3. Puertos (interfaces TS del dominio) — CONSERVADOS

### 3.1 `ExpenseRepository`

```ts
// ES: Puerto de persistencia. El dominio define el contrato; el adaptador SQLite lo implementa.
// EN: Persistence port. Domain defines the contract; the SQLite adapter implements it.
export interface ExpenseRepository {
  // ES: Persiste un gasto nuevo. Idempotente por id.
  // EN: Persist a new expense. Idempotent by id.
  save(expense: Expense): Promise<void>;

  // ES: Listado puntual ordenado por fechaHora desc (alimenta `list` y ANT-05).
  // EN: One-shot list ordered by fechaHora desc (feeds `list` and ANT-05).
  findAll(): Promise<readonly Expense[]>;

  // ES: Stream reactivo previsto para ANT-05 (dashboard/UI). En la CLI NO se usa:
  //     `list` consume findAll(). Se conserva en el contrato para la UI diferida.
  // EN: Reactive stream planned for ANT-05 (dashboard/UI). NOT used by the CLI:
  //     `list` consumes findAll(). Kept in the contract for the deferred UI.
  watchAll(): AsyncIterable<readonly Expense[]>;
}
```

> Cambio de entrega: en Flutter `watchAll()` era la pieza que hacía **CA-05** determinística (stream
> reactivo de Drift). En la **CLI** no hay re-render continuo: `add` persiste y `list` lee con
> `findAll()`. Por eso **CA-05 (aparición inmediata sin refresco) se reclasifica como criterio de UI
> diferido** (ver §6 y §9). `watchAll()` permanece en el puerto como contrato para ANT-05.

### 3.2 `Clock` (puerto de tiempo — testabilidad de I-06) [ADR-08]

```ts
// ES: Puerto de reloj. Permite inyectar un FakeClock en tests (I-06 determinística).
// EN: Clock port. Lets tests inject a FakeClock (deterministic I-06).
export interface Clock {
  nowUtc(): Date; // ES: instante en UTC. EN: instant in UTC.
}
```

### 3.3 `NoteSanitizer` (puerto de saneamiento — CA-SEC-3, I-05) [ADR-07]

```ts
// ES: Puerto de saneamiento de nota. Aísla la política (HTML strip + CSV) del dominio
//     y la hace testeable sin acoplar a una librería concreta.
// EN: Note-sanitization port. Isolates the policy (HTML strip + CSV) from the domain
//     and makes it testable without coupling to a concrete library.
export interface NoteSanitizer {
  // ES: Quita/escapa HTML y neutraliza inyección CSV (prefija ' si el 1er char es
  //     = + - @ TAB CR). NO trunca (eso lo hace Nota.create).
  // EN: Strips/escapes HTML and neutralizes CSV injection (prefixes ' if first char is
  //     = + - @ TAB CR). Does NOT truncate (Nota.create does).
  sanitize(raw: string): string;
}
```

### 3.4 `SecureKeyProvider` (puerto de clave de cifrado — CA-SEC-1/R1)

```ts
// ES: Puerto que provee la clave maestra de 32 bytes para AES-256-GCM. El dominio
//     y la entidad JAMÁS ven la clave; solo el adaptador de cifrado la consume.
// EN: Port providing the 32-byte master key for AES-256-GCM. Domain and entity
//     NEVER see the key; only the cipher adapter consumes it.
export interface SecureKeyProvider {
  // ES: Devuelve la clave maestra (32B) derivada de forma segura. Nunca la persiste en claro.
  // EN: Returns the (32B) master key securely derived. Never persists it in cleartext.
  getKey(): Promise<Buffer>;
}
```

---

## 4. Caso de uso `RegisterExpense` (CONSERVADO) — devuelve `Result`

```ts
// ES: Caso de uso de captura. Orquesta VOs + puertos. Sin reglas nuevas: solo coordina.
//     Devuelve Result en vez de lanzar: la CLI mapea errores a exit code/mensaje.
// EN: Capture use case. Orchestrates VOs + ports. No new rules: just coordination.
//     Returns Result instead of throwing: the CLI maps errors to exit code/message.
export class RegisterExpense {
  constructor(
    private readonly repo: ExpenseRepository,
    private readonly clock: Clock,
    private readonly sanitizer: NoteSanitizer,
    private readonly moneda: Moneda, // ES: moneda fija inyectada. EN: injected fixed currency.
  ) {}

  async call(
    input: { montoRaw: string; categoriaId?: string; notaRaw?: string },
  ): Promise<Result<ExpenseId, RegisterExpenseError>> {
    // 1. Monto.parse(input.montoRaw)              -> CA-07, CA-08, CA-08b, CA-SEC-2 (I-01/I-02)
    // 2. Nota.create(input.notaRaw ?? '', sanitizer) -> CA-04, CA-04b, CA-SEC-3 (I-04/I-05)
    // 3. fechaHora = FechaHora.from(this.clock.nowUtc()) -> I-06
    // 4. categoriaId = input.categoriaId ? CategoriaId.of(...) : CategoriaId.general -> I-03
    // 5. expense = Expense.register({...})        -> invariantes garantizadas
    // 6. await this.repo.save(expense)            -> persistencia cifrada (CA-SEC-1)
    // 7. return Ok(expense.id)   |   en fallo de VO/repo → Err({kind:...})
  }
}
```

Errores de VO (`Monto.parse`, `Nota.create`) y de persistencia se traducen a `RegisterExpenseError`
(§2.3) y se devuelven como `Err`. La CLI hace `switch (error.kind)` exhaustivo.

---

## 5. Adaptadores

### 5.1 `SqliteExpenseRepository` — `node:sqlite` + cifrado AES-256-GCM app-level [ADR-11]

`db.ts` abre la base con `DatabaseSync` y crea el esquema. El cifrado es **a nivel de aplicación por
campo sensible**: el repositorio cifra antes de `INSERT` y descifra tras el `SELECT`. SQLite ve solo
ciphertext en esos campos.

**Esquema de tabla (DTO de persistencia):**

```sql
-- ES: id, fecha y moneda en claro (claves/orden/filtros). Campos sensibles cifrados como BLOB.
-- EN: id, date and currency in cleartext (keys/order/filters). Sensitive fields as encrypted BLOB.
CREATE TABLE IF NOT EXISTS expenses (
  id            TEXT PRIMARY KEY,    -- ExpenseId (UUID v4), claro
  fecha_hora    TEXT NOT NULL,       -- ISO-8601 UTC, claro (orden por fechaHora desc)
  moneda        TEXT NOT NULL,       -- código fijo (p. ej. "COP"), claro
  categoria_id  TEXT NOT NULL,       -- claro (índice/filtro futuro ANT-05)
  monto_enc     BLOB NOT NULL,       -- AES-256-GCM(monto) : iv(12) || authTag(16) || ciphertext
  nota_enc      BLOB NOT NULL        -- AES-256-GCM(nota)  : iv(12) || authTag(16) || ciphertext
);
```

**Campos cifrados (según política):** `nota` (dato libre del usuario, mayor sensibilidad) y `monto`
(valor financiero). Se almacenan como `monto_enc` / `nota_enc`. `id`, `fecha_hora`, `moneda` y
`categoria_id` quedan en claro para servir como clave primaria, orden y filtros.

**Formato de cada BLOB cifrado** (`field-cipher.ts`):

```
[ IV (12 bytes) | authTag (16 bytes) | ciphertext (n bytes) ]
```

```ts
// ES: Cifra un valor con AES-256-GCM. IV aleatorio de 12B por registro/campo; authTag de 16B
//     garantiza integridad (detecta manipulación del BLOB). La clave (32B) viene del puerto.
// EN: Encrypts a value with AES-256-GCM. Random 12B IV per record/field; 16B authTag
//     guarantees integrity (detects BLOB tampering). The (32B) key comes from the port.
export function encryptField(plain: string, key: Buffer): Buffer {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), ct]); // iv || authTag || ciphertext
}
// ES: Descifra; si el authTag no valida, `decipher.final()` lanza → dato manipulado/clave errónea.
// EN: Decrypts; if the authTag fails, `decipher.final()` throws → tampered data/wrong key.
export function decryptField(blob: Buffer, key: Buffer): string { /* ... */ }
```

> Mapeo `Expense <-> ExpenseRow`: el repositorio convierte `Monto` (entero) a string para cifrar y lo
> reconstruye con `Monto.parse` al leer (test de round-trip obligatorio, RD-3). El dominio nunca toca
> el BLOB ni la clave.

### 5.2 `EnvSecureKeyProvider` — implementa `SecureKeyProvider`

```ts
// ES: Deriva la clave maestra de 32B con scrypt desde un secreto (env RMV_DB_KEY o keystore del SO).
//     NUNCA hardcodea la clave; si RMV_DB_KEY falta → error explícito (no arranca sin clave).
// EN: Derives the 32B master key via scrypt from a secret (env RMV_DB_KEY or OS keystore).
//     NEVER hardcodes the key; if RMV_DB_KEY is missing → explicit error (won't start keyless).
export class EnvSecureKeyProvider implements SecureKeyProvider {
  async getKey(): Promise<Buffer> {
    // const secret = process.env.RMV_DB_KEY ?? throw KeyMissingError
    // return scryptSync(secret, salt, 32)   // salt persistente por instalación
  }
}
```

> El `salt` de scrypt se guarda junto a la DB (no es secreto); el secreto (`RMV_DB_KEY`) sí lo es y
> queda fuera del repo (CA-SEC-5). En una iteración posterior, el origen puede ser el keystore del SO.

### 5.3 `SystemClock` — implementa `Clock` [ADR-08]

```ts
// ES: Reloj real en UTC. EN: real clock in UTC.
export class SystemClock implements Clock {
  nowUtc(): Date { return new Date(); } // ES: Date es UTC internamente. EN: Date is UTC internally.
}
```

### 5.4 `DefaultNoteSanitizer` — implementa `NoteSanitizer` [ADR-07]

```ts
// ES: Quita HTML (regex/escape conservador) y neutraliza CSV (prefijo ' ante = + - @ TAB CR).
//     Sin dependencia externa: TS puro → mismo comportamiento en cualquier plataforma (cierra R3).
// EN: Strips HTML (conservative regex/escape) and neutralizes CSV (prefix ' before = + - @ TAB CR).
//     No external dependency: pure TS → same behavior on any platform (closes R3).
export class DefaultNoteSanitizer implements NoteSanitizer {
  sanitize(raw: string): string { /* HTML strip + CSV neutralization */ return raw; }
}
```

---

## 6. Adaptador primario CLI (`add` / `list`) [ADR-12]

La CLI es el **adaptador primario (driving)**. `composition-root.ts` arma el grafo de dependencias
(wiring DI manual, sin framework) y `main.ts` despacha el subcomando.

```ts
// ES: Raíz de composición: ÚNICO lugar que conoce adaptadores concretos. El resto programa contra
//     puertos. Aquí se inyecta todo hacia el caso de uso.
// EN: Composition root: the ONLY place that knows concrete adapters. The rest codes against ports.
//     Everything is injected into the use case here.
export async function buildContainer() {
  const keyProvider = new EnvSecureKeyProvider();
  const key = await keyProvider.getKey();
  const repo = new SqliteExpenseRepository(openDb(dbPath), key); // [tipo: ExpenseRepository]
  const clock = new SystemClock();
  const sanitizer = new DefaultNoteSanitizer();
  const moneda = Moneda.of('COP');
  const registerExpense = new RegisterExpense(repo, clock, sanitizer, moneda);
  return { registerExpense, repo };
}
```

**`add` — invoca el caso de uso:**

```ts
// ES: ants add --monto 007 --categoria comida --nota "café"
//     Parsea flags → RegisterExpense.call(input) → ramifica sobre Result → exit code + mensaje.
// EN: parses flags → RegisterExpense.call(input) → branches on Result → exit code + message.
export async function runAdd(args: string[], deps: Container): Promise<number> {
  const result = await deps.registerExpense.call({ montoRaw, categoriaId, notaRaw });
  if (result.ok) { /* print id; return 0 */ }
  switch (result.error.kind) {                 // ES: exhaustivo. EN: exhaustive.
    case 'montoInvalido':       /* return 2 */
    case 'notaInvalida':        /* return 2 */
    case 'persistenciaFallida': /* return 1 */
  }
}
```

**`list` — lee el repositorio (orden por fechaHora desc):**

```ts
// ES: ants list → repo.findAll() ya ordenado desc → imprime tabla (id, fecha, monto, categoría, nota).
//     El gasto recién agregado aparece de primero por el ORDER BY fecha_hora DESC.
// EN: ants list → repo.findAll() ordered desc → prints a table. The just-added expense is first.
export async function runList(deps: Container): Promise<number> { /* ... return 0 */ }
```

> **CA-05 en la CLL:** "aparición inmediata sin refresco en ≤300 ms" era un criterio de **render
> reactivo de UI**. En la CLI el equivalente verificable AHORA es: tras `add`, un `list` muestra el
> gasto como **primer ítem** (ORDER BY `fecha_hora` DESC). La parte de "sin acción de refresco" y el
> presupuesto de 300 ms se **difieren a la UI móvil** (ahí `watchAll()` cumple el rol).

---

## 7. CA-SEC-1 (cifrado en reposo) a nivel de diseño — realiza R1 + su LÍMITE

**Cómo se realiza:** el `SqliteExpenseRepository` cifra los campos sensibles (`monto`, `nota`) con
**AES-256-GCM** (`node:crypto`) antes de persistir, usando una clave maestra de 32B que entrega el
puerto `SecureKeyProvider` (derivada con `scrypt` desde `RMV_DB_KEY` o el keystore del SO, NUNCA
hardcodeada). Cada BLOB lleva su `IV` (12B) y su `authTag` (16B): sin la clave, los campos sensibles
del `.db` son ilegibles e inverificables → un volcado directo del archivo no expone nota ni monto.
Esto **realiza CA-SEC-1** para el dato libre del usuario y el valor financiero.

**Frontera / LÍMITE explícito (el cifrado app-level NO cubre todo):**
- *Este diseño define:* puerto `SecureKeyProvider` (punto de inyección de clave), formato del BLOB
  (`IV||authTag||ct`), qué campos se cifran, y que la entidad jamás ve la clave.
- *Límite documentado:* el cifrado **app-level NO cifra metadatos ni el resto del archivo SQLite**.
  Quedan en claro: `id`, `fecha_hora`, `moneda`, `categoria_id`, los **nombres de tabla/columnas**,
  el conteo de filas y la estructura del índice/free-list. Un atacante con el archivo ve "cuántos
  gastos, cuándo, en qué moneda y categoría", aunque no el monto ni la nota.
- *Plan de migración:* cuando haya toolchain MSVC (o binario precompilado) se migra a **SQLCipher**
  (cifrado de página → cubre TODO el archivo, incluidos metadatos e índices). El puerto
  `SecureKeyProvider` y el contrato `ExpenseRepository` **no cambian**: solo se sustituye el adaptador
  y `db.ts` (apertura con `PRAGMA key`). Migración de datos: re-cifrado one-shot leyendo con el
  adaptador app-level y escribiendo en la DB SQLCipher.
- *rmv-security cierra (R1/CA-SEC-4):* generación/rotación de `RMV_DB_KEY`, custodia en keystore del
  SO, exclusión de backups del archivo `.db`+`salt`, y política de "no logear clave/secreto".
  **Ver threat-model R1 (ABIERTO, Alto, cierra antes de Apply).**

> R3 (inyección en nota): este diseño NO introduce WebView ni exportación en ANT-01 → R3 permanece
> Medio (no escala). `DefaultNoteSanitizer` (HTML+CSV, TS puro) lo deja cubierto preventivamente.

---

## 8. ADRs

> ADR-06/07/08 = **conservados** (decisiones de dominio, independientes del toolchain).
> ADR-09..ADR-13 = **nuevos** (toolchain Node/TS confirmado).
> ADR-01/02/04/05 = **SUPERADOS** por el cambio de toolchain (ya no aplican; se documentan para trazar).

### 8.1 Conservados

| ADR | Decisión | Alternativas descartadas | Consecuencia / tradeoff |
|-----|----------|--------------------------|--------------------------|
| **ADR-06** | `Monto` como **entero de unidades menores** (no `float`). En TS: `number` validado con `Number.isInteger` y `> 0`. | `float`, librería decimal | Elimina error de float binario (CA-SEC-2) y materializa I-01/I-02 en el tipo; la presentación formatea aparte. |
| **ADR-07** | **`NoteSanitizer` como puerto del dominio** (no llamada directa a una lib). | sanear en la UI/CLI, lib HTML desde el dominio | Aísla R3 y CA-SEC-3, testeable y reemplazable; un puerto/adaptador extra. |
| **ADR-08** | **`Clock` como puerto** para I-06. | `new Date()` directo en el caso de uso | I-06 determinística y testeable (FakeClock); mínima superficie extra. |

### 8.2 Nuevos (Node/TS)

| ADR | Decisión | Alternativas descartadas | Consecuencia / tradeoff |
|-----|----------|--------------------------|--------------------------|
| **ADR-09** | **TypeScript ESM sobre Node 24**; `tsx` en dev, `tsc` en build. | JS plano, Deno, Bun, CommonJS | Tipos estrictos en dominio + runtime estándar; `tsx` evita paso de build en dev. Atado a Node ≥ 24 (API estable de `node:sqlite`). |
| **ADR-10** | **Tests `node:test` + `c8`**, umbral **≥80% en dominio**. | Vitest, Jest | Runner nativo sin dependencias; cobertura con `c8`. Menos features/ecosistema que Vitest. |
| **ADR-11** | Persistencia **`node:sqlite` (`DatabaseSync`) + cifrado at-rest AES-256-GCM app-level** con `node:crypto`. SQLCipher **diferido** (no hay MSVC). | SQLCipher ahora, better-sqlite3, no cifrar | Sin compilación nativa; cifra los campos sensibles. **Límite:** no cifra metadatos/índices (ver §7); plan de migración a SQLCipher documentado. |
| **ADR-12** | Entrega MVP por **CLI** (`add`/`list`) como adaptador primario; **UI móvil diferida**. | UI ahora, API HTTP | Valida dominio+persistencia rápido sin coste de UI. CA-01/02/05 (toques/teclado/render) se difieren a la UI. |
| **ADR-13** | **Paquete único ESM**, tsconfig estricto, scripts npm `test`/`test:cov`/`typecheck`/`build`/`start`. | monorepo, múltiples paquetes | Simplicidad para un MVP de un feature; refactor a monorepo si crece. |

### 8.3 Superados por cambio de toolchain

| ADR | Decisión original | Estado | Sustituido por |
|-----|-------------------|--------|----------------|
| **ADR-01** | UI: Flutter/Dart | **SUPERADO** | ADR-12 (CLI; UI móvil diferida) |
| **ADR-02** | Estado: Riverpod v3 | **SUPERADO** | sin gestor de estado en CLI; DI manual en `composition-root.ts` |
| **ADR-04** | Cifrado: SQLite3MultipleCiphers + flutter_secure_storage | **SUPERADO** | ADR-11 (AES-256-GCM app-level + `SecureKeyProvider`); SQLCipher como plan futuro |
| **ADR-05** | Testing: flutter_test + mocktail | **SUPERADO** | ADR-10 (`node:test` + `c8`) |

> **ADR-03** (Drift sobre SQLite) queda **parcialmente vigente en intención**: se conserva SQLite como
> motor, pero el acceso es `node:sqlite` directo (no Drift). Se documenta como evolucionado, no superado.

---

## 9. Trazabilidad spec → diseño (verificable AHORA vs diferido a UI)

| Criterio | Estado en ANT-01 (CLI) | Resuelto por |
|----------|------------------------|--------------|
| CA-01 ≤3 toques | **Diferido a UI** (la CLI no tiene "toques") | Futura UI móvil; el dominio ya soporta el flujo mínimo |
| CA-02 teclado numérico | **Diferido a UI** | Futura UI móvil |
| CA-03 General preseleccionada | **Verificable (parcial)**: `add` sin `--categoria` usa `CategoriaId.general` | `RegisterExpense` + `CategoriaId.general` |
| CA-03b última categoría usada | **Diferido a UI** (estado de presentación) | Futura UI; en CLI se pasa `--categoria` explícito |
| CA-04 nota opcional | **Verificable AHORA** | `Nota.create('')` → nota vacía válida |
| CA-04b nota 140 exactos / 141 trunca | **Verificable AHORA** | `Nota.create` trunca a 140 |
| CA-05 aparición inmediata ≤300 ms sin refresco | **Diferido a UI** (render reactivo); equivalente CLI: `add`→`list` muestra el ítem de primero | `findAll()` ORDER BY `fecha_hora` DESC (CLI) / `watchAll()` (UI) |
| CA-06 offline | **Verificable AHORA** (sin I/O de red por construcción) | dominio+SQLite local, cero red |
| CA-07/07b monto vacío/0 deshabilita | **Verificable AHORA** (CLI rechaza con exit≠0 y mensaje) | `Monto.parse` → `Err(montoInvalido)` |
| CA-08 monto entero (sin decimal) | **Verificable AHORA** | `Monto.parse` rechaza decimal |
| CA-08b ceros a la izquierda | **Verificable AHORA** | `Monto.parse('007')` → 7 |
| CA-SEC-1 cifrado en reposo | **Verificable AHORA (campos sensibles)** | §7 AES-256-GCM + `SecureKeyProvider`; **límite:** metadatos en claro |
| CA-SEC-2 validación monto | **Verificable AHORA** | `Monto` (entero>0, sin float) |
| CA-SEC-3 saneamiento nota | **Verificable AHORA** | `DefaultNoteSanitizer` (HTML + CSV) |
| CA-SEC-4 exclusión backups | **Diferido a rmv-security/Release** | excluir `.db`+`salt` del backup del SO |
| CA-SEC-5 cero secretos | **Verificable AHORA** | secret-scan CI (rmv-devops); `RMV_DB_KEY` fuera del repo, clave nunca embebida |
| CA-SEC-6 alcance negativo | **Documentado** | sin vectores nuevos; STRIDE-S/E/R fuera de MVP |

---

## 10. Inyección de dependencias (DI manual, sin framework)

```
EnvSecureKeyProvider.getKey()  -> Buffer(32)   (origen: RMV_DB_KEY / keystore; scrypt)
openDb(dbPath)                 -> DatabaseSync  (node:sqlite, crea esquema)
SqliteExpenseRepository(db,key)-> ExpenseRepository   (cifra/descifra campos)
SystemClock                    -> Clock
DefaultNoteSanitizer           -> NoteSanitizer
RegisterExpense(repo,clock,sanitizer,moneda)          (caso de uso)
composition-root.buildContainer() arma todo y lo entrega a la CLI
```

Los tests de **dominio/aplicación NO** tocan `node:sqlite` ni `node:crypto`: inyectan `FakeClock`,
`InMemoryExpenseRepository` y un `NoteSanitizer` real (puro) → ≥80% de cobertura del dominio aislado
[ADR-10]. Los tests de **infraestructura** sí ejercen `SqliteExpenseRepository` con una DB temporal y
una clave de prueba (round-trip cifrado, RD-3).

---

## 11. Riesgos de diseño

- **RD-1** El cifrado app-level deja metadatos/índices SQLite en claro (límite de §7). **Medio.**
  Mitigación: documentado + plan de migración a SQLCipher cuando haya MSVC/binario.
- **RD-2** `node:sqlite` es API relativamente nueva (estable desde Node 24): verificar disponibilidad
  de `DatabaseSync` en el entorno objetivo antes de Apply. **Bajo.**
- **RD-3** Mapeo `Expense <-> ExpenseRow` debe preservar `Monto` como entero al cifrar/descifrar (no
  perder unidades ni introducir float). Cubrir con test de round-trip en el adaptador. **Bajo.**
- **RD-4** Pérdida o cambio de `RMV_DB_KEY`/salt vuelve los datos irrecuperables (GCM authTag falla).
  Documentar custodia de clave (rmv-security) antes de Apply. **Medio.**

## 12. Siguiente fase

**Tasks (rmv-requirements/rmv-orchestrator)**: descomponer en TDD (dominio → aplicación →
infraestructura cifrada → CLI). **rmv-security** debe cerrar R1/CA-SEC-1 (custodia de `RMV_DB_KEY`,
exclusión de backups) ANTES de Apply. **rmv-testing** asegura ≥80% de dominio con `node:test` + `c8`.
