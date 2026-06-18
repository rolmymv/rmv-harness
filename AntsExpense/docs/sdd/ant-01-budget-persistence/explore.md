<!--
ES: Artefacto de la fase EXPLORE del ciclo SDD para el slice ant-01-budget-persistence.
    Enmarca el PROBLEMA (no la solución). Rol: rmv-requirements.
EN: EXPLORE-phase SDD artifact for slice ant-01-budget-persistence.
    Frames the PROBLEM (not the solution). Role: rmv-requirements.
Topic-key engram / engram topic-key: rmv/antsexpenses/ant-01-budget-persistence/explore
-->

# Explore — `ant-01-budget-persistence`

> ES: Configurar presupuesto mensual + persistencia local base.
> EN: Configure monthly budget + base local persistence.

## 1. Entendimiento del problema y del usuario / Problem & user understanding

**ES:** El usuario del común necesita un punto de referencia contra el cual medir sus gastos
hormiga: un **presupuesto mensual** expresado como un **monto** en su **moneda local**. Hoy ese
valor no existe en la app, así que no hay "% consumido" posible. Además, como AntsExpenses es
**local-only, sin cuenta y sin backend**, el presupuesto debe **sobrevivir al cierre y reapertura**
de la app usando exclusivamente el almacenamiento del dispositivo. Este slice de-riesga ese motor de
persistencia, del cual depende todo el DoD (consumo en tiempo real y supervivencia de datos).

**EN:** The everyday user needs a baseline to measure ant-expenses against: a **monthly budget** as
an **amount** in their **local currency**. That value does not exist yet, so no consumption % is
possible. Because AntsExpenses is **local-only, no account, no backend**, the budget must **survive
app close/reopen** using device storage only. This slice de-risks the persistence engine the whole
DoD depends on.

**Quién / Who:** persona sin conocimiento financiero, en el celular, que quiere fricción mínima y
**ningún onboarding bloqueante**. / Non-financial user, mobile, minimal friction, **no blocking onboarding**.

**Por qué importa / Why it matters:** sin un presupuesto persistido no hay denominador para el "%
consumido", que es el corazón del valor del MVP. / No persisted budget = no denominator for the
consumption %, the heart of the MVP value.

## 2. Historias y escenarios / Stories & scenarios

### Happy path
- **ES:** Como usuario, abro la app por primera vez, ingreso un monto de presupuesto y selecciono mi
  moneda local; el valor queda guardado y sigue ahí cuando vuelvo a abrir la app.
  **EN:** As a user, on first open I enter a budget amount and pick my local currency; the value is
  saved and is still there when I reopen the app.

### Bordes / Edge cases
- **Primera vez sin presupuesto / First run, no budget:** la app debe ser usable y comunicar con
  claridad que aún no hay presupuesto fijado, sin bloquear ni crashear. / App usable, clearly signals
  "no budget yet", never blocks or crashes.
- **Editar presupuesto / Edit budget:** el usuario cambia el monto (p. ej. de 500.000 a 600.000); el
  nuevo valor reemplaza al anterior y también sobrevive el cierre/reapertura. / New value replaces the
  old one and also survives close/reopen.
- **Moneda / Currency:** el usuario elige una moneda local al fijar el presupuesto; esa elección
  persiste. (Charter: **sin multimoneda simultáneo** — una sola moneda activa.) / Chosen local currency
  persists; **no simultaneous multi-currency** per Charter.
- **Cambiar moneda con presupuesto existente / Change currency with existing budget:** ¿se reinterpreta
  el monto, se conserva tal cual, o se pide reconfirmar? — **pregunta abierta** (ver §4).
- **Valor inválido / Invalid input:** monto vacío, cero, negativo o no numérico no debe guardarse como
  presupuesto válido. / Empty, zero, negative or non-numeric must not persist as a valid budget.
- **Reapertura tras almacenamiento ausente o ilegible / Reopen with missing/unreadable storage:** la
  app debe degradar a "sin presupuesto" sin crashear (ver superficie de riesgo §5). / Degrade to
  "no budget" without crashing.

## 3. Supuestos y restricciones / Assumptions & constraints

Derivados del Charter / Derived from Charter:
- **Local-only:** persistencia exclusiva en el dispositivo. **Sin backend, sin nube, sin sync.**
- **Sin auth / No auth:** ninguna cuenta ni login; el presupuesto pertenece al dispositivo/instalación.
- **Sin onboarding bloqueante / No blocking onboarding:** usable desde el primer arranque.
- **Móvil / Mobile:** captura y edición pensadas para celular, fricción mínima.
- **Una sola moneda activa / Single active currency:** sin multimoneda simultáneo (Charter OUT).
- **Un solo presupuesto general / Single general budget:** sin múltiples presupuestos ni
  presupuesto-por-categoría (eso es v2 / Charter OUT).
- **Alcance del slice / Slice scope:** este slice cubre **fijar, editar y persistir** monto + moneda.
  El cálculo del "% consumido" se habilita aquí pero su visualización completa es `ant-04`.

Supuestos a confirmar / Assumptions to confirm:
- El presupuesto es **mensual** pero por ahora **no** se modela el "reinicio por mes" (rollover); se
  asume un único valor vigente. A confirmar en Spec. / Monthly label but no month-rollover modeled yet.
