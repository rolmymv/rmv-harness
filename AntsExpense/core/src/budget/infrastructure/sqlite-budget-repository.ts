// ES: Adaptador SQLite. ÚNICO lugar con SQL. Consultas SIEMPRE parametrizadas (nunca interpolación).
//     Versión de esquema en PRAGMA user_version (data-design D-VER). Lectura defensiva L0..L5 (§4):
//     cualquier fallo de dato => NO_BUDGET, sin throw. El monto NUNCA se loguea (BR-P5).
// EN: SQLite adapter. The ONLY SQL-aware place. Always parameterized queries. Schema version in
//     PRAGMA user_version. Defensive read L0..L5: any data failure => NO_BUDGET, no throw. Amount never logged.
import { type Budget } from '../domain/budget.js';
import { type BudgetState, NO_BUDGET } from '../domain/budget-state.js';
import { type BudgetRepository } from '../application/ports/budget-repository.js';
import { BUDGET_SCHEMA_VERSION, budgetToRecord, recordToState } from './budget-record.js';

// ES: Abstracción mínima de DB inyectable (forma compatible node:sqlite DatabaseSync / expo-sqlite-like).
// EN: Minimal injectable DB abstraction (shape compatible with node:sqlite / expo-sqlite-like).
export interface SqliteStatement {
  run(...params: unknown[]): unknown;
  get(...params: unknown[]): unknown;
  all(...params: unknown[]): unknown[];
}

export interface SqliteDatabase {
  exec(sql: string): void;
  prepare(sql: string): SqliteStatement;
}

// ES: DDL del singleton (data-design §1.1). minor_unit fijo a 2 en ant-01 (RS1 diferido).
// EN: Singleton DDL (data-design §1.1). minor_unit fixed to 2 in ant-01.
const CREATE_TABLE = `
  CREATE TABLE IF NOT EXISTS budget (
    id              INTEGER PRIMARY KEY CHECK (id = 1),
    amount_minor    INTEGER NOT NULL CHECK (amount_minor > 0 AND amount_minor <= 99999999999),
    currency_code   TEXT NOT NULL CHECK (length(currency_code) = 3 AND currency_code = upper(currency_code)),
    minor_unit      INTEGER NOT NULL DEFAULT 2 CHECK (minor_unit >= 0 AND minor_unit <= 4),
    created_at      INTEGER NOT NULL,
    updated_at      INTEGER NOT NULL CHECK (updated_at >= created_at)
  )
`;

export class SqliteBudgetRepository implements BudgetRepository {
  constructor(private readonly db: SqliteDatabase) {
    // ES: asegura el esquema al construir (migración forward idempotente v1). EN: ensure schema on construct.
    this.db.exec(CREATE_TABLE);
  }

  // ES: lee la versión de esquema de la DB. EN: read DB schema version.
  private userVersion(): number {
    const row = this.db.prepare('PRAGMA user_version').get() as { user_version?: number } | undefined;
    return typeof row?.user_version === 'number' ? row.user_version : 0;
  }

  async save(budget: Budget): Promise<void> {
    const record = budgetToRecord(budget);
    const now = Date.now();
    // ES: upsert single-row parametrizado; preserva created_at si ya existía. EN: parameterized upsert.
    const stmt = this.db.prepare(`
      INSERT INTO budget (id, amount_minor, currency_code, minor_unit, created_at, updated_at)
      VALUES (1, ?, ?, 2, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        amount_minor = excluded.amount_minor,
        currency_code = excluded.currency_code,
        minor_unit = excluded.minor_unit,
        updated_at = excluded.updated_at
    `);
    stmt.run(record.amountMinor, record.currencyCode, now, now);
    // ES: fija la versión de esquema de la DB (BR-P3/AC-15). EN: set DB schema version.
    this.db.exec(`PRAGMA user_version = ${BUDGET_SCHEMA_VERSION}`);
  }

  async load(): Promise<BudgetState> {
    try {
      // L1: versión soportada. Una fila se considera válida solo si user_version coincide o es 0
      //     (DB recién creada por este adaptador sin save todavía => sin fila => no-budget).
      const version = this.userVersion();
      if (version !== 0 && version !== BUDGET_SCHEMA_VERSION) {
        return NO_BUDGET; // versión futura/desconocida (AC-15)
      }

      // L2: lee la fila singleton de forma parametrizada (id=1).
      const row = this.db.prepare('SELECT amount_minor, currency_code FROM budget WHERE id = ?').get(1) as
        | { amount_minor: unknown; currency_code: unknown }
        | undefined;

      if (row === undefined) {
        return NO_BUDGET; // 0 filas: estado base normal (AC-04/AC-06)
      }

      // L3..L5: delega TODA la validación de valor en recordToState (reusa factories de dominio).
      return recordToState({
        schemaVersion: BUDGET_SCHEMA_VERSION,
        amountMinor: row.amount_minor,
        currencyCode: row.currency_code,
      });
    } catch {
      // L0: DB inaccesible/ilegible => degradación segura, sin propagar el monto a logs (BR-P5).
      return NO_BUDGET;
    }
  }

  async clear(): Promise<void> {
    // ES: borra la fila singleton de forma parametrizada. EN: delete the singleton row, parameterized.
    this.db.prepare('DELETE FROM budget WHERE id = ?').run(1);
  }
}
