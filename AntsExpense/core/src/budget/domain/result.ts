// ES: Resultado explícito. ok=true => value; ok=false => error. Sin throw en validación.
// EN: Explicit result. ok=true => value; ok=false => error. No throw for validation flow.
export type Result<T, E> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E };

// ES: Constructor de éxito. EN: Success constructor.
export const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });

// ES: Constructor de error. EN: Error constructor.
export const err = <E>(error: E): Result<never, E> => ({ ok: false, error });
