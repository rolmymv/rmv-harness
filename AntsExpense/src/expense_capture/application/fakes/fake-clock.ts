// ES: Implementación fake del puerto Clock para tests.
//     Permite controlar el instante "actual" de forma determinista.
// EN: Fake implementation of the Clock port for tests.
//     Allows controlling the "current" instant deterministically.

import type { Clock } from '../ports/clock.ts';

export class FakeClock implements Clock {
  // ES: Timestamp interno controlable.
  // EN: Controllable internal timestamp.
  private _now: Date;

  /**
   * ES: Crea un FakeClock con el instante inicial dado.
   *     Si no se provee, usa la fecha actual (para evitar undefined).
   * EN: Creates a FakeClock with the given initial instant.
   *     If not provided, uses the current date (to avoid undefined).
   */
  constructor(initial: Date = new Date()) {
    // ES: Copia defensiva para que la mutación externa no afecte el estado interno.
    // EN: Defensive copy so external mutation doesn't affect internal state.
    this._now = new Date(initial.getTime());
  }

  /**
   * ES: Devuelve el instante actual del fake (copia defensiva).
   * EN: Returns the fake's current instant (defensive copy).
   */
  now(): Date {
    return new Date(this._now.getTime());
  }

  /**
   * ES: Avanza (o retrocede) el reloj al instante dado.
   *     Útil en tests para simular el paso del tiempo sin llamar a Date.now().
   * EN: Advances (or rewinds) the clock to the given instant.
   *     Useful in tests to simulate time passing without calling Date.now().
   */
  setNow(date: Date): void {
    this._now = new Date(date.getTime());
  }

  /**
   * ES: Avanza el reloj en `ms` milisegundos.
   * EN: Advances the clock by `ms` milliseconds.
   */
  advance(ms: number): void {
    this._now = new Date(this._now.getTime() + ms);
  }
}
