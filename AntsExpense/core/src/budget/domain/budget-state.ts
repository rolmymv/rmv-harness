// ES: Estado del slice. "sin-presupuesto" como null-object explícito (no null disperso).
// EN: Slice state. "no-budget" as an explicit null-object.
import { Budget } from './budget.js';

export type BudgetState =
  | { readonly kind: 'no-budget' } // BR-S1 / AC-04
  | { readonly kind: 'with-budget'; readonly budget: Budget };

// ES: Singleton del estado base. EN: Base-state singleton.
export const NO_BUDGET: BudgetState = { kind: 'no-budget' };

// ES: Envuelve un Budget en el estado "con-presupuesto". EN: Wrap a Budget into "with-budget".
export const withBudget = (budget: Budget): BudgetState => ({ kind: 'with-budget', budget });
