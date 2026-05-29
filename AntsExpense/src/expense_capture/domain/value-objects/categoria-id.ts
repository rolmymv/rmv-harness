// ES: Value Object CategoriaId. Referencia a una categoría de gasto; nunca vacía (I-03).
//     Incluye la constante "general" como categoría por defecto del sistema.
// EN: Value Object CategoriaId. Reference to an expense category; never empty (I-03).
//     Includes the "general" constant as the system default category.

export class CategoriaIdError extends Error {
  // ES: Error de dominio para CategoriaId inválido.
  // EN: Domain error for invalid CategoriaId.
  constructor(message: string) {
    super(message);
    this.name = 'CategoriaIdError';
  }
}

export class CategoriaId {
  // ES: Valor del identificador de categoría.
  // EN: Category identifier value.
  readonly value: string;

  // ES: Constructor privado — usar CategoriaId.of o CategoriaId.general.
  // EN: Private constructor — use CategoriaId.of or CategoriaId.general.
  private constructor(value: string) {
    this.value = value;
  }

  /**
   * ES: Crea un CategoriaId a partir de una cadena no vacía.
   * EN: Creates a CategoriaId from a non-empty string.
   */
  static of(value: string): CategoriaId {
    // ES: Rechaza cadena vacía o solo espacios (I-03).
    // EN: Reject empty string or whitespace-only (I-03).
    if (value.trim() === '') {
      throw new CategoriaIdError('CategoriaId inválido: el id no puede estar vacío (I-03)');
    }
    return new CategoriaId(value.trim());
  }

  /**
   * ES: Categoría por defecto del sistema ("General" — no borrable, I-07).
   * EN: System default category ("General" — non-deletable, I-07).
   */
  static get general(): CategoriaId {
    return new CategoriaId('general');
  }

  /**
   * ES: Igualdad estructural.
   * EN: Structural equality.
   */
  equals(other: CategoriaId): boolean {
    return this.value === other.value;
  }

  toString(): string {
    return this.value;
  }
}
