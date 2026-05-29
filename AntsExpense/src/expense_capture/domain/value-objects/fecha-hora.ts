// ES: Value Object FechaHora. Instante de registro del gasto; asignado por el sistema (I-06).
//     Inmutable: hace copias defensivas del Date para evitar mutación externa.
// EN: Value Object FechaHora. Expense registration instant; assigned by the system (I-06).
//     Immutable: makes defensive copies of Date to prevent external mutation.

export class FechaHora {
  // ES: Almacena el timestamp como número de milisegundos (inmutable, primitivo).
  // EN: Stores the timestamp as milliseconds number (immutable, primitive).
  private readonly _ms: number;

  // ES: Constructor privado — usar FechaHora.from.
  // EN: Private constructor — use FechaHora.from.
  private constructor(ms: number) {
    this._ms = ms;
  }

  /**
   * ES: Crea una FechaHora desde un Date. Hace copia defensiva del valor.
   * EN: Creates a FechaHora from a Date. Makes a defensive copy of the value.
   */
  static from(date: Date): FechaHora {
    // ES: Extraemos solo el timestamp (número) para inmutabilidad total.
    // EN: We extract only the timestamp (number) for full immutability.
    return new FechaHora(date.getTime());
  }

  /**
   * ES: Devuelve una copia defensiva del Date. Cada llamada devuelve una instancia nueva.
   * EN: Returns a defensive copy of the Date. Each call returns a new instance.
   */
  get value(): Date {
    return new Date(this._ms);
  }

  /**
   * ES: Representación ISO-8601 UTC (útil para persistencia y logging).
   * EN: ISO-8601 UTC representation (useful for persistence and logging).
   */
  toISOString(): string {
    return new Date(this._ms).toISOString();
  }

  /**
   * ES: Igualdad estructural: mismo instante en el tiempo.
   * EN: Structural equality: same instant in time.
   */
  equals(other: FechaHora): boolean {
    return this._ms === other._ms;
  }

  toString(): string {
    return this.toISOString();
  }
}
