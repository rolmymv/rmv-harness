import { describe, it, expect } from 'vitest';
// ES: Tests del VO Money. Bordes §4.2 + fromInput locale-aware. AC-08..AC-12.
// EN: Money VO tests. Bounds §4.2 + locale-aware fromInput.
import { Money, MONEY_MAX_MINOR } from '../../src/budget/domain/money.js';
import { Currency } from '../../src/budget/domain/currency.js';

const COP = (() => {
  const r = Currency.create('COP');
  if (!r.ok) throw new Error('seed currency');
  return r.value;
})();

describe('Money.fromMinor — bordes §4.2 / bounds', () => {
  // M1
  it('M1: 0 -> AMOUNT_NOT_POSITIVE', () => {
    const r = Money.fromMinor(0, COP);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.kind).toBe('AMOUNT_NOT_POSITIVE');
  });
  // M2
  it('M2: -1 -> AMOUNT_NOT_POSITIVE', () => {
    const r = Money.fromMinor(-1, COP);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.kind).toBe('AMOUNT_NOT_POSITIVE');
  });
  // M3
  it('M3: 1 -> ok (mínimo) / min', () => {
    const r = Money.fromMinor(1, COP);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.amountMinor).toBe(1);
  });
  // M4
  it('M4: tope 99999999999 -> ok', () => {
    const r = Money.fromMinor(MONEY_MAX_MINOR, COP);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.amountMinor).toBe(99999999999);
  });
  // M5
  it('M5: tope+1 -> AMOUNT_EXCEEDS_CAP', () => {
    const r = Money.fromMinor(MONEY_MAX_MINOR + 1, COP);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.kind).toBe('AMOUNT_EXCEEDS_CAP');
  });
  // M6
  it('M6: 1.5 (no entero) -> AMOUNT_TOO_MANY_DECIMALS', () => {
    const r = Money.fromMinor(1.5, COP);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.kind).toBe('AMOUNT_TOO_MANY_DECIMALS');
  });
});

describe('Money.fromInput — locale-aware / parseo + validación', () => {
  it('AC-01: "600.000" es-CO + COP -> 60000000', () => {
    const r = Money.fromInput('600.000', COP, 'es-CO');
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.amountMinor).toBe(60000000);
      expect(r.value.currency.code).toBe('COP');
    }
  });
  it('AC-08: vacío -> error (no Money válido)', () => {
    const r = Money.fromInput('', COP, 'en-US');
    expect(r.ok).toBe(false);
  });
  it('AC-09: "100.999" en-US -> AMOUNT_TOO_MANY_DECIMALS', () => {
    const r = Money.fromInput('100.999', COP, 'en-US');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.kind).toBe('AMOUNT_TOO_MANY_DECIMALS');
  });
  it('AC-10: tope+1 "1000000000.00" en-US -> AMOUNT_EXCEEDS_CAP', () => {
    const r = Money.fromInput('1000000000.00', COP, 'en-US');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.kind).toBe('AMOUNT_EXCEEDS_CAP');
  });
  it('AC-12: "0.30" -> amountMinor=30 entero exacto', () => {
    const r = Money.fromInput('0.30', COP, 'en-US');
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.amountMinor).toBe(30);
      expect(Number.isInteger(r.value.amountMinor)).toBe(true);
    }
  });
});

describe('Money.equals', () => {
  it('igualdad por valor (monto + moneda) / value equality', () => {
    const a = Money.fromMinor(100, COP);
    const b = Money.fromMinor(100, COP);
    const usd = Currency.create('USD');
    expect(a.ok && b.ok && usd.ok).toBe(true);
    if (a.ok && b.ok && usd.ok) {
      expect(a.value.equals(b.value)).toBe(true);
      const c = Money.fromMinor(100, usd.value);
      if (c.ok) expect(a.value.equals(c.value)).toBe(false);
    }
  });
});
