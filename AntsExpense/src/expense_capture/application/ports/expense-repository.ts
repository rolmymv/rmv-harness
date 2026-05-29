// ES: Puerto de persistencia de gastos. La aplicación depende de esta abstracción;
//     la infraestructura (SQLite, etc.) la implementa en PR3.
//     watchAll retorna un AsyncIterable para soporte de streaming en tiempo real (CA-05).
// EN: Expense persistence port. The application depends on this abstraction;
//     infrastructure (SQLite, etc.) implements it in PR3.
//     watchAll returns an AsyncIterable for real-time streaming support (CA-05).

import type { Expense } from '../../domain/expense.ts';
import type { ExpenseId } from '../../domain/value-objects/expense-id.ts';

export interface ExpenseRepository {
  /**
   * ES: Persiste un gasto. Lanza (o rechaza) con mensaje descriptivo si falla.
   * EN: Persists an expense. Throws (or rejects) with a descriptive message on failure.
   */
  save(expense: Expense): Promise<void>;

  /**
   * ES: Devuelve todos los gastos ordenados por fechaHora descendente (más reciente primero).
   *     Implementación en memoria devuelve snapshot; SQLite devuelve query ordenada.
   * EN: Returns all expenses sorted by fechaHora descending (most recent first).
   *     In-memory returns a snapshot; SQLite returns a sorted query.
   */
  findAll(): Promise<Expense[]>;

  /**
   * ES: Stream reactivo de gastos — emite el listado completo cada vez que cambia el store.
   *     Reservado para PR4 (CLI watcher); los tests de aplicación no lo ejercen directamente.
   * EN: Reactive expense stream — emits the full list whenever the store changes.
   *     Reserved for PR4 (CLI watcher); application tests do not exercise it directly.
   */
  watchAll(): AsyncIterable<Expense[]>;

  /**
   * ES: Busca un gasto por su id. Devuelve undefined si no existe.
   * EN: Finds an expense by its id. Returns undefined if not found.
   */
  findById(id: ExpenseId): Promise<Expense | undefined>;
}
