import { describe, it, expect } from 'vitest';
// ES: Tests del VO Currency (whitelist ISO 4217 cerrada). AC-13 / casos §4.3.
// EN: Currency VO tests (closed ISO 4217 whitelist). AC-13 / cases §4.3.
import { Currency, SUPPORTED_CURRENCIES } from '../../src/budget/domain/currency.js';

describe('Currency', () => {
  // C1
  it.each(SUPPORTED_CURRENCIES)('acepta moneda válida %s / accepts valid currency', (code) => {
    const r = Currency.create(code);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.code).toBe(code);
  });

  // C2
  it('rechaza código no ISO curado (XYZ) / rejects non-curated code', () => {
    const r = Currency.create('XYZ');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.kind).toBe('CURRENCY_NOT_SUPPORTED');
  });

  // C3
  it('rechaza texto libre (pesos) / rejects free text', () => {
    const r = Currency.create('pesos');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.kind).toBe('CURRENCY_NOT_SUPPORTED');
  });

  // C4
  it('rechaza vacío / rejects empty', () => {
    const r = Currency.create('');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.kind).toBe('CURRENCY_NOT_SUPPORTED');
  });

  // C5 — decisión determinista: normaliza a mayúsculas y acepta.
  // C5 — deterministic decision: normalize to uppercase and accept.
  it('normaliza minúsculas a mayúsculas (cop -> COP) / normalizes lowercase', () => {
    const r = Currency.create('cop');
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.code).toBe('COP');
  });

  it('recorta espacios alrededor / trims surrounding spaces', () => {
    const r = Currency.create('  usd  ');
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.code).toBe('USD');
  });

  it('equals compara por código / equals compares by code', () => {
    const a = Currency.create('COP');
    const b = Currency.create('cop');
    const c = Currency.create('USD');
    if (a.ok && b.ok && c.ok) {
      expect(a.value.equals(b.value)).toBe(true);
      expect(a.value.equals(c.value)).toBe(false);
    }
  });
});
