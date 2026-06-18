<!--
ES: Artefacto de la fase PROPOSE del ciclo SDD para el slice ant-01-budget-persistence.
    Define el ENFOQUE técnico de ALTO NIVEL (no diseño detallado, no código, no decisión de stack).
    Rol: rmv-architect.
EN: PROPOSE-phase SDD artifact for slice ant-01-budget-persistence.
    Defines the HIGH-LEVEL technical approach (no detailed design, no code, no stack decision).
    Role: rmv-architect.
Topic-key engram / engram topic-key: rmv/antsexpenses/ant-01-budget-persistence/proposal
-->

# Propose — `ant-01-budget-persistence`

> ES: Fijar presupuesto mensual (monto + moneda local) que persiste localmente entre sesiones.
> EN: Set a monthly budget (amount + local currency) that persists locally across sessions.

> ES: **Alcance de esta fase:** enfoque técnico, drivers y CAMINOS de stack candidatos con tradeoffs.
> **NO** se decide el stack aquí — eso es el gate de stack en Design.
> EN: **Scope of this phase:** technical approach, drivers and candidate stack PATHS with tradeoffs.
> The stack is **NOT** chosen here — that is the stack gate in Design.

---

## 1. Enfoque técnico de alto nivel / High-level technical approach

**ES:** El presupuesto es un dato pequeño pero **crítico**: es el denominador del "% consumido" (DoD)
y el motor de persistencia que reusarán `ant-02..06`. Por eso el enfoque NO optimiza para "guardar un
número rápido", sino para **aislar la lógica de negocio del mecanismo de almacenamiento** y blindar la
**integridad + validación** (riesgo dominante según threat-model). Aplicamos **Clean/Hexagonal**: el
dominio no sabe NADA de cómo ni dónde se persiste.

**EN:** The budget is a small but **critical** datum: it is the denominator of the consumption % (DoD)
and the persistence engine reused by `ant-02..06`. The approach optimizes for **isolating business
logic from the storage mechanism** and hardening **integrity + input validation** (the dominant risk),
not for "save a number fast". We apply **Clean/Hexagonal**: the domain knows NOTHING about how/where it
persists.

### 1.1 Flujo conceptual / Conceptual flow

```
[ UI / entrada ]
      │  (string crudo locale-aware: "600.000" / "600,000.00")
      ▼
[ Caso de uso: SetBudget / EditBudget ]      ← orquesta, no contiene reglas de moneda
      │  invoca al dominio para construir/validar
      ▼
[ Dominio puro: Money (entero menor unidad) + Currency (ISO 4217) + Budget ]
      │  Result<Budget> | Error de validación (NUNCA persiste inválido)
      ▼
[ Puerto: BudgetRepository (interface) ]     ← contrato, no implementación
      │
      ▼
[ Adaptador de persistencia local ]          ← stack-específico (se decide en Design)
      │  serializa con VERSIÓN de esquema + lectura defensiva al rehidratar
      ▼
[ Almacenamiento privado del dispositivo ]
```

### 1.2 Principios que fija este enfoque / Principles this approach fixes

- **ES:** **Dinero como entero en la menor unidad** (centavos) o Decimal — **nunca float binario**
  (C1 del threat-model). El parseo locale-aware ocurre en el **borde** y se normaliza a un valor
  canónico antes de entrar al dominio. | **EN:** Money as integer minor-unit (cents) or Decimal —
  never binary float (C1). Locale-aware parsing happens at the **edge** and normalizes to a canonical
  value before entering the domain.
- **ES:** **Moneda como tipo cerrado** validado contra ISO 4217 (C2); nunca texto libre.
  | **EN:** Currency as a closed type validated against ISO 4217 (C2); never free text.
- **ES:** **Lectura defensiva + default seguro + versionado de esquema** (C3): rehidratar un store
  ausente/corrupto degrada a estado "sin presupuesto", nunca crashea ni produce un % basura (R4, AC6).
  | **EN:** Defensive read + safe default + schema versioning (C3): a missing/corrupt store degrades
  to "no budget", never crashes nor yields a garbage % (R4, AC6).
- **ES:** **Storage privado de la app** (C4), datos minimizados a monto + moneda + metadata de versión
  (C5); sin logs del valor (R4 privacidad). | **EN:** App-private storage (C4), data minimized to
  amount + currency + version metadata (C5); never log the value.
- **ES:** **El puerto es el único punto de contacto** con el stack de persistencia → el stack se puede
  decidir/cambiar en Design sin tocar el dominio ni los casos de uso (testabilidad ≥80% con dobles).
  | **EN:** The port is the only contact point with the persistence stack → the stack can be chosen/
  swapped in Design without touching domain or use cases (≥80% coverage via test doubles).

---

## 2. Drivers arquitectónicos y límites / Architectural drivers & boundaries

### 2.1 Qué optimiza este MVP / What this MVP optimizes (en orden / in order)

1. **Integridad y validación del dato** — riesgo dominante (R2, R4). Un presupuesto inválido o corrupto
   envenena todo el `ant-04`. / Data integrity & validation — the dominant risk.
