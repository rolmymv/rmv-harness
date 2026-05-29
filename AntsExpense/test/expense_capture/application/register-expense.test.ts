// ES: Tests de aplicación para el caso de uso RegisterExpense (U-APP-01..12).
//     TDD estricto — los tests se escriben ANTES de la implementación.
//     Fakes in-memory: InMemoryExpenseRepository, FakeClock.
// EN: Application tests for RegisterExpense use case (U-APP-01..12).
//     Strict TDD — tests are written BEFORE implementation.
//     In-memory fakes: InMemoryExpenseRepository, FakeClock.

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { RegisterExpense } from '../../../src/expense_capture/application/use-cases/register-expense.ts';
import type { RegisterExpenseCommand } from '../../../src/expense_capture/application/use-cases/register-expense.ts';
import { InMemoryExpenseRepository } from '../../../src/expense_capture/application/fakes/in-memory-expense-repository.ts';
import { FakeClock } from '../../../src/expense_capture/application/fakes/fake-clock.ts';
import { DefaultNoteSanitizer } from '../../../src/expense_capture/domain/default-note-sanitizer.ts';
import { ExpenseId } from '../../../src/expense_capture/domain/value-objects/expense-id.ts';

// ES: Instancia compartida del sanitizer real (sin deps externas).
// EN: Shared instance of the real sanitizer (no external deps).
const sanitizer = new DefaultNoteSanitizer();

// ES: Timestamp fijo para FakeClock en los tests — 2024-06-01T12:00:00Z.
// EN: Fixed timestamp for FakeClock in tests — 2024-06-01T12:00:00Z.
const FIXED_DATE = new Date('2024-06-01T12:00:00.000Z');

// ─── Factories de conveniencia ────────────────────────────────────────────────

function makeUseCase(repo: InMemoryExpenseRepository, clock: FakeClock): RegisterExpense {
  return new RegisterExpense(repo, clock, sanitizer);
}

// ES: Comando base válido. Los tests sobreescriben solo lo que necesitan cambiar.
// EN: Base valid command. Tests override only what they need to change.
function baseCommand(overrides?: Partial<RegisterExpenseCommand>): RegisterExpenseCommand {
  return {
    montoRaw:    '100',
    categoriaId: undefined,   // undefined → usa "general" por defecto (CA-03)
    notaRaw:     '',
    moneda:      'COP',
    ...overrides,
  };
}

// ─── Suite principal ──────────────────────────────────────────────────────────