- "Moneda local" se asume como **selección de un código/símbolo de moneda**, sin tasas de cambio.

## 4. Preguntas abiertas / Open questions (a resolver en Spec)

1. **Reinicio mensual / Monthly reset:** ¿el presupuesto "mensual" se reinicia cada mes o es un valor
   persistente único hasta que el usuario lo cambie? (Impacta el modelo de datos y `ant-04`.)
2. **Cambio de moneda con datos existentes / Currency change with data:** al cambiar moneda, ¿se
   conserva el monto numérico tal cual, se pide reconfirmar, o se advierte que los gastos previos
   quedaron en otra moneda?
3. **Formato y precisión del monto / Amount format & precision:** ¿decimales permitidos?, ¿separadores
   de miles según locale?, ¿límite superior razonable?
4. **Fuente de la lista de monedas / Currency source:** ¿lista fija curada, moneda derivada del locale
   del dispositivo, o entrada libre? ¿Default sugerido?
5. **Definición de "moneda local" / "Local currency" meaning:** ¿código ISO (COP, USD), símbolo, o ambos?
6. **Comportamiento al borrar/resetear / Clear/reset behavior:** ¿el usuario puede borrar el presupuesto
   y volver al estado "sin presupuesto"? ¿Está en alcance de este slice?
7. **Multi-dispositivo / instalación nueva:** se asume que reinstalar la app pierde el presupuesto (sin
   backup). ¿Aceptable para el MVP? (Probablemente sí por Charter, pero conviene declararlo.)

## 5. Superficie de riesgo inicial / Initial risk surface (negocio + datos)

> ES: Alto nivel, óptica de negocio/datos. El threat-model formal lo hace rmv-security en Spec/Design.
> EN: High level, business/data lens. Formal threat model is rmv-security's job in Spec/Design.

| # | Riesgo / Risk | Naturaleza / Nature | Impacto de negocio / Business impact |
|:-:|---|---|---|
| R1 | **Pérdida del presupuesto** al actualizar/reinstalar la app o limpiar datos | Persistencia local | El usuario pierde su referencia; rompe el "% consumido" y la confianza. Probablemente aceptable en MVP (sin backup) pero debe comunicarse. |
| R2 | **Corrupción del almacenamiento local** (lectura devuelve dato inválido/ilegible) | Integridad de datos | La app debe degradar a "sin presupuesto" sin crashear; nunca mostrar un % erróneo basado en basura. |
| R3 | **Dato inválido persistido** (monto 0/negativo/no numérico) | Validación | Generaría divisiones inválidas en `ant-04` y un "% consumido" sin sentido. |
| R4 | **Sensibilidad del dato** | Privacidad | El presupuesto es un dato financiero personal. Al ser local-only y sin auth, queda accesible a quien tenga el dispositivo desbloqueado. Baja exposición (no sale del equipo) pero es PII financiera; no debe loguearse ni exponerse fuera del almacenamiento local. |
| R5 | **Inconsistencia de moneda** entre el valor guardado y el mostrado tras cambios | Consistencia | Confunde al usuario y al cálculo de consumo. |
| R6 | **Migración de esquema futura** | Evolución de datos | Al ser el motor base reutilizado por slices siguientes, un esquema mal pensado encarece `ant-02..06`. (No es solución, es alerta para Design.) |

**Qué datos se guardan / What data is stored (a este nivel):** monto del presupuesto, moneda local
elegida, y metadatos mínimos de versión/estado del registro. **Sensibilidad:** PII financiera personal,
baja exposición por ser local-only, pero a tratar con cuidado (no logs, no telemetría externa).

## 6. Criterios de aceptación candidatos / Candidate acceptance criteria (borrador)

> ES: BORRADOR — se refinan y formalizan en Spec (rmv-requirements) con QA (rmv-qa).
> EN: DRAFT — refined and formalized in Spec with QA.

- **AC1:** Dado que no hay presupuesto, cuando el usuario ingresa un monto válido y selecciona moneda y
  guarda, entonces el presupuesto queda persistido localmente.
- **AC2:** Dado un presupuesto guardado, cuando el usuario cierra y reabre la app, entonces el monto y
  la moneda se muestran exactamente como se guardaron (supervivencia de datos — DoD del Charter).
- **AC3:** Dado un presupuesto existente, cuando el usuario lo edita con un valor válido y guarda,
  entonces el nuevo valor reemplaza al anterior y también sobrevive cierre/reapertura.
- **AC4:** Dado un monto inválido (vacío, cero, negativo o no numérico), cuando el usuario intenta
  guardar, entonces no se persiste y se comunica el error sin crashear.
- **AC5:** Dado el primer arranque sin presupuesto, cuando el usuario abre la app, entonces es usable y
  se comunica con claridad el estado "sin presupuesto", sin onboarding bloqueante.
- **AC6 (degradación):** Dado un almacenamiento local ausente o ilegible, cuando la app arranca,
  entonces degrada al estado "sin presupuesto" sin crashear ni mostrar un % inválido.

## 7. Siguiente fase / Next phase

ES: Spec (rmv-requirements + rmv-qa) resuelve las preguntas abiertas §4, fija AC formales y entradas
para Design/Data. EN: Spec resolves §4, formalizes ACs and inputs for Design/Data.
