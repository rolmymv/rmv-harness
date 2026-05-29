// ES: Puerto de saneamiento de nota. El dominio define el contrato; el adaptador lo implementa.
//     Aísla la política HTML-strip + CSV-neutralization (CA-SEC-3, I-05, ADR-07).
// EN: Note-sanitization port. Domain defines the contract; the adapter implements it.
//     Isolates HTML-strip + CSV-neutralization policy (CA-SEC-3, I-05, ADR-07).

export interface NoteSanitizer {
  /**
   * ES: Quita/escapa HTML y neutraliza inyección CSV (prefija `'` si el primer char es
   *     `=`, `+`, `-`, `@`, TAB o CR). NO trunca — eso lo hace Nota.create.
   * EN: Strips/escapes HTML and neutralizes CSV injection (prefixes `'` if the first char is
   *     `=`, `+`, `-`, `@`, TAB or CR). Does NOT truncate — Nota.create does that.
   */
  sanitize(raw: string): string;
}
