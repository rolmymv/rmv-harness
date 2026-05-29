<!--
ES: Plan de pruebas TDD del slice ANT-01. Artefacto de rmv-testing, fase Tasks. Strict TDD.
EN: TDD test plan for slice ANT-01. rmv-testing artifact, Tasks phase. Strict TDD.
Topic-key engram: rmv/antsexpenses/ant-01-captura-gasto/test-plan
-->

# Plan de pruebas TDD — ANT-01

**60 casos en 4 capas · 10 bloqueantes de seguridad · ≥80% en dominio+aplicación.**

## Pirámide
- **Unit dominio (23):** VOs (Monto, Nota, CategoriaId, Moneda, ExpenseId, FechaHora) + entidad Expense + invariantes I-01..I-07.
- **Unit aplicación (12):** `RegisterExpense` con `FakeExpenseRepository` + `FakeClock`.
- **Integración (12):** Drift real — round-trip Monto int, orden por fecha, y cifrado/backup.
- **Widget (13):** `CaptureSheet` vía `ProviderScope` overrides.

## Mapeo criterio → test (resumen)
CA-01→W-01 · CA-02→W-02 · CA-03→W-03 · CA-03b→W-04 · CA-04→U-APP-06/W-05 · CA-04b→U-NOT-02/03,U-APP-07/08,W-06 ·
CA-05→I-RT-02/03,W-07 · CA-06→U-APP-01,W-13 · CA-07→U-MON-02/07/08,U-APP-02/03,W-08/09 · CA-08→U-MON-05,W-10 · CA-08b→U-MON-06,U-APP-10,W-11.
AC-R1-1→I-ENC-05 · AC-R1-3→I-ENC-01/02 · AC-R1-4→I-ENC-04 · AC-R1-6→I-ENC-03 · AC-SAN-1→I-ENC-06 · AC-SAN-2→U-NOT-04/05 · AC-BKP-1→I-BKP-01 · AC-BKP-2→I-BKP-02.

## Tests bloqueantes de Apply (seguridad)
I-ENC-01..06 (cifrado: abrir sin clave falla, con clave funciona, rekey, CSPRNG, clave en secure storage, Drift parametrizado), I-BKP-01/02 (exclusión de backups), U-NOT-03 (nota 141 rechazada), U-EXP-I01 (monto>0). **Rojo en cualquiera bloquea Apply.**

## Cobertura (lcov)
- include: `lib/**/domain/**`, `lib/**/application/**`. exclude: `**/generated/**`, `*.g.dart`, `*.freezed.dart`, `di/**`.
- Umbrales: dominio ≥90%, aplicación ≥85%, infra ≥70%, ui ≥65%; **gate DoD: ≥80% dominio+aplicación**.

## Orden Red-First (7 fases)
1. VOs puros · 2. Expense+invariantes · 3. RegisterExpense · 4. CaptureSheet estructura · 5. CaptureSheet flujos · 6. Drift round-trip · 7. Drift cifrado (BLOQUEANTES).

## Riesgos
- I-BKP-02 (iOS) depende de inicialización nativa del `.db` → puede requerir código explícito.
- I-ENC-06 difícil en black-box → alternativa: test estático que busca interpolación de strings en el DAL.
- Latencia CA-05 (≤300ms) flaky en CI → usar `FakeClock` + stream controlado, no tiempo real.
