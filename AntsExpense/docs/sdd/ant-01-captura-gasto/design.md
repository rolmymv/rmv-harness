<!--
ES: Documento de diseño del slice ANT-01 (captura de gasto hormiga). Artefacto de la fase Design.
EN: Design document for slice ANT-01 (capture small expense). Design-phase artifact.
Topic-key engram: rmv/antsexpenses/ant-01-captura-gasto/design
Líder: rmv-architect · Gate de fase: arquitectura coherente + cierre de R1/CA-SEC-1 a nivel diseño.
-->

# Design — ANT-01: Captura de gasto hormiga

**Estado:** READY (stack confirmado por el humano · gate greenfield superado) · **Fecha:** 2026-05-29

## 0. Stack confirmado (entrada, no decisión de este doc)

Flutter/Dart · Riverpod v3 (estado) · Drift sobre SQLite cifrado at-rest con SQLite3MultipleCiphers
(clave en `flutter_secure_storage`) · `flutter_test` + cobertura + `mocktail` · build nativo.
Arquitectura **hexagonal** (ports & adapters) con dependencias apuntando al dominio.

---

## 1. Arquitectura de capas (hexagonal)

Regla de dependencia: **todo apunta hacia adentro**. El dominio no conoce Drift, ni Riverpod, ni
Flutter. Los adaptadores dependen de los puertos (interfaces) que el dominio define.

```
┌─────────────────────────────────────────────────────────────────────────┐
│ UI / DRIVING ADAPTERS  (Flutter widgets + Riverpod v3)                     │
│   CaptureSheet (≤3 toques) · ExpenseListView                               │
│   captureControllerProvider (Notifier) · expenseListProvider (Stream)      │
│            │ llama casos de uso vía providers DI                           │
└────────────┼──────────────────────────────────────────────────────────────┘
             ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ APPLICATION  (casos de uso · orquestación, sin reglas de negocio nuevas)   │
│   RegisterExpense(input) -> Result<ExpenseId, RegisterExpenseError>        │
│   (futuro ANT-05) WatchExpenses() -> Stream<List<Expense>>                 │
│            │ depende de PUERTOS (interfaces), no de adaptadores            │
└────────────┼──────────────────────────────────────────────────────────────┘
             ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ DOMAIN  (corazón · puro Dart, 0 dependencias de framework · ≥80% cobertura)│
│   Entidad: Expense                                                         │
│   Value Objects: Monto, Nota, CategoriaId, Moneda, ExpenseId, FechaHora    │
│   Invariantes I-01..I-07 encapsuladas en los VO / fábrica                  │
│   PUERTOS (interfaces): ExpenseRepository · Clock · NoteSanitizer          │
└────────────▲──────────────────────────────────────────────────────────────┘
             │ implementan los puertos (regla de dependencia hacia el dominio)
┌────────────┴──────────────────────────────────────────────────────────────┐
│ INFRASTRUCTURE / DRIVEN ADAPTERS                                           │
│   DriftExpenseRepository  -> implementa ExpenseRepository (Drift + cipher) │
│   SystemClock             -> implementa Clock (DateTime.now en UTC)        │
│   DefaultNoteSanitizer    -> implementa NoteSanitizer (HTML strip + CSV)   │
│   SecureKeyProvider       -> clave de cifrado vía flutter_secure_storage   │
│   AppDatabase (Drift)     -> NativeDatabase + PRAGMA key (SQLite3MultiCipher)│
└─────────────────────────────────────────────────────────────────────────┘
```

**Mapa a Screaming Architecture (organización por feature, no por tipo):**

```
lib/
  features/
    expense_capture/                 # grita "captura de gasto"
      domain/
        expense.dart                 # entidad + VOs + invariantes
        register_expense.dart        # caso de uso
        ports/
          expense_repository.dart     # puerto (interface)
          clock.dart                  # puerto
          note_sanitizer.dart         # puerto
        errors.dart                  # RegisterExpenseError (sealed)
      application/
        capture_providers.dart        # Riverpod: DI + controllers
      infrastructure/
        drift/
          app_database.dart           # AppDatabase (Drift) + apertura cifrada
          expenses_table.dart         # tabla Drift (DTO de persistencia)
          drift_expense_repository.dart
        system_clock.dart
        default_note_sanitizer.dart
        secure_key_provider.dart      # adaptador a flutter_secure_storage
      ui/
        capture_sheet.dart            # sheet de captura ≤3 toques
        expense_list_view.dart
```

