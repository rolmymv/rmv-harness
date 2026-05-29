// ES: Value Object Nota. Encapsula el texto opcional de la nota del gasto.
//     Invariantes: I-04 (≤140 chars), I-05 (sin HTML/CSV inyectable, vía sanitizer).
// EN: Value Object Nota. Encapsulates the optional expense note text.
//     Invariants: I-04 (≤140 chars), I-05 (no injectable HTML/CSV, via sanitizer).

import type { NoteSanitizer } from '../ports/note-sanitizer.ts';

// ES: Límite máximo de caracteres para la nota (CA-04b).
// EN: Maximum character limit for the note (CA-04b).
const MAX_LENGTH = 140;

export class Nota {
  // ES: Valor saneado y truncado de la nota.
  // EN: Sanitized and truncated note value.
  readonly value: string;

  // ES: Constructor privado — la única vía de creación es Nota.create.
  // EN: Private constructor — the only creation path is Nota.create.
  private constructor(value: string) {
    this.value = value;
  }

  /**
   * ES: Crea una Nota aplicando el sanitizer y truncando a MAX_LENGTH.
   *     - Acepta cadena vacía (nota opcional, CA-04).
   *     - Invoca `sanitizer.sanitize` ANTES de truncar.
   *     - Trunca a 140 chars si el resultado excede el límite (CA-04b).
   * EN: Creates a Nota by applying the sanitizer and truncating to MAX_LENGTH.
   *     - Accepts empty string (optional note, CA-04).
   *     - Calls `sanitizer.sanitize` BEFORE truncating.
   *     - Truncates to 140 chars if the result exceeds the limit (CA-04b).
   */
  static create(raw: string, sanitizer: NoteSanitizer): Nota {
    // ES: Paso 1 — sanear (HTML strip + CSV neutralization).
    // EN: Step 1 — sanitize (HTML strip + CSV neutralization).
    const sanitized = sanitizer.sanitize(raw);

    // ES: Paso 2 — truncar a 140 chars si es necesario.
    // EN: Step 2 — truncate to 140 chars if needed.
    const truncated = sanitized.length > MAX_LENGTH
      ? sanitized.slice(0, MAX_LENGTH)
      : sanitized;

    return new Nota(truncated);
  }

  /**
   * ES: Indica si la nota está vacía.
   * EN: Indicates whether the note is empty.
   */
  get isEmpty(): boolean {
    return this.value === '';
  }

  /**
   * ES: Igualdad estructural: dos Nota son iguales si sus valores son iguales.
   * EN: Structural equality: two Nota are equal if their values are equal.
   */
  equals(other: Nota): boolean {
    return this.value === other.value;
  }

  /**
   * ES: Representación de cadena (solo para logging/debugging).
   * EN: String representation (for logging/debugging only).
   */
  toString(): string {
    return this.value;
  }
}
