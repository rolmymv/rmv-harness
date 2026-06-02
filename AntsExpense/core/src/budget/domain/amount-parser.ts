// ES: Parser de dinero locale-aware -> entero en menor unidad (céntimos). Determinista. SIN float.
//     Normaliza "600.000,50" (es-CO) y "600,000.50" (en-US) al MISMO canónico 60000050.
// EN: Locale-aware money parser -> minor-unit integer (cents). Deterministic. NO float.
import { type Result, ok, err } from './result.js';
import { type DomainError } from './errors.js';
import { MONEY_DECIMALS } from './money-constants.js';

// ES: Deriva separador decimal y de miles del locale vía Intl (no hardcode).
// EN: Derive decimal and grouping separators from the locale via Intl (no hardcode).
function separatorsFor(locale: string): { decimal: string; group: string } {
  const parts = new Intl.NumberFormat(locale).formatToParts(12345.6);
  let decimal = '.';
  let group = ',';
  for (const p of parts) {
    if (p.type === 'decimal') decimal = p.value;
    if (p.type === 'group') group = p.value;
  }
  return { decimal, group };
}

export function parseAmountToMinor(raw: string, locale: string): Result<number, DomainError> {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return err({ kind: 'AMOUNT_UNPARSEABLE' });
  }

  const { decimal, group } = separatorsFor(locale);

  // ES: Detecta signo negativo explícito antes de limpiar. EN: Detect explicit negative sign.
  const negative = trimmed.startsWith('-');
  const unsigned = negative ? trimmed.slice(1) : trimmed;

  // ES: Quita los separadores de miles. EN: Strip grouping separators.
  const withoutGroup = unsigned.split(group).join('');

  // ES: Parte en entero / fracción por el separador decimal del locale.
  // EN: Split into integer / fraction by the locale decimal separator.
  const segments = withoutGroup.split(decimal);
  if (segments.length > 2) {
    // ES: Más de un separador decimal => no parseable (p. ej. "1.2.3.4").
    // EN: More than one decimal separator => unparseable.
    return err({ kind: 'AMOUNT_UNPARSEABLE' });
  }

  const intPart = segments[0] ?? '';
  const fracPart = segments[1] ?? '';

  // ES: Solo dígitos en cada parte; entero puede ser "" si viene ".50". EN: digits only.
  if (!/^\d*$/.test(intPart) || !/^\d*$/.test(fracPart)) {
    return err({ kind: 'AMOUNT_UNPARSEABLE' });
  }
  if (intPart === '' && fracPart === '') {
    return err({ kind: 'AMOUNT_UNPARSEABLE' });
  }

  // ES: Precisión fija: rechaza >2 decimales de forma determinista (no trunca silencioso). AC-09.
  // EN: Fixed precision: reject >2 decimals deterministically (no silent truncation).
  if (fracPart.length > MONEY_DECIMALS) {
    return err({ kind: 'AMOUNT_TOO_MANY_DECIMALS' });
  }

  // ES: Construye el entero en menor unidad por concatenación de dígitos (sin float intermedio).
  //     "600000" + "50" rellenado a 2 => "60000050". EN: build minor-unit integer via digits.
  const fracPadded = fracPart.padEnd(MONEY_DECIMALS, '0');
  const minorDigits = `${intPart}${fracPadded}`;
  const minor = Number(minorDigits);

  if (!Number.isInteger(minor) || !Number.isSafeInteger(minor)) {
    return err({ kind: 'AMOUNT_UNPARSEABLE' });
  }

  // ES: >0 estricto (BR-A1). Negativo o cero => no positivo. EN: strictly > 0.
  if (negative || minor <= 0) {
    return err({ kind: 'AMOUNT_NOT_POSITIVE' });
  }

  return ok(minor);
}
