<!--
ES: Artefacto de la fase SPEC del ciclo SDD para el slice ant-01-budget-persistence.
    Define el QUÉ (requisitos + criterios de aceptación testeables), NO el CÓMO.
    Roles: rmv-requirements (autor) + rmv-qa (testeabilidad de los AC).
EN: SPEC-phase SDD artifact for slice ant-01-budget-persistence.
    Defines the WHAT (requirements + testable acceptance criteria), NOT the HOW.
    Roles: rmv-requirements (author) + rmv-qa (AC testability).
Topic-key engram / engram topic-key: rmv/antsexpenses/ant-01-budget-persistence/spec
-->

# Spec — `ant-01-budget-persistence`

> ES: Fijar presupuesto mensual (monto + moneda local) que persiste localmente entre sesiones.
> EN: Set a monthly budget (amount + local currency) that persists locally across sessions.

> ES: **Alcance de esta fase:** el QUÉ debe cumplir el slice. Sin diseño técnico, sin stack, sin código.
> EN: **Scope of this phase:** the WHAT the slice must satisfy. No technical design, no stack, no code.

---

## 1. Contexto y trazabilidad al DoD / Context & DoD traceability

**ES:** El presupuesto es el **denominador** del "% consumido" (DoD) y el primer ejercicio del motor de
persistencia local que reusarán `ant-02..06`. Sin un presupuesto válido y persistido no hay "% consumido"
posible. Este slice cubre **fijar, editar, leer, resetear y persistir** monto + moneda; el cálculo y la
visualización completos del consumo son `ant-04`.

**EN:** The budget is the **denominator** of the consumption % (DoD) and the first exercise of the local
persistence engine reused by `ant-02..06`. This slice covers **set, edit, read, reset and persist**
amount + currency; full consumption calc/visualization is `ant-04`.

| DoD del Charter / Charter DoD | Cómo lo aborda este slice / How this slice addresses it | AC ligados |
|---|---|---|
| El % consumido se **habilita** con el presupuesto | Persiste un presupuesto válido (monto>0 + moneda) consumible por `ant-04` | AC-01, AC-03 |
| Los datos **sobreviven** cierre/reapertura | Persistencia local del monto + moneda + versión de esquema | AC-02, AC-05 |
| ≥80% cobertura unitaria de **lógica de negocio** | Reglas de validación/normalización testeables sin dispositivo (§4) | AC-06..AC-13 |
| Usable **sin onboarding bloqueante** | Estado "sin presupuesto" usable y claro desde el primer arranque | AC-04, AC-14 |

---

## 2. Resolución de las 7 preguntas abiertas / Resolution of the 7 open questions

> ES: Default MVP sensato + **supuesto documentado**. `[DECISIÓN HUMANA]` solo donde el default es
> reversible-pero-conviene-confirmar. Ninguna pregunta bloquea Spec con un default defendible.
> EN: Sensible MVP default + documented assumption. `[HUMAN DECISION]` only where confirmation is advised.

