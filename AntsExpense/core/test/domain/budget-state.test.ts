import { describe, it, expect } from 'vitest';
// ES: Tests del estado del slice (null-object explícito). AC-04.
// EN: Slice state tests (explicit null-object).
import { NO_BUDGET, withBudget } from '../../src/budget/domain/budget-state.js';
import { Budget } from '../../src/budget/domain/budget.js';
import { Money } from '../../src/budget/domain/money.js';
import { Currency } from '../../src/budget/domain/currency.js';

describe('BudgetState', () => {
  it('NO_BUDGET tiene kind "no-budget" / no-budget kind', () => {
    expect(NO_BUDGET.kind).toBe('no-budget');
  });

  it('withBudget envuelve un Budget como "with-budget" / wraps a budget', () => {
    const c = Currency.create('COP');
    if (!c.ok) throw new Error('seed');
    const m = Money.fromMinor(100, c.value);
    if (!m.ok) throw new Error('seed');
    const state = withBudget(Budget.set(m.value));
    expect(state.kind).toBe('with-budget');
    if (state.kind === 'with-budget') expect(state.budget.money.amountMinor).toBe(100);
  });
});
