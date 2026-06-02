import { describe, it, expect } from 'vitest';
// ES: Test del composition root. EN: Composition root test.
import { composeBudgetApp } from '../../src/budget/composition/compose.js';
import { InMemoryBudgetRepository } from '../../src/budget/infrastructure/in-memory-budget-repository.js';

describe('composeBudgetApp', () => {
  it('ensambla los 4 casos de uso sobre el repo dado', async () => {
    const app = composeBudgetApp(new InMemoryBudgetRepository());
    expect(app.setBudget).toBeDefined();
    expect(app.editBudget).toBeDefined();
    expect(app.getBudget).toBeDefined();
    expect(app.clearBudget).toBeDefined();

    const r = await app.setBudget.execute({
      rawAmount: '600000.00',
      currencyRaw: 'COP',
      locale: 'en-US',
    });
    expect(r.ok).toBe(true);
    expect((await app.getBudget.execute()).kind).toBe('with-budget');
  });
});
