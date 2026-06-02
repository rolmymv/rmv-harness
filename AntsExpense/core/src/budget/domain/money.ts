// ES: VO Money — dinero EXACTO como entero en menor unidad (céntimos). NUNCA float.
// EN: Money VO — exact money as integer minor unit (cents). NEVER float.
import { type Result, ok, err } from './result.js';
import { type DomainError } from './errors.js';
import { Currency } from './currency.js';
import { parseAmountToMinor } from './amount-parser.js';
import { MONEY_DECIMALS, MONEY_MAX_MINOR } from './money-constants.js';

export { MONEY_DECIMALS, MONEY_MAX_MINOR };

export class Money {
  private constructor(
    public readonly amountMinor: number, // ES: entero >0 en menor unidad / positive integer minor unit
    public readonly currency: Currency,
  ) {}

  // ES: Factory desde menor-unidad ya canónica (entero). Valida integralidad, >0, tope.
  // EN: Factory from already-canonical integer minor unit. Validates integer-ness, >0, cap.
  static fromMinor(amountMinor: number, currency: Currency): Result<Money, DomainError> {
    // ES: integralidad primero: 1.5 no es céntimo entero. EN: integer-ness first.
    if (!Number.isInteger(amountMinor)) {
      return err({ kind: 'AMOUNT_TOO_MANY_DECIMALS' });
    }
    if (amountMinor <= 0) {
      return err({ kind: 'AMOUNT_NOT_POSITIVE' });
    }
    if (amountMinor > MONEY_MAX_MINOR) {
      return err({ kind: 'AMOUNT_EXCEEDS_CAP' });
    }
    return ok(new Money(amountMinor, currency));
  }

  // ES: Factory locale-aware: parsea texto del usuario -> canónico -> fromMinor.
  // EN: Locale-aware factory: parse user text -> canonical -> fromMinor.
  static fromInput(raw: string, currency: Currency, locale: string): Result<Money, DomainError> {
    const parsed = parseAmountToMinor(raw, locale);
    if (!parsed.ok) {
      return parsed;
    }
    return Money.fromMinor(parsed.value, currency);
  }

  // ES: Igualdad por valor (monto + moneda). EN: Value equality (amount + currency).
  equals(other: Money): boolean {
    return this.amountMinor === other.amountMinor && this.currency.equals(other.currency);
  }
}
