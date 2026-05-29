// ES: Value Object Moneda. Código de moneda fijo global (e.g. "COP").
//     No editable por gasto; configurado a nivel de aplicación.
// EN: Value Object Moneda. Fixed global currency code (e.g. "COP").
//     Not editable per expense; configured at application level.

export class MonedaError extends Error {
  // ES: Error de dominio para Moneda inválida.
  // EN: Domain error for invalid Moneda.
  constructor(message: string) {
    super(message);
    this.name = 'MonedaError';
  }
}

export class Moneda {
  // ES: Código de la moneda (ISO 4217 por convención, p. ej. "COP", "USD").
  // EN: Currency code (ISO 4217 by convention, e.g. "COP", "USD").
  readonly code: string;

  // ES: Constructor privado — usar Moneda.of.
  // EN: Private constructor — use Moneda.of.
  private constructor(code: string) {
    this.code = code;
  }

  /**
   * ES: Crea una Moneda a partir de un código no vacío.
   * EN: Creates a Moneda from a non-empty code.
   */
  static of(code: string): Moneda {
    // ES: Rechaza código vacío.
    // EN: Reject empty code.
    if (code.trim() === '') {
      throw new MonedaError('Moneda inválida: el código no puede estar vacío');
    }
    return new Moneda(code.trim().toUpperCase());
  }

  /**
   * ES: Igualdad estructural.
   * EN: Structural equality.
   */
  equals(other: Moneda): boolean {
    return this.code === other.code;
  }

  toString(): string {
    return this.code;
  }
}
