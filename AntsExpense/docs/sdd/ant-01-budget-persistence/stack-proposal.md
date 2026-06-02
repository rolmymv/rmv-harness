<!--
topic-key: rmv/antsexpenses/stack
artifact: stack-proposal
phase: Design (Stack Gate, greenfield)
role: rmv-architect
slice: ant-01-budget-persistence
status: APPROVED — human OK 2026-06-01
-->

> ## ✅ Veredicto del Gate / Gate verdict (2026-06-01)
> ES: **APROBADO por el humano.** Stack target = RN/Expo + TS. Decisión de alcance para
> `ant-01`: se implementa el **core en TS ejecutable en Node** (domain + application +
> persistencia SQLite con fake repo) para ejercitar el ciclo completo incl. UAT en vivo;
> la **UI React Native se difiere** a un slice posterior. En consecuencia, `rmv-uxui` +
> `rmv-figma` y el **gate de wireframe quedan WAIVED** para `ant-01` (sin superficie UI);
> se activan en el slice que entregue la UI. "Sin cifrado en reposo" en MVP queda
> pendiente de ratificación de `rmv-security` en el threat-model STRIDE.
> EN: **Human-approved.** Target stack RN/Expo + TS. For `ant-01`, implement the TS core
> runnable in Node; defer the React Native UI to a later slice. UX/Figma + wireframe gate
> WAIVED for `ant-01` (no UI surface). MVP "no at-rest encryption" pending rmv-security sign-off.

# AntsExpenses — Propuesta de Stack / Stack Proposal

> ES: Artefacto del **Stack Gate** (greenfield). Propone el stack COHERENTE por capa, cada
> decisión con su ADR. Requiere **OK humano** antes de escribir el design doc. NO es código.
>
> EN: **Stack Gate** artifact (greenfield). Proposes a COHERENT per-layer stack, each decision
> with its ADR. Requires **human OK** before writing the design doc. This is NOT code.

## Charter (resumen / summary)

- ES: App **móvil** de gastos hormiga. Persistencia **LOCAL** en el dispositivo. **SIN** cuenta,
  **SIN** backend, **SIN** nube. Usuario común; captura de un gasto en **<10s**. Un solo
  desarrollador, MVP.
- EN: **Mobile** micro-expenses app. **LOCAL** on-device persistence. **NO** account, **NO**
  backend, **NO** cloud. Everyday user; expense capture in **<10s**. Single developer, MVP.

**DoD:** ≥80% cobertura unitaria de lógica de negocio · datos sobreviven cierre/reapertura ·
0 crashes en happy-path. / ≥80% unit coverage of business logic · data survives close/reopen ·
0 crashes on happy-path.

**Arquitectura base / Base architecture (heredada de Propose):** Clean/Hexagonal — dominio puro
+ caso de uso + puerto `BudgetRepository` + adaptador local. El dominio NO conoce el framework de
UI ni el motor de persistencia. / The domain knows neither the UI framework nor the persistence
engine.

---

## Principio rector / Guiding principle

> ES: La decisión que MÁS importa para el DoD es que **la lógica de negocio (dominio) sea código
> puro y portable**, independiente del framework. Por eso el stack se ordena de modo que el dominio
> sea trivial de testear (≥80%) y que la persistencia sea un detalle reemplazable detrás de un
> puerto.
>
> EN: The decision that matters MOST for the DoD is that **business logic (domain) be pure,
> portable code**, framework-independent. The stack is ordered so the domain is trivial to test
> (≥80%) and persistence is a replaceable detail behind a port.

---

## Capa 1 — Lenguaje + framework de UI móvil / Mobile UI language + framework

- **Recomendado / Recommended:** **TypeScript + React Native vía Expo (managed)**.
- **Alternativas:** B) Flutter (Dart) · C) Nativo dual (Kotlin/Compose + Swift/SwiftUI).
- **Tradeoff (1 línea):** RN/Expo da dominio en TS puro testeable sin emulador y un solo lenguaje
  para un dev solo; Flutter rinde mejor pero es otro ecosistema; nativo dual duplica el esfuerzo.

### ADR-001 — Lenguaje y framework de UI / UI language & framework
- **Contexto / Context:** App móvil iOS+Android, un solo desarrollador, MVP, dominio que debe
  alcanzar ≥80% de cobertura. Se valora velocidad de iteración y un único lenguaje de punta a punta.
- **Decisión / Decision:** TypeScript con React Native sobre Expo (flujo *managed*). El dominio y
  los casos de uso se escriben en **TS puro** (sin imports de React ni de RN), testeable en Node.
