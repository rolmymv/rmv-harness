// ES: Fake en memoria que CUMPLE el contrato del puerto (round-trip, clear, load defensivo).
//     Almacena el RECORD crudo (no el agregado) para ejercer recordToState igual que SQLite.
// EN: In-memory fake honoring the port contract. Stores the RAW record to exercise recordToState.
import { type Budget } from '../domain/budget.js';
import { type BudgetState, NO_BUDGET } from '../domain/budget-state.js';
import { type BudgetRepository } from '../application/ports/budget-repository.js';
import { budgetToRecord, recordToState } from './budget-record.js';

export class InMemoryBudgetRepository implements BudgetRepository {
  // ES: dato crudo posiblemente inválido (como lo daría el storage). EN: raw, possibly-invalid data.
  private raw: unknown = undefined;

  async save(budget: Budget): Promise<void> {
    this.raw = budgetToRecord(budget);
  }

  async load(): Promise<BudgetState> {
    if (this.raw === undefined) {
      return NO_BUDGET;
    }
    return recordToState(this.raw);
  }

  async clear(): Promise<void> {
    this.raw = undefined;
  }

  // --- Helpers de test (simular corrupción/ausencia/versión desconocida) / Test helpers ---

  // ES: inyecta un dato crudo arbitrario (AC-14). EN: inject arbitrary raw data.
  seedRaw(record: unknown): void {
    this.raw = record;
  }

  // ES: registro con versión futura/desconocida (AC-15). EN: unknown-version record.
  seedUnknownVersion(): void {
    this.raw = { schemaVersion: 999, amountMinor: 1, currencyCode: 'COP' };
  }

  // ES: dato corrupto (campos mal tipados). EN: corrupt data.
  corrupt(): void {
    this.raw = { schemaVersion: 1, amountMinor: 'NaN', currencyCode: 123 };
  }
}
