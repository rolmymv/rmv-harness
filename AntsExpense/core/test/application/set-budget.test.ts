import { describe, it, expect, vi } from 'vitest';
// ES: Tests de SetBudget sobre el fake. AC-01, AC-08 (no persiste inválido), AC-13.
// EN: SetBudget tests over the fake. AC-01, AC-08 (never persist invalid), AC-13.
import { SetBudget } from '../../src/budget/application/set-budget.js';
import { InMemoryBudgetRepository } from '../../src/budget/infrastructure/in-memory-budget-repository.js';

describe('SetBudget', () => {
  it('AC-01: fija presupuesto válido y persiste', async () => {
    const repo = new InMemoryBudgetRepository();
    const saveSpy = vi.spyOn(repo, 'save');
    const uc = new SetBudget(repo);

    const r = await uc.execute({ rawAmount: '600.000', currencyRaw: 'COP', locale: 'es-CO' });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.money.amountMinor).toBe(60000000);
      expect(r.value.money.currency.code).toBe('COP');
    }
    expect(saveSpy).toHaveBeenCalledTimes(1);
    const state = await repo.load();
    expect(state.kind).toBe('with-budget');
  });

  it('AC-08: monto inválido NO se persiste (save NO llamado)', async () => {
    const repo = new InMemoryBudgetRepository();
    const saveSpy = vi.spyOn(repo, 'save');
    const uc = new SetBudget(repo);

    for (const rawAmount of ['0', '-100', '', 'abc']) {
      const r = await uc.execute({ rawAmount, currencyRaw: 'COP', locale: 'en-US' });
      expect(r.ok).toBe(false);
    }
    expect(saveSpy).not.toHaveBeenCalled();
    // ES: estado previo conservado (sin-presupuesto). EN: previous state kept.
    expect((await repo.load()).kind).toBe('no-budget');
  });

  it('AC-13: moneda inválida NO se persiste', async () => {
    const repo = new InMemoryBudgetRepository();
    const saveSpy = vi.spyOn(repo, 'save');
    const uc = new SetBudget(repo);

    const r = await uc.execute({ rawAmount: '100.00', currencyRaw: 'XYZ', locale: 'en-US' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.kind).toBe('CURRENCY_NOT_SUPPORTED');
    expect(saveSpy).not.toHaveBeenCalled();
  });
});
