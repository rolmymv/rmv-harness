<!--
ES: Checklist de implementación TDD del slice ANT-01. Líder: rmv-orchestrator (fase Tasks).
EN: TDD implementation checklist for slice ANT-01. Lead: rmv-orchestrator (Tasks phase).
Topic-key engram: rmv/antsexpenses/ant-01-captura-gasto/tasks
Gate de fase: tareas de seguridad inyectadas. Strict TDD: cada tarea = test rojo → implementación → verde.
-->

# Tasks — ANT-01: Captura de gasto hormiga

Cada tarea sigue TDD estricto: **escribir el test (rojo) → implementar (verde) → refactor**.
🔒 = tarea de seguridad inyectada (bloqueante de Apply).

## Review Workload Forecast
- **Líneas estimadas:** ~700-900 (4 capas + 60 tests). **Supera el presupuesto de 400 líneas.**
- **Chained PRs recomendado: SÍ.** 4 PRs encadenados por capa, cada uno < 400 líneas y verde de forma independiente.
- **Decisión necesaria antes de Apply: SÍ** (estrategia de entrega).

---

## PR 1 — Dominio (núcleo, sin I/O)
Fases Red 1-2. Aquí vive el grueso del ≥90% de cobertura.

- [ ] T1.1 — VO `Monto` (int >0; `fromString` normaliza ceros a la izquierda; rechaza 0/vacío/decimales). Tests U-MON-01..08. 🔒 (U-MON-02 = I-01)
- [ ] T1.2 — VO `Nota` (opcional; ≤140; 141 rechaza). Tests U-NOT-01..03. 🔒 (U-NOT-03)
- [ ] T1.3 — VO `CategoriaId`, `Moneda`, `ExpenseId` (UUID), `FechaHora`. Tests U-CAT, U-MON-CUR, U-EID, U-FH.
- [ ] T1.4 — Entidad `Expense` + invariantes I-01..I-07. Tests U-EXP-I01..I07. 🔒 (U-EXP-I01)
- [ ] T1.5 — Puerto `NoteSanitizer` (contrato) + saneamiento HTML/control. Tests U-NOT-04/05. 🔒 (AC-SAN-2)

## PR 2 — Aplicación (caso de uso)
Fase Red 3. Depende de PR 1.

- [ ] T2.1 — Puertos `ExpenseRepository{save,findAll,watchAll}`, `Clock`, `SecureKeyProvider` (interfaces) + fakes in-memory.
- [ ] T2.2 — Caso de uso `RegisterExpense → Result<ExpenseId, RegisterExpenseError>`. Tests U-APP-01..12.
- [ ] T2.3 — Lógica de categoría por defecto/última usada (CA-03/03b). Tests U-APP-04/05.
- [ ] T2.4 — Orden cronológico para CA-05 (findAll por fechaHora desc con FakeClock). Test U-APP-11.

## PR 3 — Infraestructura (Drift + cifrado) 🔒
Fases Red 6-7. Depende de PR 2. **Concentra los bloqueantes de seguridad.**

- [ ] T3.1 — Adaptador Drift de `ExpenseRepository` + mapeo `Expense↔Row` (Monto como int). Tests I-RT-01..05.
- [ ] T3.2 🔒 — `SecureKeyProvider` con `flutter_secure_storage` (CSPRNG 256-bit, flags no exportable). Tests I-ENC-04/05 (AC-R1-1/4).
- [ ] T3.3 🔒 — Apertura de DB con `PRAGMA key` (SQLite3MultipleCiphers); abrir sin clave falla. Tests I-ENC-01/02 (AC-R1-3).
- [ ] T3.4 🔒 — Rotación `PRAGMA rekey` (rekey-then-store). Test I-ENC-03 (AC-R1-6).
- [ ] T3.5 🔒 — Saneamiento/parametrización Drift (sin interpolación SQL). Test I-ENC-06 (AC-SAN-1).
- [ ] T3.6 🔒 — Exclusión de backups: Android `allowBackup=false` + `dataExtractionRules`; iOS `NSURLIsExcludedFromBackupKey`. Tests I-BKP-01/02 (AC-BKP-1/2).

## PR 4 — UI (CaptureSheet + Riverpod)
Fases Red 4-5. Depende de PR 2 (puede ir en paralelo con PR 3 usando fakes).

- [ ] T4.1 — Providers Riverpod (inyección de `RegisterExpense`, categorías, clock).
- [ ] T4.2 — `CaptureSheet`: flujo ≤3 toques + teclado numérico + categoría preseleccionada. Tests W-01..04.
- [ ] T4.3 — Validación de monto (deshabilita Guardar), nota opcional, monto entero/ceros. Tests W-05/06/08/09/10/11.
- [ ] T4.4 — Aparición inmediata en el listado (stream reactivo, sin refresco). Test W-07.
- [ ] T4.5 — Offline + no fugar monto a logs. Tests W-12/13.

## CI / cierre (transversal)
- [ ] T5.1 — `findings-register.md` + script del gate E6 (bloquea con crítico/alto abierto).
- [ ] T5.2 — Workflow CI con etapas E1-E7 y gate de cobertura ≥80% dominio+aplicación.
- [ ] T5.3 🔒 — Verificar AC-R1-1..6 + AC-BKP-1/2 en verde → cierre de R1/CA-SEC-1 antes de declarar Apply completo.
