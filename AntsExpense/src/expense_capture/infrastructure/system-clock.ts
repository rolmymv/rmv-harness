// ES: Implementación real del puerto Clock. Usa Date nativo; sin dependencias externas.
//     Usada en producción; en tests se usa FakeClock.
// EN: Real implementation of the Clock port. Uses native Date; no external dependencies.
//     Used in production; tests use FakeClock.

import type { Clock } from '../application/ports/clock.ts';

export class SystemClock implements Clock {
  /**
   * ES: Devuelve el instante actual del sistema operativo.
   * EN: Returns the current instant from the operating system.
   */
  now(): Date {
    return new Date();
  }
}
