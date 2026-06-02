// ES: Caso de uso EditBudget — edita el vigente. AC-03/AC-05/AC-07. Sobre store vacío crea (D-R6).
//     Misma validación que SetBudget: un inválido NUNCA reemplaza al vigente (BR-A5).
// EN: EditBudget use case. On empty store, creates (D-R6). Invalid never replaces current.
import { type Result, ok, err } from '../domain/result.js';
import { type DomainError } from '../domain/errors.js';
import { Currency } from '../domain/currency.js';
import { Money } from '../domain/money.js';
import { Budget } from '../domain/budget.js';
import { type BudgetRepository } from './ports/budget-repository.js';

export interface EditBudgetInput {
  rawAmount: string;
  currencyRaw: string;
  locale: string;
}

export class EditBudget {
  constructor(private readonly repo: BudgetRepository) {}

  async execute(input: EditBudgetInput): Promise<Result<Budget, DomainError>> {
    const currency = Currency.create(input.currencyRaw);
    if (!currency.ok) {
      return err(currency.error);
    }
    const money = Money.fromInput(input.rawAmount, currency.value, input.locale);
    if (!money.ok) {
      return err(money.error);
    }
    // ES: rehidrata el vigente para editar; si no hay, crea (D-R6). EN: load current; if none, create.
    const current = await this.repo.load();
    const next =
      current.kind === 'with-budget'
        ? current.budget.edit(money.value)
        : Budget.set(money.value);
    await this.repo.save(next);
    return ok(next);
  }
}