describe('RegisterExpense — aplicación', () => {

  let repo: InMemoryExpenseRepository;
  let clock: FakeClock;

  // ES: Reinicia el repo y el clock antes de cada test para aislamiento.
  // EN: Reset repo and clock before each test for isolation.
  beforeEach(() => {
    repo  = new InMemoryExpenseRepository();
    clock = new FakeClock(FIXED_DATE);
  });

  // ── U-APP-01: happy path ───────────────────────────────────────────────────

  it('U-APP-01: registra un gasto válido y devuelve Ok<ExpenseId>', async () => {
    const uc     = makeUseCase(repo, clock);
    const result = await uc.execute(baseCommand({ montoRaw: '500', notaRaw: 'Café' }));

    assert.ok(result.ok === true, 'debe ser Ok');
    assert.ok(result.value instanceof ExpenseId, 'value debe ser un ExpenseId');
  });

  // ── U-APP-02: monto inválido (texto) ──────────────────────────────────────

  it('U-APP-02: monto no numérico → Err { kind: montoInvalido }', async () => {
    const uc     = makeUseCase(repo, clock);
    const result = await uc.execute(baseCommand({ montoRaw: 'abc' }));

    assert.ok(result.ok === false, 'debe ser Err');
    assert.equal(result.error.kind, 'montoInvalido');
  });

  // ── U-APP-03: monto cero → error ──────────────────────────────────────────

  it('U-APP-03: monto cero → Err { kind: montoInvalido }', async () => {
    const uc     = makeUseCase(repo, clock);
    const result = await uc.execute(baseCommand({ montoRaw: '0' }));

    assert.ok(result.ok === false, 'debe ser Err');
    assert.equal(result.error.kind, 'montoInvalido');
  });

  // ── U-APP-04: monto negativo → error ──────────────────────────────────────

  it('U-APP-04: monto negativo → Err { kind: montoInvalido }', async () => {
    const uc     = makeUseCase(repo, clock);
    const result = await uc.execute(baseCommand({ montoRaw: '-50' }));

    assert.ok(result.ok === false, 'debe ser Err');
    assert.equal(result.error.kind, 'montoInvalido');
  });

  // ── U-APP-05: categoría por defecto "general" (CA-03) ────────────────────

  it('U-APP-05: sin categoriaId → usa "general" por defecto (CA-03)', async () => {
    const uc     = makeUseCase(repo, clock);
    const result = await uc.execute(baseCommand({ categoriaId: undefined }));

    assert.ok(result.ok === true, 'debe ser Ok');
    // ES: Recuperamos el gasto guardado y verificamos la categoría.
    // EN: Retrieve saved expense and verify category.
    const all = await repo.findAll();
    assert.equal(all.length, 1);
    assert.equal(all[0]!.categoriaId.value, 'general');
  });

  // ── U-APP-06: categoría explícita (CA-03b) ────────────────────────────────

  it('U-APP-06: con categoriaId explícita → se usa esa categoría (CA-03b)', async () => {
    const uc     = makeUseCase(repo, clock);
    const result = await uc.execute(baseCommand({ categoriaId: 'transporte' }));

    assert.ok(result.ok === true, 'debe ser Ok');
    const all = await repo.findAll();
    assert.equal(all[0]!.categoriaId.value, 'transporte');
  });

  // ── U-APP-07: nota opcional vacía (CA-04) ────────────────────────────────

  it('U-APP-07: nota vacía → gasto se crea con nota vacía (CA-04)', async () => {
    const uc     = makeUseCase(repo, clock);
    const result = await uc.execute(baseCommand({ notaRaw: '' }));

    assert.ok(result.ok === true, 'debe ser Ok');
    const all = await repo.findAll();
    assert.ok(all[0]!.nota.isEmpty, 'la nota debe estar vacía');
  });

  // ── U-APP-08: nota de exactamente 140 chars (CA-04b) ─────────────────────

  it('U-APP-08: nota de 140 chars → se almacena completa (CA-04b)', async () => {
    const nota140 = 'a'.repeat(140);
    const uc      = makeUseCase(repo, clock);
    const result  = await uc.execute(baseCommand({ notaRaw: nota140 }));

    assert.ok(result.ok === true, 'debe ser Ok');
    const all = await repo.findAll();
    assert.equal(all[0]!.nota.value.length, 140);
  });

  // ── U-APP-09: nota de 141 chars se trunca a 140 (CA-04b) ─────────────────

  it('U-APP-09: nota de 141 chars → se trunca a 140 (CA-04b)', async () => {
    const nota141 = 'b'.repeat(141);
    const uc      = makeUseCase(repo, clock);
    const result  = await uc.execute(baseCommand({ notaRaw: nota141 }));

    assert.ok(result.ok === true, 'debe ser Ok');
    const all = await repo.findAll();
    assert.equal(all[0]!.nota.value.length, 140);
  });

  // ── U-APP-10: monto entero (CA-08) ────────────────────────────────────────

  it('U-APP-10: monto entero válido → se almacena como entero (CA-08)', async () => {
    const uc     = makeUseCase(repo, clock);
    const result = await uc.execute(baseCommand({ montoRaw: '1500' }));

    assert.ok(result.ok === true, 'debe ser Ok');
    const all = await repo.findAll();
    assert.equal(all[0]!.monto.value, 1500);
  });

  // ── U-APP-11: ceros a la izquierda normalizados (CA-08b) ──────────────────

  it('U-APP-11: "007" → monto normalizado a 7 (CA-08b)', async () => {
    const uc     = makeUseCase(repo, clock);
    const result = await uc.execute(baseCommand({ montoRaw: '007' }));

    assert.ok(result.ok === true, 'debe ser Ok');
    const all = await repo.findAll();
    assert.equal(all[0]!.monto.value, 7);
  });

  // ── U-APP-12: save invocado exactamente una vez ───────────────────────────

  it('U-APP-12: save se invoca exactamente una vez por ejecución exitosa', async () => {
    const uc = makeUseCase(repo, clock);
    await uc.execute(baseCommand({ montoRaw: '200' }));

    assert.equal(repo.saveCallCount, 1, 'save debe llamarse exactamente una vez');
  });

  // ── U-APP-13: orden cronológico descendente (CA-05) ───────────────────────

  it('U-APP-13: findAll devuelve gastos en orden desc por fechaHora (CA-05)', async () => {
    const uc = makeUseCase(repo, clock);

    // ES: Registramos tres gastos en momentos distintos, avanzando el clock.
    // EN: Register three expenses at different moments, advancing the clock.
    const t1 = new Date('2024-06-01T10:00:00.000Z');
    const t2 = new Date('2024-06-01T11:00:00.000Z');
    const t3 = new Date('2024-06-01T12:00:00.000Z');

    clock.setNow(t1);
    await uc.execute(baseCommand({ montoRaw: '100' }));

    clock.setNow(t2);
    await uc.execute(baseCommand({ montoRaw: '200' }));

    clock.setNow(t3);
    await uc.execute(baseCommand({ montoRaw: '300' }));

    const all = await repo.findAll();
    assert.equal(all.length, 3);

    // ES: El más reciente primero (desc).
    // EN: Most recent first (desc).
    assert.equal(all[0]!.monto.value, 300, 't3 debe ser primero (más reciente)');
    assert.equal(all[1]!.monto.value, 200, 't2 debe ser segundo');
    assert.equal(all[2]!.monto.value, 100, 't1 debe ser tercero (más antiguo)');
  });

  // ── U-APP-14: monto decimal → error (CA-08) ───────────────────────────────

  it('U-APP-14: monto con decimal "10.5" → Err { kind: montoInvalido } (CA-08)', async () => {
    const uc     = makeUseCase(repo, clock);
    const result = await uc.execute(baseCommand({ montoRaw: '10.5' }));

    assert.ok(result.ok === false, 'debe ser Err');
    assert.equal(result.error.kind, 'montoInvalido');
  });
});