> Nota de límites: la **tabla Drift** (`expenses_table.dart`) es un DTO de persistencia, NO la
> entidad de dominio. `DriftExpenseRepository` mapea `Expense (dominio) <-> ExpenseRow (Drift)`.
> El dominio nunca importa `package:drift`.

---

## 2. Dominio: entidad e invariantes

### 2.1 Value Objects (encapsulan invariantes; construcción validada → imposible estado inválido)

| VO | Encapsula | Invariante(s) | Regla de construcción |
|----|-----------|---------------|------------------------|
| `Monto` | entero positivo de unidades menores (centavos/COP enteros) | I-01, I-02 | `Monto.parse(raw)` normaliza ceros a la izquierda (CA-08b), rechaza decimal/negativo/cero/no numérico (CA-SEC-2, CA-07). Internamente `int` > 0. |
| `Nota` | texto opcional saneado | I-04, I-05 | `Nota.create(raw, sanitizer)` → trunca a 140 (CA-04b), aplica `NoteSanitizer` (HTML strip + neutralización CSV). Vacío permitido (CA-04). |
| `CategoriaId` | referencia no huérfana | I-03 | nunca null; default = id de "General". |
| `Moneda` | código fijo global | — | valor único de config (e.g. "COP"); no editable por gasto. |
| `ExpenseId` | identidad inmutable | — | `ExpenseId.generate()` (UUID v4). |
| `FechaHora` | instante de registro | I-06 | asignada por el caso de uso vía `Clock`, no por la UI. |

**Decisión clave (ADR-06): `Monto` es un `int` de unidades menores, NO un `double`.** Evita el error
de punto flotante binario (CA-SEC-2: "sin float binario") y materializa I-01/I-02 en el tipo.

### 2.2 Entidad `Expense`

```dart
// ES: Entidad de dominio. Puro Dart, sin framework. Inmutable.
// EN: Domain entity. Pure Dart, framework-free. Immutable.
class Expense {
  final ExpenseId id;
  final Monto monto;          // I-01, I-02  (int > 0, sin decimales)
  final CategoriaId categoriaId; // I-03      (nunca huérfana)
  final FechaHora fechaHora;  // I-06        (asignada por el sistema)
  final Nota nota;            // I-04, I-05  (≤140, saneada; puede ser vacía)
  final Moneda moneda;        //             (fija global)

  // ES: Constructor privado; solo la fábrica valida y construye.
  // EN: Private ctor; only the factory validates and builds.
  const Expense._(...);

  // ES: Único punto de creación. Recibe VOs ya validados → la entidad
  //     no puede existir en estado inválido (invariantes garantizadas).
  // EN: Single creation point. Receives pre-validated VOs → entity
  //     cannot exist in an invalid state (invariants guaranteed).
  factory Expense.register({
    required Monto monto,
    required CategoriaId categoriaId,
    required FechaHora fechaHora,
    required Nota nota,
    required Moneda moneda,
  }) => Expense._(id: ExpenseId.generate(), ...);
}
```

| Invariante | Dónde se garantiza |
|-----------|---------------------|
| I-01 monto entero > 0 | `Monto.parse` (rechaza ≤0) |
| I-02 sin separador decimal | `Monto.parse` (rechaza/normaliza decimal) |
| I-03 categoría nunca huérfana | `CategoriaId` no null + repo garantiza "General" existe |
| I-04 nota ≤ 140 | `Nota.create` trunca |
| I-05 nota sin HTML/CSV inyectable | `Nota.create` vía `NoteSanitizer` (CA-SEC-3) |
| I-06 fechaHora por el sistema | `RegisterExpense` la toma de `Clock`, no de la UI |
| I-07 "General" no borrable | regla de `CategoriaId`/repo (borrado de "General" fuera de alcance ANT-01) |

---

## 3. Puertos (interfaces del dominio)

### 3.1 `ExpenseRepository`

```dart
// ES: Puerto de persistencia. El dominio define el contrato; Drift lo implementa.
// EN: Persistence port. Domain defines the contract; Drift implements it.
abstract interface class ExpenseRepository {
  // ES: Persiste un gasto nuevo. Idempotente por id.
  // EN: Persist a new expense. Idempotent by id.
  Future<void> save(Expense expense);

  // --- Previsto para ANT-05 (dashboard/listado). No implementado en ANT-01
  //     más allá de lo que CA-05 exige para mostrar el ítem recién creado. ---

  // ES: Listado puntual ordenado por fechaHora desc.
  // EN: One-shot list ordered by fechaHora desc.
  Future<List<Expense>> findAll();

  // ES: Stream reactivo: emite ante cada cambio. Sustenta CA-05 (aparición
  //     inmediata sin refresco) y el dashboard de ANT-05.
  // EN: Reactive stream: emits on every change. Backs CA-05 (immediate
  //     appearance without refresh) and the ANT-05 dashboard.
  Stream<List<Expense>> watchAll();
}
```

