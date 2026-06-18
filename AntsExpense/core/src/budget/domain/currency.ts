// ES: VO Currency — selección cerrada curada ISO 4217. El código es el dato canónico, no el símbolo.
// EN: Currency VO — curated closed ISO 4217 selection. Code is canonical, not the symbol.
import { type Result, ok, err } from './result.js';
import { type DomainError } from './errors.js';

// ES: Subconjunto curado (semilla; rmv-data lo amplía sin tocar el dominio).
// EN: Curated subset (seed; rmv-data extends it without touching the domain).
export const SUPPORTED_CURRENCIES = ['COP', 'USD', 'EUR'] as const;
export type CurrencyCode = (typeof SUPPORTED_CURRENCIES)[number];

// ES: Set para lookup O(1). EN: Set for O(1) lookup.
const SUPPORTED_SET: ReadonlySet<string> = new Set(SUPPORTED_CURRENCIES);

function isSupported(code: string): code is CurrencyCode {
  return SUPPORTED_SET.has(code);
}

export class Currency {
  private constructor(public readonly code: CurrencyCode) {}

  // ES: Factory validante. Normaliza (trim + upper) de forma determinista (C5), luego valida whitelist.
  // EN: Validating factory. Deterministic normalize (trim + upper), then whitelist check.
  static create(raw: string): Result<Currency, DomainError> {
    const normalized = raw.trim().toUpperCase();
    if (!isSupported(normalized)) {
      return err({ kind: 'CURRENCY_NOT_SUPPORTED' });
    }
    return ok(new Currency(normalized));
  }

  // ES: Igualdad por código. EN: Equality by code.
  equals(other: Currency): boolean {
    return this.code === other.code;
  }
}
