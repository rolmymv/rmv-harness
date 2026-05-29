// ES: Puerto de reloj del sistema. La aplicación lo consume para asignar fechaHora
//     a cada gasto (invariante I-06: asignada por el sistema, no por el usuario).
//     En producción: SystemClock que llama `new Date()`.
//     En tests: FakeClock con timestamp controlable.
// EN: System clock port. The application consumes it to assign fechaHora
//     to each expense (invariant I-06: assigned by the system, not the user).
//     In production: SystemClock that calls `new Date()`.
//     In tests: FakeClock with controllable timestamp.

export interface Clock {
  /**
   * ES: Devuelve el instante actual como Date.
   * EN: Returns the current instant as Date.
   */
  now(): Date;
}