> `watchAll()` es la pieza que hace CA-05 determinística: Drift expone `watch()` sobre la query, y el
> `INSERT` de `save()` dispara la re-emisión del stream → la UI re-renderiza el listado sin acción del
> usuario, dentro del mismo ciclo. `findAll()` queda para consumidores no reactivos.

### 3.2 `Clock` (puerto de tiempo — testabilidad de I-06)

```dart
// ES: Puerto de reloj. Permite inyectar un FakeClock en tests (I-06 determinística).
// EN: Clock port. Lets tests inject a FakeClock (deterministic I-06).
abstract interface class Clock {
  DateTime nowUtc();
}
```

### 3.3 `NoteSanitizer` (puerto de saneamiento — CA-SEC-3, I-05)

```dart
// ES: Puerto de saneamiento de nota. Aísla la política (HTML strip + CSV) del dominio
//     y la hace testeable sin acoplar a una librería concreta (cierra R3 a nivel diseño).
// EN: Note-sanitization port. Isolates the policy (HTML strip + CSV) from the domain
//     and makes it testable without coupling to a concrete library (closes R3 at design).
abstract interface class NoteSanitizer {
  // ES: Quita/escapa HTML y neutraliza inyección CSV (prefija ' si el 1er char es
  //     = + - @ TAB CR). NO trunca (eso lo hace Nota.create).
  // EN: Strips/escapes HTML and neutralizes CSV injection (prefixes ' if first char is
  //     = + - @ TAB CR). Does NOT truncate (Nota.create does).
  String sanitize(String raw);
}
```

---

## 4. Caso de uso `RegisterExpense`

```dart
// ES: Caso de uso de captura. Orquesta VOs + puertos. Sin reglas nuevas: solo coordina.
// EN: Capture use case. Orchestrates VOs + ports. No new rules: just coordination.
final class RegisterExpense {
  final ExpenseRepository _repo;
  final Clock _clock;
  final NoteSanitizer _sanitizer;
  final Moneda _moneda; // ES: moneda fija inyectada. EN: injected fixed currency.

  RegisterExpense(this._repo, this._clock, this._sanitizer, this._moneda);

  // ES: Recibe entrada cruda de la UI, valida (VOs), construye la entidad y persiste.
  //     Devuelve Result en vez de lanzar: la UI mapea errores a estado deshabilitado/mensajes.
  // EN: Takes raw UI input, validates (VOs), builds the entity and persists.
  //     Returns a Result instead of throwing: UI maps errors to disabled state/messages.
  Future<Result<ExpenseId, RegisterExpenseError>> call(RegisterExpenseInput input) async {
    // 1. Monto.parse(input.montoRaw)        -> CA-07, CA-08, CA-08b, CA-SEC-2 (I-01/I-02)
    // 2. Nota.create(input.notaRaw, sanitizer) -> CA-04, CA-04b, CA-SEC-3 (I-04/I-05)
    // 3. fechaHora = FechaHora(_clock.nowUtc())  -> I-06
    // 4. categoriaId = input.categoriaId ?? CategoriaId.general -> I-03
    // 5. expense = Expense.register(...)     -> invariantes garantizadas
    // 6. await _repo.save(expense)           -> persistencia cifrada (CA-SEC-1)
    // 7. return Ok(expense.id)
  }
}
```

`RegisterExpenseError` es un `sealed class` (montoInvalido, notaInvalida, persistenciaFallida) → la UI
hace pattern-matching exhaustivo sin estados ocultos.

---

## 5. Flujo de captura ≤3 toques mapeado a componentes

