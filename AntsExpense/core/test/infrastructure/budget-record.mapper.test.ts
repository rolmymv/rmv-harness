import { describe, it, expect } from 'vitest';
// ES: Tests table-driven de recordToState (riesgo D-R2). Tabla §4.4 R1..R9. AC-14/AC-15.
// EN: Table-driven recordToState tests (risk D-R2). Table §4.4 R1..R9.
import {
  recordToState,
  budgetToRecord,
  BUDGET_SCHEMA_VERSION,
} from '../../src/budget/infrastructure/budget-record.js';
import { Budget } from '../../src/budget/domain/budget.js';
import { Money } from '../../src/budget/domain/money.js';
import { Currency } from '../../src/budget/domain/currency.js';

const noBudgetCases: { id: string; raw: unknown }[] = [
  { id: 'R1a', raw: null },
  { id: 'R1b', raw: undefined },
  { id: 'R2', raw: {} },
  { id: 'R3', raw: { schemaVersion: 1, amountMinor: 'x', currencyCode: 7 } },
  { id: 'R4', raw: { schemaVersion: 999, amountMinor: 1, currencyCode: 'COP' } },
  { id: 'R5', raw: { schemaVersion: 1, amountMinor: 1.5, currencyCode: 'COP' } },
  { id: 'R6', raw: { schemaVersion: 1, amountMinor: 100000000000, currencyCode: 'COP' } },
  { id: 'R7', raw: { schemaVersion: 1, amountMinor: 1, currencyCode: 'XYZ' } },
  { id: 'R8', raw: { schemaVersion: 1, amountMinor: 0, currencyCode: 'COP' } },
  { id: 'missing-version', raw: { amountMinor: 1, currencyCode: 'COP' } },
];

describe('recordToState — defensivo / defensive (R1..R8)', () => {
  it.each(noBudgetCases)('$id -> NO_BUDGET sin throw', ({ raw }) => {
    let state;
    expect(() => {
      state = recordToState(raw);
    }).not.toThrow();
    expect(state!.kind).toBe('no-budget');
  });

  // R9
  it('R9: registro válido -> with-budget igual por valor', () => {
    const state = recordToState({ schemaVersion: 1, amountMinor: 60000000, currencyCode: 'COP' });
    expect(state.kind).toBe('with-budget');
    if (state.kind === 'with-budget') {
      expect(state.budget.money.amountMinor).toBe(60000000);
      expect(state.budget.money.currency.code).toBe('COP');
    }
  });
});

describe('budgetToRecord — minimización / minimization (AC-16)', () => {
  it('produce exactamente 3 campos con schemaVersion=1', () => {
    const c = Currency.create('COP');
    if (!c.ok) throw new Error('seed');
    const m = Money.fromMinor(60000000, c.value);
    if (!m.ok) throw new Error('seed');
    const record = budgetToRecord(Budget.set(m.value));
    expect(Object.keys(record).sort()).toEqual(['amountMinor', 'currencyCode', 'schemaVersion']);
    expect(record.schemaVersion).toBe(BUDGET_SCHEMA_VERSION);
    expect(record.amountMinor).toBe(60000000);
    expect(record.currencyCode).toBe('COP');
  });

  it('round-trip record -> state -> record es estable', () => {
    const original = { schemaVersion: 1, amountMinor: 99999999999, currencyCode: 'USD' };
    const state = recordToState(original);
    expect(state.kind).toBe('with-budget');
    if (state.kind === 'with-budget') {
      expect(budgetToRecord(state.budget)).toEqual(original);
    }
  });
});