- **Consecuencias / Consequences:**
  - (+) Un solo lenguaje (dominio, UI, tests). Dominio testeable en Node sin emulador → ≥80% trivial.
  - (+) Expo managed elimina configuración nativa para el MVP; OTA y build en la nube de Expo (EAS).
  - (−) Capa nativa abstraída: si más adelante se necesita un módulo nativo no soportado, hay que
    pasar a *bare* / *prebuild* (reversible pero con costo — ver ADR-006).
  - (−) Rendimiento de RN < nativo; para gastos hormiga (listas/forms simples) es irrelevante.

---

## Capa 2 — Gestión de estado / State management

- **Recomendado / Recommended:** **Zustand** para estado de UI/sesión + **TanStack Query**
  (React Query) opcional para orquestar lecturas/escrituras asíncronas contra el repositorio local.
- **Alternativas:** B) Context API + `useReducer` (cero dependencias) · C) Redux Toolkit.
- **Tradeoff (1 línea):** Zustand es mínimo y sin boilerplate (ideal dev solo); Context escala mal
  con re-renders; Redux Toolkit es robusto pero pesado para un MVP de una sola pantalla de captura.

### ADR-002 — Gestión de estado / State management
- **Contexto / Context:** El estado relevante es pequeño (lista de gastos, total, filtros). La
  lógica de negocio vive en el dominio, NO en el store; el store solo refleja estado de UI.
- **Decisión / Decision:** Zustand como store de UI. Las mutaciones de negocio pasan por casos de
  uso del dominio; el store solo guarda el resultado. TanStack Query se adopta solo si la
  asincronía de la persistencia (SQLite) lo justifica.
- **Consecuencias / Consequences:**
  - (+) Mínimo boilerplate; el store no contiene reglas → no contamina la cobertura del dominio.
  - (+) Fácil de reemplazar: el store depende del puerto, no al revés.
  - (−) Zustand es dependencia externa (riesgo bajo, muy estable). Context evitaría la dep pero
    empeora ergonomía y rendimiento.

---

## Capa 3 — Persistencia local / Local persistence (¿cifrado en reposo? / encryption at rest?)

- **Recomendado / Recommended:** **SQLite vía `expo-sqlite`** detrás del puerto `BudgetRepository`.
  **Sin cifrado en reposo en el MVP** (ver decisión humana abajo).
- **Alternativas:** B) `expo-secure-store` (solo claves, no apto como base de datos) · C)
  AsyncStorage / archivo JSON · D) WatermelonDB / Realm.
- **Tradeoff (1 línea):** SQLite escala a cientos/miles de gastos con consultas/agregaciones reales;
  secure-store es para secretos pequeños (NO base de datos); JSON/AsyncStorage no consulta ni agrega.

### ADR-003 — Motor de persistencia local / Local persistence engine
- **Contexto / Context:** Datos deben **sobrevivir cierre/reapertura** (DoD). Se esperan muchos
  gastos pequeños y reportes/agregaciones (total por día/categoría). NO hay backend ni nube.
- **Decisión / Decision:** SQLite con `expo-sqlite`, encapsulado tras el puerto `BudgetRepository`.
  El dominio nunca ve SQL; el adaptador SQLite implementa el puerto. Tests del dominio usan un
  adaptador en memoria (fake) → cobertura sin tocar el disco.
- **Consecuencias / Consequences:**
  - (+) Consultas y agregaciones nativas para reportes de gastos hormiga.
  - (+) Puerto + adaptador en memoria → dominio 100% testeable sin device; cumple ≥80% holgado.
  - (−) Esquema y migraciones a mantener (mínimo para el MVP: 1 tabla `expenses`).
  - (−) Caro de revertir si se eligiera mal (migrar datos de usuarios). Mitigado por el puerto.

**Cifrado en reposo / Encryption at rest:** ES: Los datos son montos de gastos personales sin
PII fuerte (sin nombre, sin cuenta). El cifrado de DB (SQLCipher / `expo-sqlite` con clave) añade
complejidad (gestión de clave en `expo-secure-store`) que **no aporta al happy-path del MVP**.
Recomendación: **diferir** el cifrado y depender del *sandbox* del SO; **dejarlo como decisión
humana explícita** por ser sensible. / EN: Data are personal expense amounts without strong PII;
DB encryption adds key-management complexity that does not serve the MVP happy-path. Recommend
deferring; flag as an explicit human decision.

---

## Capa 4 — Representación del dinero / Money representation

- **Recomendado / Recommended:** **Entero en la menor unidad (céntimos)** — `amountMinor: number`
  + código de moneda, con un Value Object `Money` en el dominio. **NO usar `number` con decimales.**
- **Alternativas:** B) `Decimal` vía librería (`dinero.js` / `decimal.js`) · C) float/`number`
  decimal (DESCARTADO).
- **Tradeoff (1 línea):** El entero menor-unidad elimina errores de coma flotante con cero
  dependencias; `Decimal` es más expresivo pero suma una librería; float corrompe sumas (0.1+0.2).