| # | Pregunta / Question | Resolución (default MVP) / Resolution | Supuesto / Assumption |
|:-:|---|---|---|
| **Q1** | ¿Rollover mensual o valor único? | **Valor único persistente** hasta que el usuario lo cambie. NO se modela reinicio por mes en este slice. | Rollover es OUT (v2). El label "mensual" es semántico para el usuario, no un mecanismo de reset. Liga a `ant-04`: el consumo se mide contra el valor vigente. |
| **Q2** | ¿Cambio de moneda con datos existentes? | **Reetiquetado, NO reconversión.** Al cambiar la moneda se conserva el **monto numérico tal cual** y se actualiza solo el código de moneda. No hay tasas de cambio. En ESTE slice no existen gastos previos (es el motor base), así que no hay reconversión de gastos. | El monto no se multiplica por ninguna tasa. **[DECISIÓN HUMANA]** recomendada SI un slice futuro introduce gastos en otra moneda: ahí debe decidirse advertir/migrar. Para `ant-01` el default no tiene efecto adverso. |
| **Q3** | Formato/precisión del monto | **Precisión decimal fija = 2 decimales** (menor unidad estándar). Parseo **locale-aware** (coma o punto como separador decimal/miles según locale) **normalizado a valor canónico** antes de persistir. **Tope superior = 999.999.999,99** (≈ mil millones, suficiente para cualquier presupuesto personal). | Dinero como **entero en menor unidad o Decimal, NUNCA float** (C1). Monedas sin decimales (p. ej. JPY, COP de uso común sin centavos) se tratan con 2 decimales internos pero se muestran según convención; la fijación de decimales por moneda es refinamiento de Design/Data (D2). |
| **Q4** | Fuente de la lista de monedas y default | **Lista curada de códigos ISO 4217** embebida en la app (selección cerrada). **Default = moneda derivada del locale del dispositivo** si está en la lista; si no, sin preseleccionar (usuario elige). | Sin entrada libre (C2). La lista es estática en el MVP (no se descarga). Fuente concreta y subconjunto los fija Data/Design (D6). |
| **Q5** | Definición de "moneda local" | **Código ISO 4217 (3 letras, p. ej. COP, USD)** como dato canónico persistido. El **símbolo** es solo presentación derivada del código, NO se persiste como fuente de verdad. | Persistir el código, no el símbolo, evita ambigüedad (varios países comparten "$"). |
| **Q6** | ¿Reset a "sin presupuesto" en alcance? | **SÍ, en alcance.** El usuario puede borrar/resetear el presupuesto y volver al estado "sin presupuesto" de forma explícita y confirmada. | Reset = transición controlada al estado base, no un crash ni un borrado accidental. Se exige confirmación para evitar pérdida involuntaria. |
| **Q7** | ¿Aceptable perder el presupuesto al reinstalar? | **SÍ, aceptable para el MVP.** Sin backup ni nube; el presupuesto vive en el storage privado de la app y se pierde al desinstalar. | Alineado con Charter (local-only, sin cuenta/nube). Se asume comunicado al usuario como expectativa; backup/export es OUT (futuro). |

---

## 3. Reglas de negocio explícitas / Explicit business rules

### 3.1 Monto / Amount (liga C1, R2, R3-explore)
- **BR-A1:** El monto válido es **estrictamente > 0**. Cero, negativo, vacío o no numérico es **inválido**.
- **BR-A2:** Precisión **fija a 2 decimales**; más decimales se rechazan o se truncan-con-aviso (decisión de borde, ver AC-09). El valor se almacena como **entero en menor unidad o Decimal, nunca float binario**.
- **BR-A3:** **Tope superior = 999.999.999,99**. Un monto que excede el tope es **inválido**.
- **BR-A4:** El parseo es **locale-aware**: se acepta coma o punto según el locale, se **normaliza a un valor canónico** ANTES de validar y persistir. La normalización es determinista (mismo input + mismo locale ⇒ mismo canónico).
- **BR-A5:** Un monto inválido **NUNCA se persiste**; se comunica el error sin crashear y se conserva el estado previo (presupuesto anterior o "sin presupuesto").

### 3.2 Moneda / Currency (liga C2, R3)
- **BR-C1:** La moneda es un **código ISO 4217** de una **selección cerrada**; texto libre es inválido.
- **BR-C2:** Un código que no pertenece a la lista curada es **inválido** y no se persiste.
- **BR-C3:** Al cambiar la moneda de un presupuesto existente se **reetiqueta** (Q2): el monto numérico se conserva, sin reconversión.

### 3.3 Persistencia y rehidratación / Persistence & rehydration (liga C3, C4, R4, R1)
- **BR-P1:** Un presupuesto válido se persiste en **storage privado de la app** (no world-readable, no externo).
- **BR-P2:** Solo se persisten **monto + moneda + metadatos mínimos (versión de esquema/estado)** — datos minimizados (C4/C5). No se persiste el símbolo ni datos derivados.
- **BR-P3:** El registro persistido lleva **versión de esquema** para habilitar migraciones futuras.
- **BR-P4:** **Lectura defensiva al rehidratar:** si el dato está ausente, ilegible, corrupto o falla la validación de esquema/versión ⇒ la app degrada al estado **"sin presupuesto"** sin crashear y sin exponer un % inválido.
- **BR-P5:** El monto del presupuesto **no se escribe en logs ni telemetría** (PII financiera; R4 privacidad).
- **BR-P6:** Editar reemplaza el valor vigente (no acumula histórico en este slice) y el nuevo valor también sobrevive cierre/reapertura.

