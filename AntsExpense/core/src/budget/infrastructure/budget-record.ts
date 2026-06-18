// ES: DTO persistido + mapeo defensivo dominio <-> record. Guardián de AC-14/AC-15/AC-16.
//     recordToState NUNCA lanza: cualquier fallo degrada a NO_BUDGET (BR-P4).
// EN: Persisted DTO + defensive domain <-> record mapping. recordToState NEVER throws -> NO_BUDGET.
import { Money } from '../domain/money.js';
import { Currency } from '../domain/currency.js';
import { Budget } from '../domain/budget.js';
import { type BudgetState, NO_BUDGET, withBudget } from '../domain/budget-state.js';

// ES: Versión de esquema del registro persistido (BR-P3, AC-15). EN: Persisted schema version.
export const BUDGET_SCHEMA_VERSION = 1 as const;

// ES: Forma del registro persistido — SOLO 3 campos (minimización, AC-16). EN: 3-field record only.
export interface BudgetRecord {
  schemaVersion: number;
  amountMinor: number;
  currencyCode: string;
}

// ES: Dominio -> record (solo campos mínimos, sin símbolo ni derivados). AC-16.
// EN: Domain -> record (minimal fields only).
export function budgetToRecord(b: Budget): BudgetRecord {
  return {
    schemaVersion: BUDGET_SCHEMA_VERSION,
    amountMinor: b.money.amountMinor,
    currencyCode: b.money.currency.code,
  };
}

// ES: Type guard estructural mínimo. EN: Minimal structural type guard.
function isRecordLike(raw: unknown): raw is Record<string, unknown> {
  return typeof raw === 'object' && raw !== null;
}

// ES: Mapeo DEFENSIVO record -> estado. Valida versión, integralidad, monto y moneda reusando las
//     factories del dominio (no duplica reglas). CUALQUIER fallo => NO_BUDGET, sin throw. AC-14/AC-15.
// EN: DEFENSIVE record -> state. Validates version, amount and currency via domain factories.
export function recordToState(raw: unknown): BudgetState {
  try {
    if (!isRecordLike(raw)) {
      return NO_BUDGET;
    }
    // ES: versión: debe existir y coincidir EXACTO (versión futura/desconocida => NO_BUDGET). AC-15.
    // EN: version must exist and match exactly.
    if (raw['schemaVersion'] !== BUDGET_SCHEMA_VERSION) {
      return NO_BUDGET;
    }
    const amountMinor = raw['amountMinor'];
    const currencyCode = raw['currencyCode'];
    if (typeof amountMinor !== 'number' || typeof currencyCode !== 'string') {
      return NO_BUDGET;
    }
    // ES: moneda contra whitelist de dominio (L4). EN: currency against domain whitelist.
    const currency = Currency.create(currencyCode);
    if (!currency.ok) {
      return NO_BUDGET;
    }
    // ES: monto contra invariantes de dominio (entero, >0, <= tope). EN: amount against domain invariants.
    const money = Money.fromMinor(amountMinor, currency.value);
    if (!money.ok) {
      return NO_BUDGET;
    }
    return withBudget(Budget.set(money.value));
  } catch {
    // ES: último seguro: nada puede escapar como excepción (BR-P4). EN: last resort: never throw.
    return NO_BUDGET;
  }
}
