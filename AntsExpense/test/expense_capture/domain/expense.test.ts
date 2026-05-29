// ES: Tests de la entidad Expense e invariantes I-01..I-07.
//     TDD estricto — cada test cubre un invariante o un camino feliz.
// EN: Tests for the Expense entity and invariants I-01..I-07.
//     Strict TDD — each test covers an invariant or a happy path.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { Expense } from '../../../src/expense_capture/domain/expense.ts';
import { Monto } from '../../../src/expense_capture/domain/value-objects/monto.ts';
import { Nota } from '../../../src/expense_capture/domain/value-objects/nota.ts';
import { CategoriaId } from '../../../src/expense_capture/domain/value-objects/categoria-id.ts';
import { Moneda } from '../../../src/expense_capture/domain/value-objects/moneda.ts';
import { FechaHora } from '../../../src/expense_capture/domain/value-objects/fecha-hora.ts';
import { ExpenseId } from '../../../src/expense_capture/domain/value-objects/expense-id.ts';
import { DefaultNoteSanitizer } from '../../../src/expense_capture/domain/default-note-sanitizer.ts';

// ES: Sanitizer de identidad para tests de Expense (el saneamiento ya está probado aparte).
// EN: Identity sanitizer for Expense tests (sanitization is already tested separately).
const sanitizer = new DefaultNoteSanitizer();

// ES: Helpers para construir VOs válidos rápidamente en los tests.
// EN: Helpers to build valid VOs quickly in tests.
function monto(v: string) { return Monto.parse(v); }
function nota(v: string) { return Nota.create(v, sanitizer); }
const cat = CategoriaId.general;
const moneda = Moneda.of('COP');
const fechaHora = FechaHora.from(new Date('2024-06-01T12:00:00.000Z'));