### ADR-004 — Representación del dinero / Money representation
- **Contexto / Context:** Gastos hormiga = MUCHAS sumas pequeñas. La precisión del total es
  crítica (correctness y confianza del usuario). JS `number` es IEEE-754 → errores de redondeo.
- **Decisión / Decision:** Value Object `Money` en el dominio que almacena **enteros en la menor
  unidad** (céntimos) más `currency`. Toda aritmética ocurre en enteros; el formateo a decimal es
  responsabilidad de la capa de presentación (`Intl.NumberFormat`).
- **Consecuencias / Consequences:**
  - (+) Aritmética exacta, sin dependencias, fácil de testear (objetivo directo del ≥80%).
  - (+) Persistencia simple: se guarda un `INTEGER` en SQLite.
  - (−) Hay que centralizar parseo/format en los bordes; el dominio prohíbe floats (regla a testear).
  - (−) Multi-moneda real (FX) queda fuera del MVP; el VO ya deja `currency` listo para el futuro.

---

## Capa 5 — Framework de testing / Testing framework (≥80% dominio)

- **Recomendado / Recommended:** **Vitest** para dominio + casos de uso (tests rápidos en Node) y
  **React Native Testing Library** sobre el runner de Vitest/Jest para componentes clave.
- **Alternativas:** B) Jest (estándar histórico de RN) · C) Node `node:test` nativo.
- **Tradeoff (1 línea):** Vitest es muy rápido y con cobertura integrada (c8/istanbul) ideal para el
  dominio puro; Jest tiene mejor soporte RN out-of-the-box pero es más lento; `node:test` es austero.

### ADR-005 — Framework de testing / Testing framework
- **Contexto / Context:** El DoD exige **≥80% de cobertura de la lógica de negocio**. El dominio es
  TS puro sin React → se puede testear en Node, fuera del runtime de RN.
- **Decisión / Decision:** Vitest como runner principal con reporte de cobertura (umbral 80% en
  `domain/` y `application/`). El dominio se testea sin mocks de RN; SQLite se sustituye por el
  adaptador en memoria. Componentes críticos de UI con React Native Testing Library.
- **Consecuencias / Consequences:**
  - (+) Cobertura como *gate* configurable; feedback en milisegundos para un dev solo.
  - (+) Separación limpia: la cobertura mide el dominio, no la UI inflada.
  - (−) Vitest + RN requiere algo de config (preset/transform). Si fricciona, **fallback a Jest**
    (decisión barata de revertir).

---

## Capa 6 — Empaquetado/build y target / Packaging & build target

- **Recomendado / Recommended:** **Expo managed + EAS Build**, target **iOS y Android**.
- **Alternativas:** B) Expo *bare* / prebuild (control nativo total) · C) RN CLI puro (sin Expo).
- **Tradeoff (1 línea):** Managed elimina Xcode/Gradle del día a día (ideal dev solo); bare da
  control nativo a costa de mantenimiento; RN CLI puro es el más manual de todos.

### ADR-006 — Empaquetado y target / Packaging & target
- **Contexto / Context:** Un solo desarrollador, MVP, sin necesidades nativas exóticas
  (solo UI, SQLite y, eventualmente, secure-store). Se quiere construir iOS+Android sin fricción.
- **Decisión / Decision:** Expo *managed* con EAS para builds. Quedarse en managed mientras las
  dependencias nativas requeridas estén en el SDK de Expo (lo están: `expo-sqlite`,
  `expo-secure-store`).
- **Consecuencias / Consequences:**
  - (+) Sin tooling nativo local; builds reproducibles en EAS; OTA updates posibles.
  - (−) Si se necesita un módulo nativo fuera de Expo → migrar a *prebuild/bare*. **Reversible pero
    no trivial** → decisión humana a confirmar.
  - (−) iOS requiere cuenta de Apple Developer para build firmado/store (no para correr en Expo Go).

---

## Capa 7 — Tooling de calidad / Quality tooling (lint/format/typecheck)

- **Recomendado / Recommended:** **TypeScript `strict`** (typecheck) + **ESLint** (con regla que
  prohíbe imports de UI/persistencia dentro del dominio) + **Prettier** (formato) + **Husky +
  lint-staged** (pre-commit local).
- **Alternativas:** B) **Biome** (lint+format en una sola herramienta, muy rápido) · C) solo
  Prettier sin linter (DESCARTADO).
- **Tradeoff (1 línea):** ESLint+Prettier es el estándar con reglas de arquitectura (boundaries);
  Biome es más rápido y unificado pero con ecosistema de reglas aún menor para boundaries.

### ADR-007 — Tooling de calidad / Quality tooling
- **Contexto / Context:** Arquitectura hexagonal: hay que **proteger los límites** (el dominio no
  debe importar React/RN/SQLite). Un dev solo necesita guardrails automáticos baratos.
