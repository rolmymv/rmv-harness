import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// ES: Contract test del adaptador SQLite contra node:sqlite real. AC-02/05/06/14/15/16.
//     "Reabrir" = nueva instancia de repo sobre el MISMO archivo (equivalente a cerrar/reabrir app).
// EN: SQLite adapter contract test against real node:sqlite. "Reopen" = new repo over same file.
import { SqliteBudgetRepository } from '../../src/budget/infrastructure/sqlite-budget-repository.js';
import { Budget } from '../../src/budget/domain/budget.js';
import { Money } from '../../src/budget/domain/money.js';
import { Currency } from '../../src/budget/domain/currency.js';
import { MONEY_MAX_MINOR } from '../../src/budget/domain/money.js';
import { BUDGET_SCHEMA_VERSION } from '../../src/budget/infrastructure/budget-record.js';

// ES: carga el built-in node:sqlite vía require para evitar que Vite reescriba el specifier.
// EN: load built-in node:sqlite via require so Vite does not rewrite the specifier.
const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite') as typeof import('node:sqlite');

function budget(minor: number, code: string): Budget {
  const c = Currency.create(code);
  if (!c.ok) throw new Error('seed currency');
  const m = Money.fromMinor(minor, c.value);
  if (!m.ok) throw new Error('seed money');
  return Budget.set(m.value);
}

let dir: string;
let dbPath: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ants-budget-'));
  dbPath = join(dir, 'budget.db');
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

// ES: Abre una conexión nueva (simula reapertura de la app). EN: Open a fresh connection (reopen).
function openRepo(): { repo: SqliteBudgetRepository; db: InstanceType<typeof DatabaseSync> } {
  const db = new DatabaseSync(dbPath);
  const repo = new SqliteBudgetRepository(db);
  return { repo, db };
}

describe('SqliteBudgetRepository — round-trip / persistencia (AC-02/05)', () => {
  it('AC-02: save -> reabrir (nueva instancia) -> load igual por valor', async () => {
    const { repo: r1, db: db1 } = openRepo();
    await r1.save(budget(60000000, 'COP'));
    db1.close();

    const { repo: r2, db: db2 } = openRepo();
    const state = await r2.load();
    expect(state.kind).toBe('with-budget');
    if (state.kind === 'with-budget') {
      expect(state.budget.money.amountMinor).toBe(60000000);
      expect(state.budget.money.currency.code).toBe('COP');
    }
    db2.close();
  });

  it('AC-10/D-R4: round-trip exacto del tope sin pérdida de precisión (INTEGER)', async () => {
    const { repo: r1, db: db1 } = openRepo();
    await r1.save(budget(MONEY_MAX_MINOR, 'USD'));
    db1.close();

    const { repo: r2, db: db2 } = openRepo();
    const state = await r2.load();
    if (state.kind === 'with-budget') {
      expect(state.budget.money.amountMinor).toBe(99999999999);
    } else {
      throw new Error('expected with-budget');
    }
    db2.close();
  });

  it('AC-05: editar (save de nuevo) reemplaza y persiste el nuevo valor', async () => {
    const { repo: r1, db: db1 } = openRepo();
    await r1.save(budget(50000000, 'COP'));
    await r1.save(budget(60000000, 'COP'));
    db1.close();

    const { repo: r2, db: db2 } = openRepo();
    const state = await r2.load();
    if (state.kind === 'with-budget') expect(state.budget.money.amountMinor).toBe(60000000);
    else throw new Error('expected with-budget');
    db2.close();
  });
});

describe('SqliteBudgetRepository — clear persistente (AC-06)', () => {
  it('AC-06: clear -> reabrir -> no-budget', async () => {
    const { repo: r1, db: db1 } = openRepo();
    await r1.save(budget(60000000, 'COP'));
    await r1.clear();
    db1.close();

    const { repo: r2, db: db2 } = openRepo();
    expect((await r2.load()).kind).toBe('no-budget');
    db2.close();
  });
});

describe('SqliteBudgetRepository — defensivo (AC-14/15)', () => {
  it('AC-14: DB vacía (sin fila) -> no-budget, sin throw', async () => {
    const { repo, db } = openRepo();
    expect((await repo.load()).kind).toBe('no-budget');
    db.close();
  });

  it('AC-15: user_version desconocida (futura) -> no-budget sin throw', async () => {
    // ES: graba un budget válido y luego fuerza una versión futura en la DB.
    // EN: store a valid budget, then force a future schema version in the DB.
    const { repo: r1, db: db1 } = openRepo();
    await r1.save(budget(60000000, 'COP'));
    db1.close();

    const db2 = new DatabaseSync(dbPath);
    db2.exec('PRAGMA user_version = 999');
    const r2 = new SqliteBudgetRepository(db2);
    expect((await r2.load()).kind).toBe('no-budget');
    db2.close();
  });

  it('AC-14: fila con moneda fuera de whitelist -> no-budget (degradación de dominio)', async () => {
    // ES: inserta directamente una moneda no curada saltando el dominio (simula corrupción).
    // EN: directly insert a non-curated currency bypassing the domain (simulate corruption).
    const { repo: r1, db: db1 } = openRepo();
    await r1.save(budget(60000000, 'COP'));
    db1.exec("UPDATE budget SET currency_code = 'XYZ' WHERE id = 1");
    const state = await r1.load();
    expect(state.kind).toBe('no-budget');
    db1.close();
  });
});

describe('SqliteBudgetRepository — minimización + seguridad (AC-16)', () => {
  it('AC-16: amount_minor se persiste como INTEGER (no REAL)', async () => {
    const { repo, db } = openRepo();
    await repo.save(budget(60000000, 'COP'));
    const row = db
      .prepare('SELECT typeof(amount_minor) AS t, amount_minor AS v FROM budget WHERE id = 1')
      .get() as { t: string; v: number };
    expect(row.t).toBe('integer');
    expect(row.v).toBe(60000000);
    db.close();
  });

  it('AC-16: la fila persiste solo monto + moneda + metadatos (sin símbolo ni derivados)', async () => {
    const { repo, db } = openRepo();
    await repo.save(budget(60000000, 'COP'));
    const row = db.prepare('SELECT * FROM budget WHERE id = 1').get() as Record<string, unknown>;
    // ES: solo columnas del data-design; ninguna llamada "symbol"/"amount_major"/"label".
    // EN: only data-design columns; no symbol/amount_major/label.
    expect(Object.keys(row)).not.toContain('symbol');
    expect(row['amount_minor']).toBe(60000000);
    expect(row['currency_code']).toBe('COP');
    db.close();
  });

  it('AC-16/BR-P5: el monto NO aparece en logs', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const { repo, db } = openRepo();
    await repo.save(budget(60000000, 'COP'));
    await repo.load();
    await repo.clear();

    const all = [...logSpy.mock.calls, ...errSpy.mock.calls, ...warnSpy.mock.calls]
      .flat()
      .map(String)
      .join(' ');
    expect(all).not.toContain('60000000');
    expect(all).not.toContain('600000');

    logSpy.mockRestore();
    errSpy.mockRestore();
    warnSpy.mockRestore();
    db.close();
  });

  it('schemaVersion del adaptador coincide con user_version tras save', async () => {
    const { repo, db } = openRepo();
    await repo.save(budget(60000000, 'COP'));
    const row = db.prepare('PRAGMA user_version').get() as { user_version: number };
    expect(row.user_version).toBe(BUDGET_SCHEMA_VERSION);
    db.close();
  });
});