### 3.4 Estado / State
- **BR-S1:** Estados válidos del presupuesto: **`sin-presupuesto`** y **`con-presupuesto`**. El reset (Q6) transiciona `con-presupuesto → sin-presupuesto` de forma explícita y confirmada.
- **BR-S2:** En `sin-presupuesto` la app es usable y comunica el estado claramente, **sin onboarding bloqueante**.

---

## 4. Criterios de aceptación testeables (Gherkin) / Testable acceptance criteria

> ES: Formato Dado/Cuando/Entonces. Cada AC es **verificable** y mapeado a una regla y/o control de
> seguridad. Los AC de seguridad C1-C4 están marcados **[SEC]**.
> EN: Given/When/Then. Each AC is verifiable and mapped to a rule and/or security control. Security ACs marked **[SEC]**.

### Happy path

**AC-01 — Fijar presupuesto por primera vez** *(BR-A1, BR-C1, DoD denominador)*
```gherkin
Dado que la app está en estado "sin-presupuesto"
Cuando el usuario ingresa un monto válido (p. ej. 600000.00) y selecciona una moneda ISO 4217 válida (COP) y guarda
Entonces el presupuesto queda persistido localmente con monto=600000.00 y moneda=COP
Y la app transiciona al estado "con-presupuesto"
```

**AC-02 — Supervivencia a cierre/reapertura** *(BR-P1, BR-P6, DoD supervivencia)*
```gherkin
Dado un presupuesto persistido con monto=600000.00 y moneda=COP
Cuando el usuario cierra completamente la app y la vuelve a abrir
Entonces se muestran exactamente monto=600000.00 y moneda=COP (sin pérdida ni alteración)
```

**AC-03 — Editar presupuesto** *(BR-P6, BR-A1)*
```gherkin
Dado un presupuesto existente con monto=500000.00 y moneda=COP
Cuando el usuario edita el monto a 600000.00 (válido) y guarda
Entonces el valor 600000.00 reemplaza al anterior
Y tras cerrar y reabrir la app el monto persistido es 600000.00
```

### Bordes / Edge cases

**AC-04 — Primer arranque usable sin onboarding bloqueante** *(BR-S2)*
```gherkin
Dado el primer arranque sin presupuesto fijado
Cuando el usuario abre la app
Entonces la app es usable y comunica con claridad el estado "sin-presupuesto"
Y no presenta ningún onboarding que bloquee el uso
```

**AC-05 — Editar y persistir el nuevo valor tras reapertura** *(BR-P6)*
```gherkin
Dado un presupuesto editado a 600000.00
Cuando el usuario cierra y reabre la app
Entonces el monto vigente persistido sigue siendo 600000.00 (no revierte al anterior)
```

**AC-06 — Reset explícito a "sin-presupuesto"** *(Q6, BR-S1)*
```gherkin
Dado un presupuesto existente con monto=600000.00 y moneda=COP
Cuando el usuario solicita resetear el presupuesto y confirma la acción
Entonces la app transiciona al estado "sin-presupuesto"
Y tras cerrar y reabrir la app el estado persistido sigue siendo "sin-presupuesto"
```

**AC-07 — Cambio de moneda reetiqueta sin reconvertir** *(Q2, BR-C3)*
```gherkin
Dado un presupuesto con monto=600000.00 y moneda=COP
Cuando el usuario cambia la moneda a USD y guarda
Entonces el monto numérico persistido sigue siendo 600000.00 (sin reconversión por tasa)
Y la moneda persistida es USD
```

### [SEC] Controles de seguridad como criterios de aceptación

