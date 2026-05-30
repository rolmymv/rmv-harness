// ES: Tests para Expense.reconstitute — método de reconstrucción desde persistencia.
//     Cubre la deuda señalada en PR3: la infra usaba Object.assign como hack.
// EN: Tests for Expense.reconstitute — reconstruction method from persistence.
//     Covers the debt noted in PR3: infra used Object.assign as a hack.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { Expense } from '../../../src/expense_capture/domain/expense.ts';
import { ExpenseId } from '../../../src/expense_capture/domain/value-objects/expense-id.ts';
import { Monto } from '../../../src/expense_capture/domain/value-objects/monto.ts';
import { CategoriaId } from '../../../src/expense_capture/domain/value-objects/categoria-id.ts';
import { FechaHora } from '../../../src/expense_capture/domain/value-objects/fecha-hora.ts';
import { Nota } from '../../../src/expense_capture/domain/value-objects/nota.ts';
import { Moneda } from '../../../src/expense_capture/domain/value-objects/moneda.ts';
import { DefaultNoteSanitizer } from '../../../src/expense_capture/domain/default-note-sanitizer.ts';

const sanitizer = new DefaultNoteSanitizer();

function makeVOs() {
  const id         = ExpenseId.from('12345678-1234-4abc-8abc-123456789012');
  const monto      = Monto.parse('5000');
  const categoriaId = CategoriaId.of('comida');
  const fechaHora  = FechaHora.from(new Date('2025-01-15T10:00:00Z'));
  const nota       = Nota.create('almuerzo', sanitizer);
  const moneda     = Moneda.of('COP');
  return { id, monto, categoriaId, fechaHora, nota, moneda };
}

// ES: Suite de reconstitución — NO usa Object.assign, usa el método oficial.
// EN: Reconstitution suite — does NOT use Object.assign, uses the official method.
describe('Expense.reconstitute', () => {
  it('U-EXP-REC-01: reconstituye con el mismo id recibido (no genera uno nuevo)', () => {
    const vos = makeVOs();
    const expense = Expense.reconstitute(vos);
    // ES: El id debe ser exactamente el que se pasó, no uno nuevo.
    // EN: The id must be exactly the one passed, not a new one.
    assert.equal(expense.id.value, vos.id.value);
  });

  it('U-EXP-REC-02: todos los campos se restauran fielmente', () => {
    const vos = makeVOs();
    const expense = Expense.reconstitute(vos);
    assert.equal(expense.monto.value,        vos.monto.value);
    assert.equal(expense.categoriaId.value,  vos.categoriaId.value);
    assert.equal(expense.fechaHora.toISOString(), vos.fechaHora.toISOString());
    assert.equal(expense.nota.value,         vos.nota.value);
    assert.equal(expense.moneda.code,        vos.moneda.code);
  });

  it('U-EXP-REC-03: reconstitute no es lo mismo que register (ids distintos)', () => {
    const vos = makeVOs();
    const reconstituted = Expense.reconstitute(vos);
    // ES: register genera un nuevo UUID; reconstitute preserva el dado.
    // EN: register generates a new UUID; reconstitute preserves the given one.
    const registered = Expense.register(vos);
    assert.notEqual(reconstituted.id.value, registered.id.value);
    assert.equal(reconstituted.id.value, vos.id.value);
  });

  it('U-EXP-REC-04: dos reconstituciones con mismo id producen entidades con identidad igual', () => {
    const vos = makeVOs();
    const a = Expense.reconstitute(vos);
    const b = Expense.reconstitute(vos);
    // ES: La igualdad de identidad se determina por el id, no por referencia de objeto.
    // EN: Identity equality is determined by id, not object reference.
    assert.notEqual(a, b, 'son instancias distintas');
    assert.equal(a.id.equals(b.id), true, 'pero tienen el mismo id');
    assert.equal(a.monto.value, b.monto.value);
  });
});