2. **Testabilidad ≥80% de la lógica de negocio** (DoD). Lógica pura, sin I/O, testeable sin dispositivo.
   / ≥80% unit coverage of business logic (DoD): pure logic, no I/O, device-free tests.
3. **Aislamiento dominio ↔ storage** para que el motor de persistencia se reuse y evolucione barato
   (R6: migración futura). / Domain↔storage isolation so the engine is reused and evolves cheaply.
4. **Fricción mínima de captura (<10s)** — el enfoque no debe imponer onboarding bloqueante (AC5).
   / Minimal capture friction (<10s) — no blocking onboarding.
5. **Local-only / privacidad** — cero red, datos en storage privado, sin telemetría del valor (R1, R4).
   / Local-only / privacy — zero network, app-private storage, no value telemetry.

> ES: **No-objetivos de este MVP:** sync multi-dispositivo, backup en nube, multimoneda simultáneo,
> presupuesto por categoría, rollover mensual (a confirmar en Spec). | EN: Non-goals: multi-device sync,
> cloud backup, simultaneous multi-currency, per-category budget, monthly rollover (TBD in Spec).

### 2.2 Límites y capas propuestos (alto nivel) / Proposed boundaries & layers (high level)

| Capa / Layer | Responsabilidad / Responsibility | Conoce el stack? / Stack-aware? |
|---|---|---|
| **Dominio / Domain** | `Money`, `Currency`, `Budget`; reglas de validación (>0, tope, ISO 4217). Puro, sin I/O. | NO |
| **Aplicación / Application** | Casos de uso `SetBudget`, `EditBudget`, `GetBudget`; orquesta dominio + puerto; devuelve `Result`. | NO |
| **Puertos / Ports** | `BudgetRepository` (save/load), `Clock`/locale provider si hace falta. Contratos. | NO |
| **Adaptadores / Adapters** | Implementación de persistencia local (serialización + versión + lectura defensiva). | **SÍ** |
| **Presentación / Presentation** | Captura del monto (parseo locale-aware en el borde), selección de moneda, estado "sin presupuesto". | **SÍ** |

> ES: La frontera **Puerto/Adaptador** es la línea de stack-agnosticismo: por encima, todo se decide
> ahora y se testea sin dispositivo; por debajo, lo decide el gate de stack en Design.
> EN: The Port/Adapter boundary is the stack-agnostic line: above it, decided now and device-free
> tested; below it, decided by the stack gate in Design.

---

## 3. Opciones de stack candidatas / Candidate stack options (FAMILIAS, no decisión)

> ES: Se enumeran CAMINOS viables por capa para una app **móvil local-only**, con tradeoffs y qué debe
> confirmar el gate de stack en Design. Incluye ≥1 cross-platform y ≥1 nativa.
> EN: Viable PATHS per layer for a **mobile local-only** app, with tradeoffs and what the Design stack
> gate must confirm. Includes ≥1 cross-platform and ≥1 native.

### Camino A — Cross-platform "managed" (React Native / Expo) · *recomendación tentativa al gate*
| Capa | Candidatos | Tradeoffs |
|---|---|---|
| UI | React Native (Expo) | + Un solo código iOS/Android, ecosistema enorme, iteración rápida (encaja con fricción <10s). − Capa puente; cuidado con dependencias nativas. |
| Estado | Zustand / Redux Toolkit / Context | + Maduros, testeables en JS puro. − Elegir el más simple para un dato pequeño. |
| Persistencia local | `expo-secure-store` (cifrado, ideal para C4) / AsyncStorage / SQLite (`expo-sqlite`/op-sqlite) | + SecureStore cubre cifrado en reposo casi gratis; SQLite si los slices futuros crecen. − AsyncStorage no cifra; SecureStore tiene límite de tamaño. |
| Testing | Jest + React Native Testing Library | + Dominio en TS puro testeable sin emulador → habilita ≥80% barato. |
| Empaquetado | Expo EAS Build | + Build/firma gestionada sin Xcode/Android Studio local. − Dependencia de servicio. |

**Por qué al gate / Why to the gate:** mejor relación esfuerzo↔alcance para un MVP local-only de un solo
desarrollador; el dominio en TypeScript puro hace trivial el ≥80% y mantiene el stack confinado bajo el puerto.

### Camino B — Cross-platform "compiled" (Flutter)
| Capa | Candidatos | Tradeoffs |
|---|---|---|
| UI | Flutter (Dart) | + Render propio consistente, gran rendimiento, excelente tooling. − Otro lenguaje (Dart); equipo debe conocerlo. |
| Estado | Riverpod / Bloc | + Patrones muy testeables y bien documentados. |
| Persistencia local | `flutter_secure_storage` (C4) / Drift o `sqflite` (SQLite) / Hive | + SecureStorage para cifrado; Drift da SQL tipado para crecer. − Hive/NoSQL puede facilitar migraciones mal versionadas (R6). |
| Testing | `flutter test` + mocktail | + Dominio en Dart puro testeable sin dispositivo → ≥80% alcanzable. |
| Empaquetado | Flutter build (iOS/Android) | + Maduro. − Requiere toolchains nativas locales. |

