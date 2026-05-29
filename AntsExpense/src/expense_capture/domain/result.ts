// ES: Tipo Result<T, E> — unión discriminada para representar éxito o error sin excepciones.
//     El adaptador primario (CLI) hace pattern-matching exhaustivo sobre `ok`.
// EN: Result<T, E> type — discriminated union to represent success or error without exceptions.
//     The primary adapter (CLI) does exhaustive pattern matching over `ok`.

export type Result<T, E> =
  | { readonly ok: true;  readonly value: T }
  | { readonly ok: false; readonly error: E };

/**
 * ES: Construye un resultado exitoso.
 * EN: Builds a successful result.
 */
export function Ok<T, E>(value: T): Result<T, E> {
  return { ok: true, value };
}

/**
 * ES: Construye un resultado de error.
 * EN: Builds an error result.
 */
export function Err<T, E>(error: E): Result<T, E> {
  return { ok: false, error };
}