- **Decisión / Decision:** TS `strict`, ESLint con `eslint-plugin-boundaries` (o `import/no-restricted-paths`)
  para impedir dependencias hacia afuera del dominio, Prettier, y un hook pre-commit (Husky +
  lint-staged) que corre typecheck + lint + tests afectados. **El git lo ejecuta `rmv-vcs`**, no este rol.
- **Consecuencias / Consequences:**
  - (+) Los límites de Clean/Hexagonal se vuelven verificables, no solo aspiracionales.
  - (+) `strict` atrapa nulls/undefined antes de runtime → menos crashes (apoya "0 crashes happy-path").
  - (−) Config inicial de reglas de boundaries; se amortiza desde el primer slice.

---

## Tabla resumen del stack recomendado / Recommended stack summary

| Capa / Layer | Elección recomendada / Recommended choice |
|---|---|
| 1. Lenguaje + UI móvil / Language + mobile UI | **TypeScript + React Native (Expo managed)** |
| 2. Estado / State | **Zustand** (+ TanStack Query opcional) |
| 3. Persistencia local / Local persistence | **SQLite (`expo-sqlite`)** tras puerto `BudgetRepository`; **sin cifrado** en MVP |
| 4. Dinero / Money | **Entero menor-unidad (céntimos)** en VO `Money`; sin floats |
| 5. Testing | **Vitest** (dominio, cobertura ≥80%) + RN Testing Library (UI) |
| 6. Empaquetado/target / Packaging & target | **Expo managed + EAS Build**, iOS + Android |
| 7. Calidad / Quality | **TS strict + ESLint (boundaries) + Prettier + Husky/lint-staged** |

---

## Decisiones que requieren OK humano / Decisions requiring human OK

> ES: Ordenadas por **costo de revertir** (las caras primero). / EN: Ordered by **cost to revert**
> (expensive ones first).

1. **(ALTO costo de revertir) Framework de UI: React Native/Expo vs Flutter vs nativo.**
   Cambiar después implica reescribir UI y, en parte, la integración de persistencia. Recomendación:
   RN/Expo. **¿Aprobás RN/Expo o preferís Flutter/nativo?**
2. **(ALTO) Motor de persistencia: SQLite vs alternativa.** Migrar datos de usuarios ya instalados
   es costoso. Mitigado por el puerto `BudgetRepository`, pero la elección base importa.
   **¿OK con SQLite (`expo-sqlite`)?**
3. **(MEDIO–sensible) Cifrado en reposo: diferido en el MVP.** Decisión de seguridad/privacidad.
   Recomendación: diferir y confiar en el sandbox del SO. **¿Confirmás diferir el cifrado, o lo
   querés desde el MVP?** *(Requiere visto bueno de `rmv-security` en su gate.)*
4. **(MEDIO) Representación del dinero: entero menor-unidad (sin librería) vs `Decimal`.**
   Recomendación: entero menor-unidad. **¿OK, o preferís una librería tipo `dinero.js`?**
5. **(BAJO) Empaquetado: Expo managed (con salida a bare si hiciera falta).** Reversible con costo
   moderado. **¿OK quedarnos en managed para el MVP?**
6. **(BAJO–reversible) Estado (Zustand) y testing (Vitest).** Baratos de cambiar; se marcan como
   *defaults* sensatos. Aprobación implícita salvo objeción.

---

## Riesgos / Risks

- ES: **Vitest + React Native** puede requerir config de transform; mitigación: fallback barato a
  Jest. / EN: Vitest+RN may need transform config; cheap fallback to Jest.
- ES: **Expo managed** limita módulos nativos; si surge una necesidad nativa → migración a bare
  (no trivial). / EN: Managed limits native modules; native need → bare migration (non-trivial).
- ES: **Sin cifrado en reposo**: aceptable por baja sensibilidad, pero es decisión que debe ratificar
  `rmv-security`. / EN: No encryption at rest: acceptable given low sensitivity; must be ratified by
  rmv-security.
- ES: **Migraciones de esquema SQLite** mal gestionadas pueden perder datos (rompe DoD "datos
  sobreviven"); mitigar con migraciones versionadas y tests del adaptador. / EN: Mishandled SQLite
  migrations can lose data; mitigate with versioned migrations and adapter tests.
- ES: **iOS build firmado** exige cuenta Apple Developer (costo/tiempo) aunque el dev solo quiera
  probar en Android primero. / EN: Signed iOS builds need an Apple Developer account.

---

## Estado / Status

**PROPOSED — a la espera de OK humano (gate gestionado por el orquestador).**
El design doc + ADRs definitivos se escriben DESPUÉS de la confirmación del stack.
/ Definitive design doc + ADRs are written AFTER stack confirmation.