| Toque | Acción usuario | Componente UI | Estado/Provider | Capa de negocio |
|------:|----------------|---------------|------------------|------------------|
| 1 | "+" abre el sheet, foco en monto, teclado numérico (CA-02) | `CaptureSheet` (modal) | `captureControllerProvider` se crea con estado inicial; categoría preseleccionada (CA-03/03b) | — |
| (digitar) | escribe el monto | `TextField` numérico | controller valida en vivo → habilita "Guardar" con monto>0 (CA-07/07b/08) | `Monto.parse` (espejo de la validación de negocio, CA-SEC-2 doble capa) |
| 2 | elige chip de categoría (opcional si "General" basta, CA-03) | `CategoryChips` | controller actualiza `categoriaId` | — |
| 3 | "Guardar" | botón primario | `captureController.submit()` | `RegisterExpense.call(input)` → `repo.save()` |
| (post) | sheet cierra, gasto aparece de primero ≤300 ms (CA-05) | `ExpenseListView` | `expenseListProvider` = `StreamProvider` sobre `repo.watchAll()` | `watchAll()` re-emite por el INSERT |

- **Digitar el monto y elegir categoría no cuentan como toques extra**: el contrato CA-01 cuenta abrir
  (1), seleccionar categoría (2), guardar (3); con "General" preseleccionada el flujo mínimo es
  abrir → guardar.
- **Preselección última categoría usada (CA-03b, R2):** estado persistente liviano (key/value en el
  mismo store o `SharedPreferences`). Decisión de diseño: usar una tabla `prefs` en Drift para no
  introducir otro mecanismo; "primera vez" → "General".
- **Offline (CA-06):** no hay I/O de red en ninguna ruta; todo es local. Garantizado por construcción.

---

## 6. CA-SEC-1 (cifrado en reposo) a nivel de diseño — cierra R1

**Diseño:** `AppDatabase` (Drift) se abre sobre un `NativeDatabase` que usa el binario de
**SQLite3MultipleCiphers**; inmediatamente tras abrir se ejecuta `PRAGMA key = '<clave>'` (y
opcionalmente `PRAGMA cipher = 'sqlcipher'`) ANTES de cualquier otra sentencia. Sin la clave correcta,
el archivo `.db` es ilegible (cumple CA-SEC-1: acceso directo al archivo sin clave no expone datos).

```dart
// ES: Apertura cifrada (esquema de diseño; el detalle de la clave lo cierra rmv-security).
// EN: Encrypted open (design sketch; key handling owned by rmv-security).
QueryExecutor _openEncrypted(File file, String key) {
  return NativeDatabase.createInBackground(
    file,
    setup: (raw) {
      // ES: PRAGMA key DEBE ejecutarse antes de tocar tablas.
      // EN: PRAGMA key MUST run before touching any table.
      raw.execute("PRAGMA key = '$key';");
    },
  );
}
```

**Frontera de responsabilidad (referencia a rmv-security):**
- *Este diseño define*: el punto de inyección de la clave (puerto `SecureKeyProvider`), que el `PRAGMA
  key` corre en el `setup` previo a toda query, y que la entidad de dominio jamás ve la clave.
- *rmv-security cierra (CA-SEC-1/R1 + R2/CA-SEC-4)*: generación/rotación de la clave, almacenamiento en
  `flutter_secure_storage` (Keystore/Keychain), exclusión de backups del SO del store sensible, y la
  política de "no logear la clave". **Ver threat-model R1 (ABIERTO, Alto, cierra antes de Apply).**

```dart
abstract interface class SecureKeyProvider {
  // ES: Devuelve la clave de cifrado; la crea de forma segura si no existe.
  // EN: Returns the encryption key; securely creates it on first run.
  Future<String> getOrCreateKey();
}
```

> R3 (inyección en nota): este diseño **NO** introduce WebView ni exportación en ANT-01 → R3 permanece
> Medio (no escala). El saneamiento HTML+CSV (`NoteSanitizer`) ya lo deja cubierto preventivamente.

---

## 7. Inyección de dependencias (Riverpod v3)

```
secureKeyProvider        -> SecureKeyProvider (FutureProvider, lee la clave)
appDatabaseProvider      -> AppDatabase (abre cifrado con la clave)        depende de secureKeyProvider
clockProvider            -> SystemClock
noteSanitizerProvider    -> DefaultNoteSanitizer
expenseRepositoryProvider-> DriftExpenseRepository(appDatabase)             [tipo: ExpenseRepository]
registerExpenseProvider  -> RegisterExpense(repo, clock, sanitizer, moneda)
expenseListProvider      -> StreamProvider <- repo.watchAll()               (CA-05, ANT-05)
captureControllerProvider-> Notifier que invoca registerExpense
```

Los tests de dominio/aplicación **no** tocan Riverpod ni Drift: inyectan `FakeClock`,
`InMemoryExpenseRepository` y un `NoteSanitizer` real (puro) → ≥80% de cobertura del dominio aislado.

