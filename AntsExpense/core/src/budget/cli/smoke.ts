// ES: Smoke CLI ejecutable en Node (UAT del core sin React Native). Ejerce el ciclo completo:
//     set -> reabrir -> get -> edit -> reabrir -> get -> clear -> reabrir -> get.
//     "Reabrir" = nueva conexión + nueva instancia de repo sobre el MISMO archivo SQLite.
//     Sale con código 0 si todo cumple lo esperado; !=0 si algo falla. El monto NO se loguea crudo
//     fuera de la salida explícita del smoke (que SÍ lo muestra por ser una verificación manual de UAT).
// EN: Node-runnable smoke CLI (core UAT without RN). Exercises the full lifecycle. Exit 0 on success.
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { composeBudgetApp } from '../composition/compose.js';
import { SqliteBudgetRepository } from '../infrastructure/sqlite-budget-repository.js';
import { type BudgetState } from '../domain/budget-state.js';

// ES: carga el built-in node:sqlite vía require. EN: load built-in via require.
const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite') as typeof import('node:sqlite');

// ES: helper para describir un estado de forma legible (UAT). EN: human-readable state.
function describe(state: BudgetState): string {
  if (state.kind === 'no-budget') return 'no-budget';
  return `with-budget { amountMinor=${state.budget.money.amountMinor}, currency=${state.budget.money.currency.code} }`;
}

function assert(cond: boolean, msg: string): void {
  if (!cond) {
    console.error(`SMOKE FAIL: ${msg}`);
    process.exit(1);
  }
}

async function main(): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), 'ants-smoke-'));
  const dbPath = join(dir, 'budget.db');
  console.log(`[smoke] store: ${dbPath}`);

  try {
    // --- 1) SET budget (600000.00 COP) ---
    {
      const db = new DatabaseSync(dbPath);
      const app = composeBudgetApp(new SqliteBudgetRepository(db));
      const r = await app.setBudget.execute({
        rawAmount: '600.000',
        currencyRaw: 'COP',
        locale: 'es-CO',
      });
      assert(r.ok, 'set budget should succeed');
      console.log('[smoke] step 1 SET: ok (600.000 es-CO COP)');
      db.close();
    }

    // --- 2) Reabrir + GET => with-budget 60000000 COP ---
    {
      const db = new DatabaseSync(dbPath);
      const app = composeBudgetApp(new SqliteBudgetRepository(db));
      const state = await app.getBudget.execute();
      console.log(`[smoke] step 2 REOPEN+GET: ${describe(state)}`);
      assert(state.kind === 'with-budget', 'budget should survive reopen');
      if (state.kind === 'with-budget') {
        assert(state.budget.money.amountMinor === 60000000, 'amountMinor should be 60000000');
        assert(state.budget.money.currency.code === 'COP', 'currency should be COP');
      }
      db.close();
    }

    // --- 3) EDIT a 750000.00 COP, reabrir + GET ---
    {
      const db = new DatabaseSync(dbPath);
      const app = composeBudgetApp(new SqliteBudgetRepository(db));
      const r = await app.editBudget.execute({
        rawAmount: '750000.00',
        currencyRaw: 'COP',
        locale: 'en-US',
      });
      assert(r.ok, 'edit should succeed');
      db.close();
    }
    {
      const db = new DatabaseSync(dbPath);
      const app = composeBudgetApp(new SqliteBudgetRepository(db));
      const state = await app.getBudget.execute();
      console.log(`[smoke] step 3 EDIT+REOPEN+GET: ${describe(state)}`);
      assert(
        state.kind === 'with-budget' && state.budget.money.amountMinor === 75000000,
        'edited value should persist (75000000)',
      );
      db.close();
    }

    // --- 4) CLEAR, reabrir + GET => no-budget ---
    {
      const db = new DatabaseSync(dbPath);
      const app = composeBudgetApp(new SqliteBudgetRepository(db));
      await app.clearBudget.execute();
      db.close();
    }
    {
      const db = new DatabaseSync(dbPath);
      const app = composeBudgetApp(new SqliteBudgetRepository(db));
      const state = await app.getBudget.execute();
      console.log(`[smoke] step 4 CLEAR+REOPEN+GET: ${describe(state)}`);
      assert(state.kind === 'no-budget', 'cleared budget should be no-budget after reopen');
      db.close();
    }

    console.log('[smoke] OK — set -> reopen -> get -> edit -> clear all verified');
    process.exit(0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

main().catch((e) => {
  console.error('[smoke] uncaught error', e);
  process.exit(1);
});
