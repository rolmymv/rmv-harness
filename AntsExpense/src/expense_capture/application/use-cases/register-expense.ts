// ES: Caso de uso: RegisterExpense.
//     Orquesta la construcción de un Expense desde datos crudos del usuario,
//     delega la validación a los Value Objects del dominio, y persiste vía el puerto.
//     Devuelve Result<ExpenseId, RegisterExpenseError> — nunca lanza excepciones al llamador.
// EN: Use case: RegisterExpense.
//     Orchestrates building an Expense from raw user input,
//     delegates validation to domain Value Objects, and persists via the port.
//     Returns Result<ExpenseId, RegisterExpenseError> — never throws to the caller.

import type { ExpenseRepository } from '../ports/expense-repository.ts';
import type { Clock } from '../ports/clock.ts';
import type { NoteSanitizer } from '../../domain/ports/note-sanitizer.ts';
import type { RegisterExpenseError } from '../../domain/errors.ts';

import { Expense } from '../../domain/expense.ts';
import { Monto } from '../../domain/value-objects/monto.ts';
import { CategoriaId } from '../../domain/value-objects/categoria-id.ts';
import { FechaHora } from '../../domain/value-objects/fecha-hora.ts';
import { Nota } from '../../domain/value-objects/nota.ts';
import { Moneda } from '../../domain/value-objects/moneda.ts';
import { ExpenseId } from '../../domain/value-objects/expense-id.ts';
import { Ok, Err, type Result } from '../../domain/result.ts';

// ES: Datos de entrada del caso de uso (crudos, del adaptador primario — CLI/UI).
//     Los tipos son todos primitivos para desacoplar la aplicación de cualquier framework.
// EN: Use case input (raw, from primary adapter — CLI/UI).
//     All types are primitives to decouple the application from any framework.
export interface RegisterExpenseCommand {
  /** ES: Monto como cadena cruda (p.ej. "1500", "007"). EN: Amount as raw string (e.g. "1500", "007"). */
  montoRaw: string;

  /** ES: Id de categoría. Si undefined/vacío → se usa "general" (CA-03). EN: Category id. If undefined/empty → uses "general" (CA-03). */
  categoriaId?: string;

  /** ES: Nota opcional como cadena cruda. Si vacío → Nota vacía (CA-04). EN: Optional note as raw string. If empty → empty Nota (CA-04). */
  notaRaw: string;

  /** ES: Código de moneda (p.ej. "COP"). EN: Currency code (e.g. "COP"). */
  moneda: string;
}

export class RegisterExpense {
  // ES: Puerto de persistencia inyectado por el orquestador/factory.
  // EN: Persistence port injected by the orchestrator/factory.
  private readonly repository: ExpenseRepository;

  // ES: Puerto de reloj inyectado — garantiza que fechaHora la asigne el sistema (I-06).
  // EN: Injected clock port — ensures fechaHora is assigned by the system (I-06).
  private readonly clock: Clock;

  // ES: Puerto de saneamiento de nota inyectado.
  // EN: Injected note sanitization port.
  private readonly sanitizer: NoteSanitizer;

  constructor(
    repository: ExpenseRepository,
    clock: Clock,
    sanitizer: NoteSanitizer,
  ) {
    this.repository = repository;
    this.clock      = clock;
    this.sanitizer  = sanitizer;
  }

  /**
   * ES: Ejecuta el caso de uso:
   *     1. Parsea y valida el monto crudo → Err si inválido.
   *     2. Construye CategoriaId (por defecto "general" si no se provee).
   *     3. Obtiene fechaHora del sistema vía Clock.
   *     4. Crea la Nota saneada vía Nota.create (trunca si > 140).
   *     5. Construye la Moneda.
   *     6. Llama a Expense.register con los VOs construidos.
   *     7. Persiste vía repository.save → Err si falla la persistencia.
   *     8. Devuelve Ok<ExpenseId>.
   * EN: Executes the use case:
   *     1. Parses and validates raw amount → Err if invalid.
   *     2. Builds CategoriaId (defaults to "general" if not provided).
   *     3. Gets fechaHora from the system via Clock.
   *     4. Creates sanitized Nota via Nota.create (truncates if > 140).
   *     5. Builds Moneda.
   *     6. Calls Expense.register with the built VOs.
   *     7. Persists via repository.save → Err if persistence fails.
   *     8. Returns Ok<ExpenseId>.
   */
  async execute(cmd: RegisterExpenseCommand): Promise<Result<ExpenseId, RegisterExpenseError>> {
    // ── Paso 1: validar y construir Monto ─────────────────────────────────────
    // ES: Monto.parse lanza MontoError para cualquier entrada inválida.
    //     Capturamos la excepción y la convertimos en Err — sin propagar al llamador.
    // EN: Monto.parse throws MontoError for any invalid input.
    //     We catch the exception and convert to Err — no propagation to the caller.
    let monto: Monto;
    try {
      monto = Monto.parse(cmd.montoRaw);
    } catch (e: unknown) {
      const raw = cmd.montoRaw;
      return Err<ExpenseId, RegisterExpenseError>({ kind: 'montoInvalido', raw });
    }

    // ── Paso 2: construir CategoriaId ─────────────────────────────────────────
    // ES: Si categoriaId es undefined/null/vacío → CategoriaId.general (CA-03).
    //     Si se provee → CategoriaId.of, que lanza si está vacía (I-03).
    // EN: If categoriaId is undefined/null/empty → CategoriaId.general (CA-03).
    //     If provided → CategoriaId.of, which throws if empty (I-03).
    const categoriaId: CategoriaId =
      (cmd.categoriaId === undefined || cmd.categoriaId.trim() === '')
        ? CategoriaId.general
        : CategoriaId.of(cmd.categoriaId);

    // ── Paso 3: obtener fechaHora del sistema ─────────────────────────────────
    // ES: El sistema (no el usuario) asigna el instante de registro (I-06).
    // EN: The system (not the user) assigns the registration instant (I-06).
    const fechaHora = FechaHora.from(this.clock.now());

    // ── Paso 4: crear Nota saneada ────────────────────────────────────────────
    // ES: Nota.create aplica sanitizer y trunca a ≤140. Nunca lanza para entrada válida.
    // EN: Nota.create applies sanitizer and truncates to ≤140. Never throws for valid input.
    const nota = Nota.create(cmd.notaRaw, this.sanitizer);

    // ── Paso 5: construir Moneda ──────────────────────────────────────────────
    const moneda = Moneda.of(cmd.moneda);

    // ── Paso 6: construir la entidad ──────────────────────────────────────────
    const expense = Expense.register({ monto, categoriaId, fechaHora, nota, moneda });

    // ── Paso 7: persistir ─────────────────────────────────────────────────────
    // ES: Cualquier error de persistencia se convierte en Err<persistenciaFallida>.
    // EN: Any persistence error is converted to Err<persistenciaFallida>.
    try {
      await this.repository.save(expense);
    } catch (e: unknown) {
      const cause = e instanceof Error ? e.message : String(e);
      return Err<ExpenseId, RegisterExpenseError>({ kind: 'persistenciaFallida', cause });
    }

    // ── Paso 8: retornar el id ────────────────────────────────────────────────
    return Ok<ExpenseId, RegisterExpenseError>(expense.id);
  }
}
