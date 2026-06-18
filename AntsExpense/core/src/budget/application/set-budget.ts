// ES: Caso de uso SetBudget — fijar por primera vez (o sobre-escribir). AC-01.
//     Valida (Currency + Money.fromInput) y SOLO persiste si es válido (BR-A5).
// EN: SetBudget use case — set first time (or overwrite). Validate; persist only if valid.
import { type Result, ok, err } from '../domain/result.js';
import { type DomainError } from '../domain/errors.js';
import { Currency } from '../domain/currency.js';
import { Money } from '../domain/money.js';
import { Budget } from '../domain/budget.js';
import { type BudgetRepository } from './ports/budget-repository.js';

export interface SetBudgetInput {
  rawAmount: string;
  currencyRaw: string;
  locale: string;
}

export class SetBudget {
  constructor(private readonly repo: BudgetRepository) {}

  async execute(input: SetBudgetInput): Promise<Result<Budget, DomainError>> {
    // ES: moneda primero; texto libre / no-ISO se rechaza sin tocar el repo. EN: currency first.
    const currency = Currency.create(input.currencyRaw);
    if (!currency.ok) {
      return err(currency.error);
    }
    // ES: monto locale-aware; inválido NUNCA llega a save (BR-A5/AC-08). EN: invalid never reaches save.
    const money = Money.fromInput(input.rawAmount, currency.value, input.locale);
    if (!money.ok) {
      return err(money.error);
    }
    const budget = Budget.set(money.value);
    await this.repo.save(budget);
    return ok(budget);
  }
}
