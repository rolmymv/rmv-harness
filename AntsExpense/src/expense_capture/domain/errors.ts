// ES: Errores del caso de uso RegisterExpense como unión discriminada.
//     La CLI/UI ramifica por `kind` sin estados ocultos; la exhaustividad la verifica
//     el compilador TS en modo strict.
// EN: RegisterExpense use-case errors as discriminated union.
//     CLI/UI branches by `kind` with no hidden states; exhaustiveness is checked
//     by the TS compiler in strict mode.

export type RegisterExpenseError =
  | { readonly kind: 'montoInvalido';       readonly raw: string }
  | { readonly kind: 'notaInvalida';        readonly reason: string }
  | { readonly kind: 'persistenciaFallida'; readonly cause: string };
