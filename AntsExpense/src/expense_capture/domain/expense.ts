// ES: Entidad de dominio Expense. TS puro, sin dependencias de framework/infra. Inmutable.
//     La entidad no puede existir en estado inválido: los invariantes I-01..I-07 se
//     garantizan por construcción en los Value Objects que recibe.
// EN: Domain entity Expense. Pure TS, no framework/infra deps. Immutable.
//     The entity cannot exist in an invalid state: invariants I-01..I-07 are guaranteed
//     by construction in the Value Objects it receives.

import { ExpenseId } from './value-objects/expense-id.ts';
import { Monto } from './value-objects/monto.ts';
import { CategoriaId } from './value-objects/categoria-id.ts';
import { FechaHora } from './value-objects/fecha-hora.ts';
import { Nota } from './value-objects/nota.ts';
import { Moneda } from './value-objects/moneda.ts';

// ES: Props para el factory method Expense.register.
// EN: Props for the Expense.register factory method.
export interface ExpenseProps {
  monto: Monto;           // I-01: entero > 0; I-02: sin decimales
  categoriaId: CategoriaId; // I-03: nunca huérfana
  fechaHora: FechaHora;  // I-06: asignada por el sistema
  nota: Nota;             // I-04: ≤140; I-05: sin HTML/CSV inyectable
  moneda: Moneda;         // moneda fija global
}

// ES: Props para Expense.reconstitute — incluye el id existente desde persistencia.
// EN: Props for Expense.reconstitute — includes the existing id from persistence.
export interface ExpenseReconstituteProps extends ExpenseProps {
  id: ExpenseId;
}

export class Expense {
  // ES: Identidad del gasto (UUID v4, inmutable).
  // EN: Expense identity (UUID v4, immutable).
  readonly id: ExpenseId;

  // ES: Monto (entero > 0, sin decimales). Invariantes I-01 e I-02 garantizados por Monto.parse.
  // EN: Amount (integer > 0, no decimals). Invariants I-01 and I-02 guaranteed by Monto.parse.
  readonly monto: Monto;

  // ES: Categoría (nunca vacía). Invariante I-03 garantizado por CategoriaId.of.
  // EN: Category (never empty). Invariant I-03 guaranteed by CategoriaId.of.
  readonly categoriaId: CategoriaId;

  // ES: Instante de registro (inmutable). Invariante I-06 garantizado por FechaHora + Clock.
  // EN: Registration instant (immutable). Invariant I-06 guaranteed by FechaHora + Clock.
  readonly fechaHora: FechaHora;

  // ES: Nota saneada y truncada a ≤140. Invariantes I-04 e I-05 garantizados por Nota.create.
  // EN: Note sanitized and truncated to ≤140. Invariants I-04 and I-05 guaranteed by Nota.create.
  readonly nota: Nota;

  // ES: Moneda fija global (no editable por gasto).
  // EN: Fixed global currency (not editable per expense).
  readonly moneda: Moneda;

  // ES: Constructor privado — único punto de creación es Expense.register.
  //     Recibe VOs ya validados → la entidad NUNCA puede existir en estado inválido.
  // EN: Private constructor — the only creation point is Expense.register.
  //     Receives pre-validated VOs → the entity can NEVER exist in an invalid state.
  private constructor(
    id: ExpenseId,
    monto: Monto,
    categoriaId: CategoriaId,
    fechaHora: FechaHora,
    nota: Nota,
    moneda: Moneda,
  ) {
    this.id = id;
    this.monto = monto;
    this.categoriaId = categoriaId;
    this.fechaHora = fechaHora;
    this.nota = nota;
    this.moneda = moneda;
  }

  /**
   * ES: Factory method — único punto de creación de un Expense.
   *     Genera un ExpenseId único (UUID v4) vía CSPRNG (node:crypto).
   *     Recibe VOs ya construidos y validados; la entidad NO re-valida
   *     (los invariantes los garantizan los VOs por construcción).
   * EN: Factory method — the only Expense creation point.
   *     Generates a unique ExpenseId (UUID v4) via CSPRNG (node:crypto).
   *     Receives already-constructed and validated VOs; the entity does NOT re-validate
   *     (invariants are guaranteed by VOs by construction).
   */
  static register(props: ExpenseProps): Expense {
    return new Expense(
      ExpenseId.generate(),
      props.monto,
      props.categoriaId,
      props.fechaHora,
      props.nota,
      props.moneda,
    );
  }

  /**
   * ES: Factory method de reconstrucción — restaura un Expense desde persistencia
   *     preservando el id original. NO genera un nuevo UUID.
   *     Reemplaza el hack Object.assign que usaba la infra en PR3.
   * EN: Reconstitution factory method — restores an Expense from persistence
   *     preserving the original id. Does NOT generate a new UUID.
   *     Replaces the Object.assign hack used by the infra in PR3.
   */
  static reconstitute(props: ExpenseReconstituteProps): Expense {
    return new Expense(
      props.id,
      props.monto,
      props.categoriaId,
      props.fechaHora,
      props.nota,
      props.moneda,
    );
  }
}
