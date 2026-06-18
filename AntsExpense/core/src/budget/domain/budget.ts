// ES: Agregado raíz Budget. Inmutable: editar / reetiquetar devuelven un NUEVO Budget.
// EN: Budget aggregate root. Immutable: edit / relabel return a NEW Budget.
import { Money } from './money.js';
import { Currency } from './currency.js';

export class Budget {
  private constructor(public readonly money: Money) {}

  // ES: Crea un presupuesto (fijar por primera vez o sobre-escribir). AC-01.
  // EN: Create a budget (set first time or overwrite).
  static set(money: Money): Budget {
    return new Budget(money);
  }

  // ES: Reemplaza monto+moneda devolviendo un nuevo Budget. AC-03.
  // EN: Replace amount+currency returning a new Budget.
  edit(newMoney: Money): Budget {
    return new Budget(newMoney);
  }

  // ES: Reetiqueta la moneda CONSERVANDO amountMinor (sin reconversión por tasa). AC-07.
  // EN: Relabel currency KEEPING amountMinor (no FX reconversion).
  relabelCurrency(newCurrency: Currency): Budget {
    // ES: amountMinor ya es válido (>0, entero, <= tope); reusar fromMinor no puede fallar aquí,
    //     pero respetamos el contrato sin lanzar: si fallara, mantenemos el budget actual.
    // EN: amountMinor is already valid; reuse fromMinor; on the impossible failure keep current.
    const relabeled = Money.fromMinor(this.money.amountMinor, newCurrency);
    return relabeled.ok ? new Budget(relabeled.value) : this;
  }
}
