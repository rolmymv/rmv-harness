// ES: Tests de CategoriaId, Moneda, ExpenseId y FechaHora. TDD estricto.
// EN: Tests for CategoriaId, Moneda, ExpenseId, and FechaHora. Strict TDD.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { CategoriaId } from '../../../src/expense_capture/domain/value-objects/categoria-id.ts';
import { Moneda } from '../../../src/expense_capture/domain/value-objects/moneda.ts';
import { ExpenseId } from '../../../src/expense_capture/domain/value-objects/expense-id.ts';
import { FechaHora } from '../../../src/expense_capture/domain/value-objects/fecha-hora.ts';

// ── CategoriaId ──────────────────────────────────────────────────────────────

describe('CategoriaId', () => {
  // U-CAT-01: valor válido
  it('U-CAT-01: acepta un id no vacío', () => {
    const cat = CategoriaId.of('cat-123');
    assert.equal(cat.value, 'cat-123');
  });

  // U-CAT-02: vacío rechazado
  it('U-CAT-02: rechaza id vacío', () => {
    assert.throws(() => CategoriaId.of(''), /vac[ií]o|inv[aá]lido/i);
  });

  // U-CAT-03: solo espacios rechazado
  it('U-CAT-03: rechaza id con solo espacios', () => {
    assert.throws(() => CategoriaId.of('   '), /vac[ií]o|inv[aá]lido/i);
  });

  // U-CAT-04: default "General"
  it('U-CAT-04: CategoriaId.general devuelve el id de "General"', () => {
    const gen = CategoriaId.general;
    assert.ok(gen.value.length > 0);
    assert.equal(gen.value, 'general');
  });

  // U-CAT-05: igualdad estructural
  it('U-CAT-05: dos CategoriaId con igual valor son equivalentes', () => {
    const a = CategoriaId.of('cat-abc');
    const b = CategoriaId.of('cat-abc');
    assert.ok(a.equals(b));
  });

  it('dos CategoriaId con distinto valor no son equivalentes', () => {
    const a = CategoriaId.of('cat-abc');
    const b = CategoriaId.of('cat-xyz');
    assert.ok(!a.equals(b));
  });

  // ES: toString devuelve el valor.
  // EN: toString returns the value.
  it('toString devuelve el valor del id', () => {
    assert.equal(CategoriaId.of('cat-abc').toString(), 'cat-abc');
  });
});

// ── Moneda ───────────────────────────────────────────────────────────────────

describe('Moneda', () => {
  // U-MON-CUR-01: código válido
  it('U-MON-CUR-01: acepta código de moneda válido (COP)', () => {
    const m = Moneda.of('COP');
    assert.equal(m.code, 'COP');
  });

  // U-MON-CUR-02: vacío rechazado
  it('U-MON-CUR-02: rechaza código vacío', () => {
    assert.throws(() => Moneda.of(''), /vac[ií]o|inv[aá]lido/i);
  });

  // U-MON-CUR-03: otro código válido
  it('U-MON-CUR-03: acepta código USD', () => {
    const m = Moneda.of('USD');
    assert.equal(m.code, 'USD');
  });

  // ES: Igualdad estructural.
  // EN: Structural equality.
  it('igualdad: dos Moneda con mismo código son equivalentes', () => {
    const a = Moneda.of('COP');
    const b = Moneda.of('COP');
    assert.ok(a.equals(b));
  });

  it('igualdad: dos Moneda con distinto código no son equivalentes', () => {
    const a = Moneda.of('COP');
    const b = Moneda.of('USD');
    assert.ok(!a.equals(b));
  });

  // ES: toString devuelve el código.
  // EN: toString returns the code.
  it('toString devuelve el código de moneda', () => {
    assert.equal(Moneda.of('COP').toString(), 'COP');
  });
});

// ── ExpenseId ─────────────────────────────────────────────────────────────────

