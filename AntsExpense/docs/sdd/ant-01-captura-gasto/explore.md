<!--
ES: Artefacto de la fase Explore del slice ANT-01 (captura de gasto hormiga).
    Síntesis de rmv-requirements (líder) + rmv-architect + rmv-security (gate).
EN: Explore-phase artifact for slice ANT-01 (capture small expense).
    Synthesis of rmv-requirements (lead) + rmv-architect + rmv-security (gate).
Topic-keys engram: rmv/antsexpenses/ant-01-captura-gasto/explore + .../threat-model
Gate DevSecOps (superficie de riesgo): PASA con observaciones / PASS with observations.
-->

# Explore — ANT-01: Captura de gasto hormiga

## 1. Modelo conceptual del dato (rmv-requirements)

| Campo | Tipo | Obligatorio | Notas |
|---|---|---|---|
| `id` | UUID/secuencial local | Sí (auto) | Generado en dispositivo |
| `monto` | Entero positivo | Sí | > 0; sin decimales (enteros) |
| `categoriaId` | Referencia | Sí | Si no hay categorías → "General" (sistema, renombrable, no borrable) |
| `fechaHora` | DateTime | Sí (auto) | "Ahora" al guardar; edición fuera de ANT-01 |
| `nota` | Texto libre | No | Máx 140 chars (provisional); no bloquea el flujo |
| `moneda` | Código ISO (ej. COP) | Sí | Fija en configuración global (provisional) |

Fuera de alcance MVP: adjuntos/foto, geolocalización, etiquetas múltiples, recurrencia.

## 2. Flujo UX «≤3 toques» (rmv-requirements)

**Alternativa A — modal flotante (recomendada):** Toque 1 botón `+` en home (abre sheet con teclado numérico y foco en monto) → Toque 2 seleccionar categoría (chip; "General" preseleccionada si no hay) → Toque 3 Guardar. La digitación del monto no cuenta como toque.

**Alternativa B — entrada directa en home (post-MVP):** campo de monto siempre visible en home; más denso, mayor riesgo en pantallas pequeñas.

## 3. Encaje arquitectónico (rmv-architect)

Clean/Hexagonal — la lógica de negocio se aísla para alcanzar el DoD de ≥80%:

| Capa | Responsabilidad en ANT-01 | Cobertura ≥80% |
|---|---|---|
| Dominio | Entidad `Expense` + invariantes (monto>0, categoría válida, fecha no futura) + caso de uso `RegisterExpense` | **Aquí** (tests puros, sin I/O) |
| Puerto | Interfaz `ExpenseRepository` (`save`, prever `findAll` para ANT-05) | Contrato |
| Adaptador | Implementación de persistencia sobre el dispositivo | Tests de integración |
| UI | Pantalla de captura ≤3 toques (invoca el caso de uso) | Tests de widget |

Principio: la dependencia apunta al dominio (UI→caso de uso→puerto, no a la implementación). Permite arrancar con **repositorio fake en memoria** y diferir la tecnología de persistencia.

### Opciones de persistencia local (exploración, sin decisión firme — para Design vía ADR)
- **SQLite/DB embebida:** queries y agregaciones nativas (dashboard ANT-05 casi gratis), transaccional, escala; costo: esquema + migraciones, dependencia más pesada.
- **Key-value store:** mínima fricción, cero esquema; NO hace queries (agregar en memoria), degrada con volumen.
- **Archivos JSON/NDJSON:** control de formato, append O(1) con NDJSON, inspeccionable; concurrencia/corrupción y parseo total a tu cargo.

Regla: elegir persistencia pesando los slices que CONSUMEN datos (ANT-05), no solo la captura.

## 4. Superficie de riesgo — STRIDE local-first (rmv-security) · GATE: PASA con observaciones

Modelo de confianza: app local-first sin cuenta ni backend → perímetro = dispositivo/almacenamiento local. Spoofing/Elevation/Repudiation **fuera de alcance** del MVP.

| # | STRIDE | Hallazgo | Severidad |
|---|---|---|---|
| R1 | Info Disclosure (reposo) | Datos financieros sin cifrar en storage local | **Alto** |
| R2 | Info Disclosure (backups) | Backups automáticos del SO exfiltran el store | Medio |
| R3 | Tampering/Injection (nota) | Nota libre → XSS/CSV/SQLi si se renderiza en WebView o se exporta | Medio (escala a Alto) |
| R4 | Tampering (monto) | Monto sin validación robusta (negativo, no numérico, float binario) | Medio |
| R5 | Info Disclosure (inter-app) | Clipboard, screenshots, teclados de terceros | Bajo |
| R6 | DoS local | Nota sin límite de longitud | Bajo |

**Sin hallazgos críticos.** Condición de no-regresión: si Design introduce WebView o exportación, R3 escala a Alto y exige saneamiento antes de Apply.

### Controles propuestos como criterios de aceptación de seguridad (para Spec)
- **CA-SEC-1** Almacenamiento cifrado en reposo (Keystore/EncryptedSharedPreferences/SQLCipher · Keychain/Data Protection).
- **CA-SEC-2** Validación de monto: entero positivo (0 decimales), rango razonable, sin float binario.
- **CA-SEC-3** Saneamiento + longitud de nota; sin interpretación HTML; neutralización CSV para futura exportación.
- **CA-SEC-4** Exclusión/control de backups del SO para el store sensible.
- **CA-SEC-5** Cero secretos en código + secret-scan pre-commit.
- **CA-SEC-6** Declarar alcance negativo (Spoofing/Elevation/Repudiation fuera de MVP) para evitar sobre-ingeniería.

## 5. Criterios de aceptación refinados (listos para Spec)

- **CA-01** Captura en ≤3 toques desde home.
- **CA-02** Teclado numérico nativo en el campo monto.
- **CA-03** Categoría "General" preseleccionada si no hay categorías.
- **CA-04** Nota opcional no bloquea el registro.
- **CA-05** El gasto aparece primero en el listado inmediatamente al guardar.
- **CA-06** Flujo completo offline sin degradación.
- **CA-07** Guardar deshabilitado (o error inline) con monto = 0 / vacío.
- **CA-08** Monto es un entero positivo (0 decimales); rechaza cualquier entrada con decimales.

## 6. Preguntas abiertas (resolver antes de Spec)

| # | Pregunta | Supuesto provisional |
|---|---|---|
| P1 | Decimales del monto | 0 — montos enteros (decisión del usuario) |
| P2 | Moneda fija o por gasto | Fija global, no elegible por gasto |
| P3 | Fecha/hora editable | "Ahora" al guardar; edición fuera de ANT-01 |
| P4 | Límite de chips de categorías | Máx 6 visibles; scroll horizontal si hay más |
| P5 | Límite de caracteres de nota | 140 |
| P6 | Edición posterior de un gasto | Fuera de alcance ANT-01 (es ANT-09) |
| P7 | Comportamiento con monto inválido | Guardar deshabilitado hasta monto > 0 |
| P8 | "General" borrable/renombrable | Renombrable; no borrable (decisión del usuario) |
| P-ARQ | Stack/framework móvil | **No definido** — decisión para Design |

## 7. Siguiente fase

**Spec** (`rmv-requirements`) formaliza CA-01..08 + CA-SEC-1..6, asumiendo los provisionales aceptados. **Design** (`rmv-architect` + `rmv-cloud-architect`) decide stack móvil y persistencia (ADR), y congela el contrato de `ExpenseRepository` y la entidad `Expense`.
