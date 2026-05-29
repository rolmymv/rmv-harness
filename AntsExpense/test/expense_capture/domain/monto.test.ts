// ES: Tests del VO Monto. TDD estricto — primero el test (rojo), luego la implementación.
// EN: Tests for VO Monto. Strict TDD — test first (red), then implementation.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

// ES: Import anticipatorio — fallará hasta que exista la implementación (eso es el ROJO).
// EN: Anticipatory import — will fail until the implementation exists (that's the RED).
import { Monto } from '../../../src/expense_capture/domain/value-objects/monto.ts';

describe('Monto', () => {
  // U-MON-01: entero positivo válido
  it('U-MON-01: acepta un entero positivo', () => {
    const m = Monto.parse('100');
    assert.equal(m.value, 100);
  });

  // U-MON-02: monto cero rechazado (bloqueante I-01)
  it('U-MON-02: rechaza monto cero', () => {
    assert.throws(() => Monto.parse('0'), /cero|monto|inv[aá]lido/i);
  });

  // U-MON-03: cadena vacía rechazada
  it('U-MON-03: rechaza cadena vacía', () => {
    assert.throws(() => Monto.parse(''), /vac[ií]o|monto|inv[aá]lido/i);
  });

  // U-MON-04: negativo rechazado
  it('U-MON-04: rechaza monto negativo', () => {
    assert.throws(() => Monto.parse('-5'), /negativo|monto|inv[aá]lido/i);
  });

  // U-MON-05: decimal rechazado (CA-08 / I-02)
  it('U-MON-05: rechaza monto con separador decimal (punto)', () => {
    assert.throws(() => Monto.parse('10.5'), /decimal|entero|inv[aá]lido/i);
  });

  // U-MON-05b: decimal con coma rechazado
  it('U-MON-05b: rechaza monto con separador decimal (coma)', () => {
    assert.throws(() => Monto.parse('10,5'), /decimal|entero|inv[aá]lido/i);
  });

  // U-MON-06: ceros a la izquierda normalizados (CA-08b)
  it('U-MON-06: normaliza ceros a la izquierda ("007" -> 7)', () => {
    const m = Monto.parse('007');
    assert.equal(m.value, 7);
  });

  // U-MON-07: texto no numérico rechazado
  it('U-MON-07: rechaza texto no numérico', () => {
    assert.throws(() => Monto.parse('abc'), /inv[aá]lido|num[eé]rico/i);
  });

  // U-MON-08: valor 1 (mínimo válido)
  it('U-MON-08: acepta monto mínimo de 1', () => {
    const m = Monto.parse('1');
    assert.equal(m.value, 1);
  });

  // ES: Igualdad estructural entre dos Monto con el mismo valor.
  // EN: Structural equality between two Monto with the same value.
  it('U-MON-09: dos Monto con igual valor son equivalentes (equals)', () => {
    const a = Monto.parse('50');
    const b = Monto.parse('50');
    assert.ok(a.equals(b));
  });

  // ES: Distintos valores NO son iguales.
  // EN: Different values are NOT equal.
  it('U-MON-10: dos Monto con distinto valor no son equivalentes', () => {
    const a = Monto.parse('50');
    const b = Monto.parse('100');
    assert.ok(!a.equals(b));
  });

  // ES: toString devuelve la representación numérica.
  // EN: toString returns the numeric representation.
  it('U-MON-11: toString devuelve el valor como string', () => {
    assert.equal(Monto.parse('42').toString(), '42');
  });
});