describe('ExpenseId', () => {
  // U-EID-01: genera un UUID v4 válido
  it('U-EID-01: generate() produce un UUID v4 válido', () => {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    const id = ExpenseId.generate();
    assert.match(id.value, uuidRegex);
  });

  // U-EID-02: dos IDs generados son distintos
  it('U-EID-02: dos IDs generados son distintos (unicidad)', () => {
    const a = ExpenseId.generate();
    const b = ExpenseId.generate();
    assert.notEqual(a.value, b.value);
  });

  // U-EID-03: from restaura un id conocido
  it('U-EID-03: ExpenseId.from acepta un UUID válido', () => {
    const uuid = '550e8400-e29b-41d4-a716-446655440000';
    const id = ExpenseId.from(uuid);
    assert.equal(id.value, uuid);
  });

  // U-EID-04: from rechaza cadena no UUID
  it('U-EID-04: ExpenseId.from rechaza una cadena no UUID', () => {
    assert.throws(() => ExpenseId.from('not-a-uuid'), /inv[aá]lido|uuid/i);
  });

  // ES: Igualdad estructural.
  // EN: Structural equality.
  it('igualdad: dos ExpenseId con igual valor son equivalentes', () => {
    const uuid = '550e8400-e29b-41d4-a716-446655440000';
    const a = ExpenseId.from(uuid);
    const b = ExpenseId.from(uuid);
    assert.ok(a.equals(b));
  });

  // ES: toString devuelve el uuid.
  // EN: toString returns the uuid.
  it('toString devuelve el UUID', () => {
    const uuid = '550e8400-e29b-41d4-a716-446655440000';
    assert.equal(ExpenseId.from(uuid).toString(), uuid);
  });
});

// ── FechaHora ─────────────────────────────────────────────────────────────────

describe('FechaHora', () => {
  // U-FH-01: from acepta un Date válido
  it('U-FH-01: FechaHora.from acepta un Date', () => {
    const date = new Date('2024-01-15T10:30:00.000Z');
    const fh = FechaHora.from(date);
    assert.ok(fh.value instanceof Date);
    assert.equal(fh.value.toISOString(), '2024-01-15T10:30:00.000Z');
  });

  // U-FH-02: inmutabilidad — el Date interno no es el mismo objeto
  it('U-FH-02: el Date interno es inmutable (copia defensiva)', () => {
    const original = new Date('2024-01-15T10:30:00.000Z');
    const fh = FechaHora.from(original);
    // ES: Modificar el original no debe afectar la FechaHora.
    // EN: Modifying the original must not affect the FechaHora.
    original.setFullYear(2000);
    assert.equal(fh.value.getFullYear(), 2024);
  });

  // U-FH-03: value devuelve copia (no referencia interna mutable)
  it('U-FH-03: value devuelve una copia defensiva', () => {
    const date = new Date('2024-01-15T10:30:00.000Z');
    const fh = FechaHora.from(date);
    const first = fh.value;
    first.setFullYear(2000);
    // ES: Segunda llamada a value debe devolver el año original.
    // EN: Second call to value must return the original year.
    assert.equal(fh.value.getFullYear(), 2024);
  });

  // U-FH-04: toISOString
  it('U-FH-04: toISOString devuelve la representación ISO-8601', () => {
    const date = new Date('2024-06-01T00:00:00.000Z');
    const fh = FechaHora.from(date);
    assert.equal(fh.toISOString(), '2024-06-01T00:00:00.000Z');
  });

  // ES: Igualdad estructural.
  // EN: Structural equality.
  it('igualdad: dos FechaHora con el mismo instante son equivalentes', () => {
    const d = new Date('2024-01-15T10:30:00.000Z');
    const a = FechaHora.from(d);
    const b = FechaHora.from(d);
    assert.ok(a.equals(b));
  });

  it('igualdad: dos FechaHora con distinto instante no son equivalentes', () => {
    const a = FechaHora.from(new Date('2024-01-01T00:00:00.000Z'));
    const b = FechaHora.from(new Date('2024-01-02T00:00:00.000Z'));
    assert.ok(!a.equals(b));
  });

  // ES: toString delega a toISOString.
  // EN: toString delegates to toISOString.
  it('toString devuelve la representación ISO-8601', () => {
    const fh = FechaHora.from(new Date('2024-06-01T00:00:00.000Z'));
    assert.equal(fh.toString(), '2024-06-01T00:00:00.000Z');
  });
});
