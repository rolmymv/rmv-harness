import { describe, it, expect } from 'vitest';
// ES: Tests de GetBudget. AC-04 (store vacío -> no-budget), AC-02 (rehidrata valor).
// EN: GetBudget tests. AC-04 (empty -> no-budget), AC-02 (rehydrate value).
import { SetBudget } from '../../src/budget/application/set-budget.js';
import { GetBudget } from '../../src/budget/application/get-budget.js';
import { InMemoryBudgetRepository } from '../../src/budget/infrastructure/in-memory-budget-repository.js';

describe('GetBudget', () => {
  it('AC-04: store vacío -> no-budget, sin throw', async () => {
    const repo = new InMemoryBudgetRepository();
    const state = await new GetBudget(repo).execute();
    expect(state.kind).toBe('no-budget');
  });

  it('AC-02: tras fijar, devuelve el presupuesto', async () => {
    const repo = new InMemoryBudgetRepository();
    await new SetBudget(repo).execute({ rawAmount: '600000.00', currencyRaw: 'COP', locale: 'en-US' });
    const state = await new GetBudget(repo).execute();
    expect(state.kind).toBe('with-budget');
    if (state.kind === 'with-budget') {
      expect(state.budget.money.amountMinor).toBe(60000000);
      expect(state.budget.money.currency.code).toBe('COP');
    }
  });
});
