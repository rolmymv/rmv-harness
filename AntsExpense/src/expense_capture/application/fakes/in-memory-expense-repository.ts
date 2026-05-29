// ES: Implementación fake in-memory del puerto ExpenseRepository para tests de aplicación.
//     Guarda los gastos en un array ordenado; expone saveCallCount para verificar spying (U-APP-12).
// EN: In-memory fake implementation of the ExpenseRepository port for application tests.
//     Stores expenses in a sorted array; exposes saveCallCount for spy verification (U-APP-12).

import type { ExpenseRepository } from '../ports/expense-repository.ts';
import type { Expense } from '../../domain/expense.ts';
import type { ExpenseId } from '../../domain/value-objects/expense-id.ts';

export class InMemoryExpenseRepository implements ExpenseRepository {
  // ES: Almacén interno de gastos (sin orden garantizado aquí — findAll ordena).
  // EN: Internal expense store (no guaranteed order here — findAll sorts).
  private readonly _store: Expense[] = [];

  // ES: Contador de llamadas a save — para verificación en tests (U-APP-12).
  // EN: Save call counter — for verification in tests (U-APP-12).
  private _saveCallCount = 0;

  /**
   * ES: Persiste el gasto en memoria. Nunca falla (implementación ideal de test).
   * EN: Persists the expense in memory. Never fails (ideal test implementation).
   */
  async save(expense: Expense): Promise<void> {
    this._store.push(expense);
    this._saveCallCount++;
  }

  /**
   * ES: Devuelve todos los gastos ordenados por fechaHora descendente (CA-05).
   *     Copia defensiva del array para que el consumidor no pueda mutar el store.
   * EN: Returns all expenses sorted by fechaHora descending (CA-05).
   *     Defensive copy of the array so the consumer can't mutate the store.
   */
  async findAll(): Promise<Expense[]> {
    return [...this._store].sort((a, b) => {
      // ES: Descendente: timestamp mayor primero.
      // EN: Descending: larger timestamp first.
      return b.fechaHora.value.getTime() - a.fechaHora.value.getTime();
    });
  }

  /**
   * ES: Stream reactivo — en la implementación fake emite una sola vez el estado actual.
   *     Suficiente para tests; la implementación real (SQLite) usa un mecanismo de change-notify.
   * EN: Reactive stream — in the fake implementation emits once with the current state.
   *     Sufficient for tests; the real implementation (SQLite) uses a change-notify mechanism.
   */
  async *watchAll(): AsyncIterable<Expense[]> {
    yield await this.findAll();
  }

  /**
   * ES: Busca un gasto por id. Devuelve undefined si no existe.
   * EN: Finds an expense by id. Returns undefined if not found.
   */
  async findById(id: ExpenseId): Promise<Expense | undefined> {
    return this._store.find(e => e.id.equals(id));
  }

  /**
   * ES: Número de veces que save fue invocado (útil para spy en U-APP-12).
   * EN: Number of times save was invoked (useful for spy in U-APP-12).
   */
  get saveCallCount(): number {
    return this._saveCallCount;
  }

  /**
   * ES: Limpia el store — útil para reset entre tests si no se usa beforeEach.
   * EN: Clears the store — useful for reset between tests if not using beforeEach.
   */
  clear(): void {
    this._store.length = 0;
    this._saveCallCount = 0;
  }
}
