// ES: Caso de uso GetBudget — leer/rehidratar. AC-02/AC-04/AC-14. Nunca lanza por dato malo
//     (delega en load() defensivo del puerto). EN: GetBudget — read/rehydrate; never throws on bad data.
import { type BudgetState } from '../domain/budget-state.js';
import { type BudgetRepository } from './ports/budget-repository.js';

export class GetBudget {
  constructor(private readonly repo: BudgetRepository) {}

  async execute(): Promise<BudgetState> {
    return this.repo.load();
  }
}
