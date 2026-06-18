import { describe, it, expect } from 'vitest';
// ES: Tests de EditBudget. AC-03, AC-05, AC-07 (cambio de moneda vía edit), D-R6 (store vacío crea).
// EN: EditBudget tests. AC-03, AC-05, AC-07, D-R6 (empty store creates).
import { SetBudget } from '../../src/budget/application/set-budget.js';
import { EditBudget } from '../../src/budget/application/edit-budget.js';
import { GetBudget } from '../../src/budget/application/get-budget.js';
import { InMemoryBudgetRepository } from '../../src/budget/infrastructure/in-memory-budget-repository.js';

describe('EditBudget', () => {
  it('AC-03: reemplaza el monto vigente', async () => {
    const repo = new InMemoryBudgetRepository();
    await new SetBudget(repo).execute({ rawAmount: '500000.00', currencyRaw: 'COP', locale: 'en-US' });
    const r = await new EditBudget(repo).execute({
      rawAmount: '600.000',
      currencyRaw: 'COP',
      locale: 'es-CO',
    });
    expect(r.ok).toBe(true);
    const state = await new GetBudget(repo).execute();
    expect(state.kind).toBe('with-budget');
    if (state.kind === 'with-budget') expect(state.budget.money.amountMinor).toBe(60000000);
  });

  it('AC-07: cambio de moneda misma cifra reetiqueta sin reconvertir', async () => {
    const repo = new InMemoryBudgetRepository();
    await new SetBudget(repo).execute({ rawAmount: '600000.00', currencyRaw: 'COP', locale: 'en-US' });
    const r = await new EditBudget(repo).execute({
      rawAmount: '600000.00',
      currencyRaw: 'USD',
      locale: 'en-US',
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.money.amountMinor).toBe(60000000);
      expect(r.value.money.currency.code).toBe('USD');
    }
  });

  it('D-R6: sobre store vacío se comporta como SetBudget (crea)', async () => {
    const repo = new InMemoryBudgetRepository();
    const r = await new EditBudget(repo).execute({
      rawAmount: '100.00',
      currencyRaw: 'USD',
      locale: 'en-US',
    });
    expect(r.ok).toBe(true);
    expect((await new GetBudget(repo).execute()).kind).toBe('with-budget');
  });

  it('AC-03: input inválido no toca el vigente', async () => {
    const repo = new InMemoryBudgetRepository();
    await new SetBudget(repo).execute({ rawAmount: '500000.00', currencyRaw: 'COP', locale: 'en-US' });
    const r = await new EditBudget(repo).execute({
      rawAmount: '-1',
      currencyRaw: 'COP',
      locale: 'en-US',
    });
    expect(r.ok).toBe(false);
    const state = await new GetBudget(repo).execute();
    if (state.kind === 'with-budget') expect(state.budget.money.amountMinor).toBe(50000000);
  });
});
