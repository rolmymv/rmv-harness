// ES: Constantes de dinero compartidas (evita ciclo parser <-> money). EN: Shared money constants.
export const MONEY_DECIMALS = 2 as const; // BR-A2 — 2 decimales fijos / fixed 2 decimals
export const MONEY_MAX_MINOR = 99_999_999_999 as const; // BR-A3 — 999_999_999.99 en céntimos / cap in cents