**AC-08 [SEC C1] — Monto debe ser > 0** *(BR-A1, BR-A5)*
```gherkin
Dado el formulario de presupuesto
Cuando el usuario intenta guardar monto=0, monto<0, monto vacío o monto no numérico
Entonces el valor NO se persiste
Y se comunica el error sin crashear
Y se conserva el estado previo (presupuesto anterior o "sin-presupuesto")
```

**AC-09 [SEC C1] — Precisión decimal fija (2 decimales)** *(BR-A2)*
```gherkin
Dado el formulario de presupuesto
Cuando el usuario ingresa un monto con más de 2 decimales (p. ej. 100.999)
Entonces el valor se normaliza/rechaza según la regla de precisión (a 2 decimales) de forma determinista
Y nunca se persiste un valor con precisión arbitraria de punto flotante
```

**AC-10 [SEC C1] — Tope máximo del monto** *(BR-A3)*
```gherkin
Dado el formulario de presupuesto
Cuando el usuario ingresa un monto que excede 999999999.99
Entonces el valor NO se persiste
Y se comunica que excede el tope permitido, sin crashear
```

**AC-11 [SEC C1] — Parseo locale-aware normalizado** *(BR-A4)*
```gherkin
Dado un dispositivo con locale que usa coma como separador decimal (es-CO/es-ES)
Cuando el usuario ingresa "600.000,50"
Entonces el monto se normaliza al valor canónico 600000.50 antes de validar y persistir
Y dado un locale con punto decimal (en-US) e input "600,000.50" el canónico resultante es idéntico 600000.50
```

**AC-12 [SEC C1] — Dinero nunca como float binario** *(BR-A2)*
```gherkin
Dado un monto como 0.1 + 0.2 ingresado/operado por la lógica de negocio
Cuando se normaliza y persiste el monto
Entonces el valor almacenado es exacto (entero menor-unidad o Decimal), sin error de representación float (p. ej. 0.30000000000000004)
```

**AC-13 [SEC C2] — Moneda validada contra ISO 4217 (selección cerrada)** *(BR-C1, BR-C2)*
```gherkin
Dado el selector de moneda
Cuando se intenta fijar una moneda que NO pertenece a la lista ISO 4217 curada (p. ej. "XYZ" o texto libre "pesos")
Entonces el valor NO se persiste
Y solo se aceptan códigos de la selección cerrada (COP, USD, EUR, ...)
```

**AC-14 [SEC C3] — Rehidratación defensiva ante dato inválido/ausente** *(BR-P4, R4, AC6-explore)*
```gherkin
Dado que el almacenamiento local está ausente, vacío, corrupto o con un esquema de versión desconocida
Cuando la app arranca e intenta rehidratar el presupuesto
Entonces degrada al estado "sin-presupuesto" sin crashear
Y no muestra ningún monto ni % derivado de un dato inválido
```

**AC-15 [SEC C3] — Esquema versionado en el registro persistido** *(BR-P3)*
```gherkin
Dado un presupuesto persistido
Cuando se inspecciona el registro almacenado
Entonces incluye un campo de versión de esquema
Y la rehidratación valida esa versión antes de aceptar el dato
```

**AC-16 [SEC C4] — Storage privado y datos minimizados** *(BR-P1, BR-P2, BR-P5)*
```gherkin
Dado un presupuesto persistido
Cuando se examina qué y dónde se almacena
Entonces el registro reside en storage privado de la app (no world-readable, no externo)
Y solo contiene monto + moneda + metadatos de versión (sin datos de más)
Y el monto no aparece en logs ni telemetría
```

---

## 5. Alcance IN / OUT del slice / Slice scope

### IN (en alcance)
- Fijar, editar, leer (rehidratar) y **resetear** el presupuesto (monto + moneda).
- Persistencia local con versión de esquema y lectura defensiva.
- Validación de monto (>0, tope, precisión, locale) y moneda (ISO 4217 cerrada).
- Estado "sin-presupuesto" usable sin onboarding bloqueante.

