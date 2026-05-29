// ES: Value Object ExpenseId. Identidad inmutable de un gasto; UUID v4 generado via node:crypto.
// EN: Value Object ExpenseId. Immutable expense identity; UUID v4 generated via node:crypto.

import { randomUUID } from 'node:crypto';

// ES: Regex de validación UUID v4.
// EN: UUID v4 validation regex.
const UUID_V4_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class ExpenseIdError extends Error {
  // ES: Error de dominio para ExpenseId inválido.
  // EN: Domain error for invalid ExpenseId.
  constructor(message: string) {
    super(message);
    this.name = 'ExpenseIdError';
  }
}

export class ExpenseId {
  // ES: Valor del UUID (cadena inmutable).
  // EN: UUID value (immutable string).
  readonly value: string;

  // ES: Constructor privado — usar ExpenseId.generate o ExpenseId.from.
  // EN: Private constructor — use ExpenseId.generate or ExpenseId.from.
  private constructor(value: string) {
    this.value = value;
  }

  /**
   * ES: Genera un nuevo ExpenseId con UUID v4 via node:crypto (CSPRNG).
   * EN: Generates a new ExpenseId with UUID v4 via node:crypto (CSPRNG).
   */
  static generate(): ExpenseId {
    return new ExpenseId(randomUUID());
  }

  /**
   * ES: Restaura un ExpenseId desde un UUID conocido (p. ej. desde persistencia).
   *     Valida que sea un UUID v4 válido.
   * EN: Restores an ExpenseId from a known UUID (e.g. from persistence).
   *     Validates that it is a valid UUID v4.
   */
  static from(value: string): ExpenseId {
    if (!UUID_V4_REGEX.test(value)) {
      throw new ExpenseIdError(`ExpenseId inválido: "${value}" no es un UUID v4 válido`);
    }
    return new ExpenseId(value);
  }

  /**
   * ES: Igualdad estructural.
   * EN: Structural equality.
   */
  equals(other: ExpenseId): boolean {
    return this.value === other.value;
  }

  toString(): string {
    return this.value;
  }
}