**Tradeoff vs A:** mejor rendimiento/consistencia visual, pero introduce Dart y toolchains nativas; ventaja
marginal para un dato tan pequeño en el MVP.

### Camino C — Nativa por plataforma (Kotlin/Android + Swift/iOS)
| Capa | Candidatos | Tradeoffs |
|---|---|---|
| UI | Jetpack Compose (Android) / SwiftUI (iOS) | + Máxima integración y UX nativa. − **Dos bases de código** = doble costo, contra un MVP de un solo dev. |
| Estado | ViewModel/StateFlow (Android) / Observation (iOS) | + Idiomático y testeable. |
| Persistencia local | DataStore/Room + **EncryptedSharedPreferences** (Android) / SwiftData/Core Data + **Keychain** (iOS) | + Acceso de primera clase a Keystore/Keychain (C4 nativo y fuerte). − Implementar el puerto dos veces. |
| Testing | JUnit/Turbine (Android) / XCTest (iOS) | + Excelente, pero el costo de cobertura se duplica. |
| Empaquetado | Gradle / Xcode | + Control total. − Más fricción de setup. |

**Tradeoff vs A/B:** mejor seguridad de plataforma y UX, pero **duplica el trabajo y la superficie de
cobertura**; difícil de justificar para este MVP salvo requisito nativo fuerte (no presente en el Charter).

> **Recomendación tentativa al gate de stack (Design):** **Camino A (React Native + Expo)** como base,
> con **persistencia local a confirmar entre `expo-secure-store` (cifrado, alineado con C4) y SQLite**
> según cuánto crezcan `ant-02..06`. Camino B es el contendiente serio si se prioriza rendimiento/consistencia.
> Camino C solo si aparece un requisito nativo no contemplado.
> *(Recomendación, NO decisión — la cierra el humano en el gate.)*

---

## 4. Decisiones que el gate de stack y Design deben cerrar / Decisions for the gate & Design

| # | Decisión / Decision | Dónde / Where | Liga con / Links |
|:-:|---|---|---|
| D1 | Stack final por capa (UI, estado, persistencia, testing, empaquetado). | Gate de stack (Design) | §3 |
| D2 | Representación del dinero: entero menor-unidad vs Decimal; tope máximo; ¿decimales según moneda? | Design + Data | C1 / R2 / Q3 explore |
| D3 | Mecanismo de persistencia local concreto y **si se cifra en reposo** (defensa en profundidad). | Design | C4 / R1 / R5 |
| D4 | **Formato del registro persistido + versión de esquema** y estrategia de migración para `ant-02..06`. | Design + Data | C3 / R6 |
| D5 | Estrategia de **lectura defensiva/rehidratación** y mapeo a estado "sin presupuesto". | Design | C3 / R4 / AC6 |
| D6 | Fuente y validación de la lista de monedas (ISO 4217 curada vs locale del dispositivo). | Spec → Design | C2 / R3 / Q4–Q5 explore |
| D7 | Inclusión o exclusión del dato en **backups del SO**. | Design | C5 / R6 |

---

## 5. Riesgos / Risks (heredados de Explore + threat-model, lente arquitectónica)

| # | Riesgo / Risk | Mitigación de enfoque (alto nivel) / Approach-level mitigation |
|:-:|---|---|
| RA1 | Acoplar dominio al stack de persistencia (encarece `ant-02..06`). | Puerto `BudgetRepository`; el stack vive solo en el adaptador. |
| RA2 | Imprecisión monetaria por float (R2). | Dinero entero/Decimal canónico; parseo locale-aware solo en el borde. |
| RA3 | Crash/`% basura` al rehidratar store corrupto (R4, AC6). | Lectura defensiva + default seguro + versionado de esquema (C3). |
| RA4 | Esquema mal versionado bloquea migraciones futuras (R6). | Decidir formato + versión en Design ANTES de implementar (D4). |
| RA5 | Cobertura <80% por lógica enredada con I/O. | Lógica pura en dominio/aplicación; adaptador delgado y mockeable. |
| RA6 | Elegir stack por moda y no por driver → sobrecosto. | Gate de stack explícito con ADRs y confirmación humana en Design. |

---

## 6. Siguiente fase / Next phase

ES: **Spec** (rmv-requirements + rmv-qa) cierra las preguntas abiertas del Explore (§4) y formaliza ACs.
Luego **Design** (rmv-architect): **gate de stack** con ADRs por capa + confirmación humana, y el diseño
detallado de dominio/puerto/adaptador. **rmv-data** define el formato y versión del registro persistido.
EN: **Spec** resolves Explore open questions and formalizes ACs. Then **Design**: stack gate with per-layer
ADRs + human confirmation, plus detailed domain/port/adapter design. **rmv-data** defines record format/version.
