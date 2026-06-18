// ES: Puerto de salida. La aplicación depende de ESTA interfaz, no de SQLite.
//     load() devuelve BudgetState: "no-budget" cuando no hay dato O cuando la lectura es defensiva
//     (ausente/corrupto/versión desconocida). El adaptador degrada, nunca lanza por dato malo.
// EN: Outbound port. load() returns BudgetState; "no-budget" on missing OR defensive read.
import { type Budget } from '../../domain/budget.js';
import { type BudgetState } from '../../domain/budget-state.js';

export interface BudgetRepository {
  // ES: Persiste el presupuesto vigente (reemplaza). EN: Persist current budget (replace). AC-01/03/05.
  save(budget: Budget): Promise<void>;
  // ES: Rehidrata. Lectura DEFENSIVA: degrada a "no-budget" sin crashear. EN: Defensive rehydrate. AC-02/14.
  load(): Promise<BudgetState>;
  // ES: Resetea a "sin-presupuesto" de forma persistente. EN: Persistent reset. AC-06.
  clear(): Promise<void>;
}