---

## 8. ADRs (consolidados)

> ADR-01..05 = decisiones de stack ya aceptadas en el gate greenfield. ADR-06..08 = nuevas de diseño.

| ADR | Decisión | Alternativas descartadas | Consecuencia / tradeoff |
|-----|----------|--------------------------|--------------------------|
| **ADR-01** | UI: **Flutter/Dart** | React Native, KMP, nativo puro | Un solo codebase iOS/Android; ecosistema maduro; depende de Dart. |
| **ADR-02** | Estado: **Riverpod v3** | Bloc, Provider clásico, setState | DI + reactividad testeable sin BuildContext; curva de aprendizaje. |
| **ADR-03** | Persistencia: **Drift sobre SQLite** | Hive, Isar, sqflite crudo | SQL tipado + streams reactivos (sustentan CA-05/ANT-05); más boilerplate que NoSQL. |
| **ADR-04** | Cifrado at-rest: **SQLite3MultipleCiphers + clave en flutter_secure_storage** | Hive encryptionKey, EncryptedSharedPreferences a mano, no cifrar | Cifra TODO el archivo (cierra R1/CA-SEC-1); requiere gestión de clave (la cierra rmv-security). |
| **ADR-05** | Testing: **flutter_test + coverage + mocktail** | mockito (codegen) | Mocks sin codegen + cobertura nativa; mocktail es runtime, sin type-safety de codegen. |
| **ADR-06** | `Monto` como **`int` de unidades menores** (no `double`) | `double`, `Decimal` (paquete) | Elimina error de float binario (CA-SEC-2) y materializa I-01/I-02 en el tipo; la UI formatea la presentación. |
| **ADR-07** | **`NoteSanitizer` como puerto del dominio** (no llamada directa a una lib) | sanear en la UI, llamar a una lib HTML desde el dominio | Aísla R3 y CA-SEC-3, testeable y reemplazable; un puerto/adaptador extra. |
| **ADR-08** | **`Clock` como puerto** para I-06 | `DateTime.now()` directo en el caso de uso | I-06 determinística y testeable (FakeClock); mínima superficie extra. |

---

## 9. Trazabilidad spec → diseño

| Criterio | Resuelto por |
|----------|--------------|
| CA-01 ≤3 toques | §5 flujo + `CaptureSheet` + preselección categoría |
| CA-02 teclado numérico | `CaptureSheet` (keyboardType numérico, foco en monto) |
| CA-03/03b General preseleccionada / última usada | controller + tabla `prefs` en Drift (R2) |
| CA-04/04b nota opcional / 140 exactos | `Nota.create` (vacío ok, trunca a 140) |
| CA-05 aparición inmediata ≤300 ms | `expenseListProvider` (StreamProvider) sobre `watchAll()` |
| CA-06 offline | sin I/O de red por construcción |
| CA-07/07b/08/08b validación monto | `Monto.parse` + validación espejo en controller |
| CA-SEC-1 cifrado en reposo | §6 PRAGMA key + SecureKeyProvider (cierra R1; detalle → rmv-security) |
| CA-SEC-2 validación monto | `Monto` (int>0, sin float) |
| CA-SEC-3 saneamiento nota | `NoteSanitizer` (HTML + CSV) |
| CA-SEC-4 exclusión backups | referenciado a rmv-security (R2, cierra en Release) |
| CA-SEC-5 cero secretos | secret-scan en CI (rmv-devops); clave nunca embebida |
| CA-SEC-6 alcance negativo | sin vectores nuevos; STRIDE-S/E/R fuera de MVP documentado |

## 10. Riesgos de diseño

- **RD-1** SQLite3MultipleCiphers requiere bundling del binario nativo correcto por plataforma; verificar
  en build iOS/Android antes de Apply. **Medio.**
- **RD-2** El handshake `secureKeyProvider → appDatabase` es asíncrono; la UI debe manejar el estado de
  "abriendo DB" (splash/loading) para no romper el ≤300 ms de CA-05 en frío. **Bajo.**
- **RD-3** Mapeo `Expense <-> ExpenseRow` debe preservar `Monto` como int (no perder unidades). Cubrir
  con test de round-trip en el adaptador. **Bajo.**

## 11. Siguiente fase

**Tasks (rmv-requirements/rmv-orchestrator)**: descomponer en TDD. **rmv-security** debe cerrar R1/
CA-SEC-1 (gestión de clave) ANTES de Apply. **rmv-testing** define el plan que asegura ≥80% de dominio.
