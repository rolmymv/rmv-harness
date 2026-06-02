// ES: Unión cerrada y discriminada de errores de validación de dominio. Sin PII en el mensaje.
// EN: Closed, discriminated union of domain validation errors. No PII in messages.
export type DomainError =
  | { readonly kind: 'AMOUNT_NOT_POSITIVE' } // BR-A1 (AC-08)
  | { readonly kind: 'AMOUNT_TOO_MANY_DECIMALS' } // BR-A2 (AC-09)
  | { readonly kind: 'AMOUNT_EXCEEDS_CAP' } // BR-A3 (AC-10)
  | { readonly kind: 'AMOUNT_UNPARSEABLE' } // BR-A4 (AC-11)
  | { readonly kind: 'CURRENCY_NOT_SUPPORTED' }; // BR-C1/BR-C2 (AC-13)

export type DomainErrorKind = DomainError['kind'];
