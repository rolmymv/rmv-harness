import { describe, it, expect } from 'vitest';
// ES: Tests del agregado Budget. AC-01/AC-03/AC-07 a nivel dominio.
// EN: Budget aggregate tests. AC-01/AC-03/AC-07 at domain level.
import { Budget } from '../../src/budget/domain/budget.js';
import { Money } from '../../src/budget/domain/money.js';
import { Currency } from '../../src/budget/domain/currency.js';

function money(minor: number, code: string): Money {
  const c = Currency.create(code);
  if (!c.ok) throw new Error('seed currency');
  const m = Money.fromMinor(minor, c.value);
  if (!m.ok) throw new Error('seed money');
  return m.value;
}

describe('Budget', () => {
  it('AC-01: set crea un presupuesto con el monto dado', () => {
    const b = Budget.set(money(60000000, 'COP'));
    expect(b.money.amountMinor).toBe(60000000);
    expect(b.money.currency.code).toBe('COP');
  });

  it('AC-03: edit reemplaza monto+moneda devolviendo NUEVO budget (inmutable)', () => {
    const b1 = Budget.set(money(50000000, 'COP'));
    const b2 = b1.edit(money(60000000, 'COP'));
    expect(b2.money.amountMinor).toBe(60000000);
    // ES: inmutabilidad: el original no cambia. EN: original unchanged.
    expect(b1.money.amountMinor).toBe(50000000);
  });

  it('AC-07: relabelCurrency conserva el amountMinor (sin reconversión)', () => {
    const b1 = Budget.set(money(60000000, 'COP'));
    const usd = Currency.create('USD');
    if (!usd.ok) throw new Error('seed');
    const b2 = b1.relabelCurrency(usd.value);
    // ES: el número NO cambia, solo el código. EN: number unchanged, only the code.
    expect(b2.money.amountMinor).toBe(60000000);
    expect(b2.money.currency.code).toBe('USD');
    // ES: original intacto. EN: original intact.
    expect(b1.money.currency.code).toBe('COP');
  });
});
