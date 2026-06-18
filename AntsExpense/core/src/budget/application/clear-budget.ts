// ES: Caso de uso ClearBudget — reset confirmado a "sin-presupuesto". AC-06.
//     La CONFIRMACIÓN del usuario (Q6/BR-S1) es responsabilidad de la UI (diferida).
// EN: ClearBudget use case — confirmed reset to "no-budget". User confirmation is a UI concern.
import { type BudgetRepository } from './ports/budget-repository.js';

export class ClearBudget {
  constructor(private readonly repo: BudgetRepository) {}

  async execute(): Promise<void> {
    await this.repo.clear();
  }
}
