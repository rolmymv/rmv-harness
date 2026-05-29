// ES: Value Object Monto. Representa un entero positivo estricto (> 0) sin decimales.
//     Encapsula los invariantes I-01 (monto > 0) e I-02 (sin separador decimal).
// EN: Value Object Monto. Represents a strict positive integer (> 0) without decimals.
//     Encapsulates invariants I-01 (amount > 0) and I-02 (no decimal separator).

export class MontoError extends Error {
  // ES: Error de dominio tipado para construcción inválida de Monto.
  // EN: Typed domain error for invalid Monto construction.
  constructor(message: string) {
    super(message);
    this.name = 'MontoError';
  }
}

export class Monto {
  // ES: Valor interno del monto (entero positivo).
  // EN: Internal amount value (positive integer).
  readonly value: number;

  // ES: Constructor privado — la única vía de creación es Monto.parse.
  // EN: Private constructor — the only creation path is Monto.parse.
  private constructor(value: number) {
    this.value = value;
  }

  /**
   * ES: Parsea una cadena y devuelve un Monto válido.
   *     - Normaliza ceros a la izquierda ("007" → 7, CA-08b).
   *     - Rechaza vacío, cero, negativos y decimales (CA-07, CA-08, CA-SEC-2, I-01, I-02).
   * EN: Parses a string and returns a valid Monto.
   *     - Normalizes leading zeros ("007" → 7, CA-08b).
   *     - Rejects empty, zero, negatives and decimals (CA-07, CA-08, CA-SEC-2, I-01, I-02).
   */
  static parse(raw: string): Monto {
    // ES: Rechaza cadena vacía.
    // EN: Reject empty string.
    if (raw.trim() === '') {
      throw new MontoError('Monto inválido: cadena vacía');
    }

    // ES: Rechaza separadores decimales (punto o coma) — I-02 / CA-08.
    // EN: Reject decimal separators (dot or comma) — I-02 / CA-08.
    if (raw.includes('.') || raw.includes(',')) {
      throw new MontoError('Monto inválido: no se permiten decimales (I-02)');
    }

    // ES: Parsea como entero en base 10. Normaliza ceros a la izquierda implícitamente (CA-08b).
    // EN: Parse as base-10 integer. Normalizes leading zeros implicitly (CA-08b).
    const parsed = Number(raw.trim());

    // ES: Rechaza NaN (texto no numérico).
    // EN: Reject NaN (non-numeric text).
    if (Number.isNaN(parsed)) {
      throw new MontoError(`Monto inválido: valor no numérico "${raw}"`);
    }

    // ES: Rechaza negativos.
    // EN: Reject negative values.
    if (parsed < 0) {
      throw new MontoError(`Monto inválido: valor negativo (${parsed})`);
    }

    // ES: Rechaza cero (I-01: monto > 0).
    // EN: Reject zero (I-01: amount > 0).
    if (parsed === 0) {
      throw new MontoError('Monto inválido: el monto debe ser mayor que cero (I-01)');
    }

    // ES: Valida que sea entero (sin parte fraccionaria residual).
    // EN: Validate that it is an integer (no residual fractional part).
    if (!Number.isInteger(parsed)) {
      throw new MontoError('Monto inválido: se requiere un entero (I-02)');
    }

    return new Monto(parsed);
  }

  /**
   * ES: Igualdad estructural: dos Monto son iguales si sus valores son iguales.
   * EN: Structural equality: two Monto are equal if their values are equal.
   */
  equals(other: Monto): boolean {
    return this.value === other.value;
  }

  /**
   * ES: Representación de cadena (solo para logging/debugging — nunca para persistir).
   * EN: String representation (for logging/debugging only — never for persistence).
   */
  toString(): string {
    return String(this.value);
  }
}