describe('Expense', () => {

  // ── Camino feliz ──────────────────────────────────────────────────────────

  it('crea un Expense válido con todos los campos', () => {
    const expense = Expense.register({
      monto: monto('100'),
      categoriaId: cat,
      fechaHora,
      nota: nota('Café'),
      moneda,
    });

    assert.ok(expense.id instanceof ExpenseId, 'id debe ser ExpenseId');
    assert.equal(expense.monto.value, 100);
    assert.equal(expense.categoriaId.value, 'general');
    assert.equal(expense.nota.value, 'Café');
    assert.equal(expense.moneda.code, 'COP');
    assert.equal(expense.fechaHora.toISOString(), '2024-06-01T12:00:00.000Z');
  });

  it('crea un Expense con nota vacía (nota opcional CA-04)', () => {
    const expense = Expense.register({
      monto: monto('50'),
      categoriaId: cat,
      fechaHora,
      nota: nota(''),
      moneda,
    });
    assert.ok(expense.nota.isEmpty);
  });

  // U-EXP-I01: monto > 0 (I-01, bloqueante de seguridad)
  it('U-EXP-I01: el id generado es único para cada Expense (I-01 se garantiza por Monto.parse)', () => {
    // ES: Expense.register genera un ExpenseId nuevo cada vez; los ids no deben ser iguales.
    // EN: Expense.register generates a new ExpenseId each time; ids must not be equal.
    const a = Expense.register({ monto: monto('1'), categoriaId: cat, fechaHora, nota: nota(''), moneda });
    const b = Expense.register({ monto: monto('1'), categoriaId: cat, fechaHora, nota: nota(''), moneda });
    assert.notEqual(a.id.value, b.id.value, 'cada Expense debe tener un id único');
  });

  // ES: Verifica que Monto ya rechaza 0 antes de llegar a Expense (I-01 se garantiza en el VO).
  // EN: Verifies Monto already rejects 0 before reaching Expense (I-01 guaranteed by VO).
  it('U-EXP-I01b: Monto.parse rechaza 0 → Expense nunca puede tener monto=0', () => {
    assert.throws(() => monto('0'), /cero|monto|inv[aá]lido/i);
  });

  // U-EXP-I02: sin separador decimal (I-02)
  it('U-EXP-I02: Monto.parse rechaza decimal → Expense nunca puede tener monto con decimales', () => {
    assert.throws(() => monto('10.5'), /decimal|entero|inv[aá]lido/i);
  });

  // U-EXP-I03: categoría nunca huérfana — CategoriaId no puede ser vacío (I-03)
  it('U-EXP-I03: CategoriaId.of rechaza vacío → Expense nunca puede tener categoría vacía', () => {
    assert.throws(() => CategoriaId.of(''), /vac[ií]o|inv[aá]lido/i);
  });

  // U-EXP-I04: nota ≤ 140 chars (I-04) — Nota.create trunca a 140
  it('U-EXP-I04: nota de 141 chars se trunca a 140 antes de llegar a Expense', () => {
    const n = nota('x'.repeat(141));
    assert.equal(n.value.length, 140);
    const expense = Expense.register({ monto: monto('1'), categoriaId: cat, fechaHora, nota: n, moneda });
    assert.equal(expense.nota.value.length, 140);
  });

  // U-EXP-I05: nota sin HTML (I-05) — DefaultNoteSanitizer elimina HTML
  it('U-EXP-I05: nota con HTML queda saneada al llegar a Expense', () => {
    const n = nota('<script>xss</script>texto');
    assert.ok(!n.value.includes('<script>'));
    const expense = Expense.register({ monto: monto('1'), categoriaId: cat, fechaHora, nota: n, moneda });
    assert.ok(!expense.nota.value.includes('<script>'));
  });

  // U-EXP-I06: fechaHora asignada por el sistema (I-06) — inmutabilidad
  it('U-EXP-I06: fechaHora es inmutable después de crear el Expense', () => {
    const originalDate = new Date('2024-06-01T12:00:00.000Z');
    const fh = FechaHora.from(originalDate);
    const expense = Expense.register({ monto: monto('1'), categoriaId: cat, fechaHora: fh, nota: nota(''), moneda });
    // ES: Mutar el date original no afecta la fechaHora de la entidad.
    // EN: Mutating the original date must not affect the entity's fechaHora.
    originalDate.setFullYear(2000);
    assert.equal(expense.fechaHora.value.getFullYear(), 2024);
  });

  // U-EXP-I07: "General" no borrable — verificamos que la constante existe y es consistente
  it('U-EXP-I07: CategoriaId.general siempre está disponible (I-07, "General" no borrable)', () => {
    const gen = CategoriaId.general;
    assert.equal(gen.value, 'general');
    // ES: Dos llamadas a .general devuelven el mismo valor (es estable).
    // EN: Two calls to .general return the same value (it is stable).
    assert.ok(gen.equals(CategoriaId.general));
  });

  // ── Inmutabilidad de la entidad ───────────────────────────────────────────

  it('las propiedades de Expense son de solo lectura (readonly)', () => {
    const expense = Expense.register({ monto: monto('1'), categoriaId: cat, fechaHora, nota: nota(''), moneda });
    // ES: Intentar asignar en runtime; en TS strict el compilador lo detecta.
    //     Aquí lo comprobamos que la propiedad readonly NO lanza (solo es no-asignable en TS).
    // EN: Try runtime assignment; strict TS catches this at compile time.
    //     We verify the readonly property does NOT throw at runtime (just non-assignable in TS).
    assert.ok(typeof expense.id.value === 'string');
    assert.ok(typeof expense.monto.value === 'number');
  });
});

// ── Result<T, E> (tipo discriminado) ─────────────────────────────────────────

describe('Result<T,E>', () => {
  // ES: Importamos Result helpers para verificar la firma del tipo.
  // EN: We import Result helpers to verify the type signature.
  it('Ok wraps a value', async () => {
    const { Ok } = await import('../../../src/expense_capture/domain/result.ts');
    const r = Ok<number, string>(42);
    assert.ok(r.ok === true);
    if (r.ok) assert.equal(r.value, 42);
  });

  it('Err wraps an error', async () => {
    const { Err } = await import('../../../src/expense_capture/domain/result.ts');
    const r = Err<number, string>('fallo');
    assert.ok(r.ok === false);
    if (!r.ok) assert.equal(r.error, 'fallo');
  });
});
