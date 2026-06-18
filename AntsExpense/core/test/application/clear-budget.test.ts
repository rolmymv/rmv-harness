import { describe, it, expect } from 'vitest';
// ES: Tests de ClearBudget. AC-06 (reset persistente a no-budget).
// EN: ClearBudget tests. AC-06 (persistent reset to no-budget).
import { SetBudget } from '../../src/budget/application/set-budget.js';
import { ClearBudget } from '../../src/budget/application/clear-budget.js';
import { GetBudget } from '../../src/budget/application/get-budget.js';
import { InMemoryBudgetRepository } from '../../src/budget/infrastructure/in-memory-budget-repository.js';

describe('ClearBudget', () => {
  it('AC-06: resetea a no-budget', async () => {
    const repo = new InMemoryBudgetRepository();
    await new SetBudget(repo).execute({ rawAmount: '600000.00', currencyRaw: 'COP', locale: 'en-US' });
    await new ClearBudget(repo).execute();
    const state = await new GetBudget(repo).execute();
    expect(state.kind).toBe('no-budget');
  });
});