### OUT (fuera de alcance — futuro/otros slices)
- Cálculo y visualización completos del "% consumido" → **`ant-04`** (este slice solo lo *habilita*).
- Rollover/reinicio mensual del presupuesto (Q1) → v2.
- Multimoneda simultáneo y reconversión por tasas de cambio (Q2) → futuro.
- Presupuesto por categoría o múltiples presupuestos → v2.
- Backup, export o sync en nube/multi-dispositivo (Q7) → futuro.
- Cifrado en reposo: **defensa en profundidad opcional**, decisión de Design (C4/D3), no requisito duro de este slice.

---

## 6. Datos de prueba sugeridos / Suggested test data

> ES: Insumo para `rmv-testing` (≥80% lógica de negocio) y `rmv-qa`. EN: Input for rmv-testing & rmv-qa.

### Montos válidos / Valid amounts
| Caso | Input | Locale | Canónico esperado |
|---|---|---|---|
| Mínimo positivo | `0.01` | en-US | 0.01 |
| Típico CO | `600.000` | es-CO | 600000.00 |
| Con decimales CO | `600.000,50` | es-CO | 600000.50 |
| Con decimales US | `600,000.50` | en-US | 600000.50 |
| En el tope | `999999999.99` | en-US | 999999999.99 |

### Montos inválidos / Invalid amounts (no deben persistir)
| Caso | Input | Razón |
|---|---|---|
| Cero | `0` | BR-A1 (>0) |
| Negativo | `-100` | BR-A1 |
| Vacío | `` (vacío) | BR-A1 |
| No numérico | `abc` / `1.2.3.4` | BR-A1/BR-A4 |
| Excede tope | `1000000000.00` | BR-A3 |
| Float trap | `0.1 + 0.2` | BR-A2/AC-12 (debe dar 0.30 exacto) |

### Monedas / Currencies
| Caso | Input | Resultado |
|---|---|---|
| Válida CO | `COP` | aceptada |
| Válida US | `USD` | aceptada |
| Válida EU | `EUR` | aceptada |
| Inválida código | `XYZ` | rechazada (no ISO 4217 curada) |
| Inválida texto libre | `pesos` | rechazada (C2) |
| Vacía | `` | rechazada |

### Persistencia / Persistence
| Caso | Estado del store | Resultado esperado |
|---|---|---|
| Store ausente | inexistente | estado "sin-presupuesto", sin crash (AC-14) |
| Store corrupto | bytes/JSON inválido | estado "sin-presupuesto", sin crash (AC-14) |
| Versión desconocida | versión futura/no soportada | estado "sin-presupuesto", sin crash (AC-14/AC-15) |
| Round-trip válido | monto+moneda+versión OK | rehidrata idéntico (AC-02) |

---

## 7. Riesgos abiertos para Design / Open risks for Design

| # | Riesgo / Risk | Decisión que lo cierra / Decision |
|:-:|---|---|
| RS1 | Decimales por moneda (JPY/COP sin centavos) tratados uniforme a 2 dec. | Data/Design D2: ¿precisión por moneda o uniforme? |
| RS2 | Subconjunto y fuente concreta de la lista ISO 4217. | Data/Design D6. |
| RS3 | Reconversión futura al cambiar moneda con gastos existentes (Q2). | **[DECISIÓN HUMANA]** diferida al slice que introduzca gastos multimoneda. |
| RS4 | Cifrado en reposo como defensa en profundidad (C4). | Design D3 (opcional, no bloquea este slice). |
| RS5 | Inclusión del dato en backups del SO (Q7/C5). | Design D7. |

---

## 8. Siguiente fase / Next phase

ES: **Design** (rmv-architect): gate de stack con ADRs por capa + confirmación humana, diseño detallado
dominio/puerto/adaptador. **rmv-data** define formato y versión del registro persistido. **rmv-testing**
deriva el plan de pruebas desde los AC de esta spec (objetivo ≥80% lógica de negocio).
EN: **Design**: stack gate + detailed domain/port/adapter design. **rmv-data** defines record format/version.
**rmv-testing** derives the test plan from these ACs (≥80% business-logic coverage).
