// ES: Composition root para Node (tests/CLI de smoke). Inyecta el repo concreto en los casos de uso.
// EN: Composition root for Node (tests/smoke CLI). Wires the concrete repo into use cases.
import { type BudgetRepository } from '../application/ports/budget-repository.js';
import { SetBudget } from '../application/set-budget.js';
import { EditBudget } from '../application/edit-budget.js';
import { GetBudget } from '../application/get-budget.js';
import { ClearBudget } from '../application/clear-budget.js';

export interface BudgetApp {
  setBudget: SetBudget;
  editBudget: EditBudget;
  getBudget: GetBudget;
  clearBudget: ClearBudget;
}

export function composeBudgetApp(repo: BudgetRepository): BudgetApp {
  return {
    setBudget: new SetBudget(repo),
    editBudget: new EditBudget(repo),
    getBudget: new GetBudget(repo),
    clearBudget: new ClearBudget(repo),
  };
}
