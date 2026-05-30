// ES: Runner del CLI — parsea los argumentos y despacha al caso de uso o al repositorio.
//     Diseñado para ser testeable: acepta printer inyectado en lugar de console.log.
//     Puntos de entrada: add <monto> [--categoria <id>] [--nota <texto>] | list
// EN: CLI runner — parses arguments and dispatches to use case or repository.
//     Designed for testability: accepts injected printer instead of console.log.
//     Entry points: add <monto> [--categoria <id>] [--nota <texto>] | list

import type { RegisterExpense } from '../application/use-cases/register-expense.ts';
import type { ExpenseRepository } from '../application/ports/expense-repository.ts';
import type { Expense } from '../domain/expense.ts';

// ES: Tipo del printer inyectado — reemplaza console.log en producción.
// EN: Type of the injected printer — replaces console.log in production.
type Printer = (msg: string) => void;

// ES: Moneda fija de la aplicación.
// EN: Fixed application currency.
const MONEDA = 'COP';

/**
 * ES: Formatea un gasto como línea legible para la CLI.
 *     Formato: [fecha] | $monto | categoría | nota
 * EN: Formats an expense as a human-readable CLI line.
 *     Format: [date] | $amount | category | note
 */
function formatExpense(expense: Expense): string {
  // ES: Fecha local legible (ej: 2025-06-01 15:30:00).
  // EN: Readable local date (e.g.: 2025-06-01 15:30:00).
  const fecha = expense.fechaHora.value;
  const fechaStr = fecha.toISOString().replace('T', ' ').substring(0, 19);

  const montoStr    = `$${expense.monto.value.toLocaleString('es-CO')} ${expense.moneda.code}`;
  const categoriaStr = expense.categoriaId.value;
  const notaStr     = expense.nota.isEmpty ? '(sin nota)' : expense.nota.value;

  return `[${fechaStr}] | ${montoStr} | ${categoriaStr} | ${notaStr}`;
}

/**
 * ES: Imprime el texto de ayuda/uso de la CLI.
 * EN: Prints the CLI help/usage text.
 */
function printUsage(print: Printer): void {
  print('AntsExpense CLI — captura de gastos hormiga');
  print('');
  print('Uso / Usage:');
  print('  add <monto> [--categoria <id>] [--nota <texto>]');
  print('    Registra un nuevo gasto.');
  print('    Registers a new expense.');
  print('');
  print('  list');
  print('    Lista todos los gastos (más reciente primero).');
  print('    Lists all expenses (most recent first).');
  print('');
  print('Ejemplos / Examples:');
  print('  add 1500');
  print('  add 2000 --categoria transporte --nota "taxi al trabajo"');
  print('  list');
}

/**
 * ES: Parsea los flags opcionales --categoria y --nota de los argumentos.
 *     Retorna los valores encontrados o undefined si no están presentes.
 * EN: Parses optional flags --categoria and --nota from arguments.
 *     Returns found values or undefined if not present.
 */
function parseFlags(args: string[]): { categoriaId?: string; nota: string } {
  let categoriaId: string | undefined;
  let nota = '';

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--categoria' && i + 1 < args.length) {
      categoriaId = args[i + 1];
      i++;
    } else if (args[i] === '--nota' && i + 1 < args.length) {
      nota = args[i + 1];
      i++;
    }
  }

  return { categoriaId, nota };
}

/**
 * ES: Mapea RegisterExpenseError a mensajes de error claros en español/inglés.
 * EN: Maps RegisterExpenseError to clear error messages in Spanish/English.
 */
function formatError(error: { kind: string; raw?: string; reason?: string; cause?: string }): string {
  switch (error.kind) {
    case 'montoInvalido':
      return `Error: monto inválido "${error.raw ?? ''}". El monto debe ser un entero positivo mayor que cero.\n` +
             `Error: invalid amount "${error.raw ?? ''}". Amount must be a positive integer greater than zero.`;
    case 'notaInvalida':
      return `Error: nota inválida — ${error.reason ?? ''}.\nError: invalid note — ${error.reason ?? ''}.`;
    case 'persistenciaFallida':
      return `Error: no se pudo guardar el gasto — ${error.cause ?? ''}.\nError: could not save expense — ${error.cause ?? ''}.`;
    default:
      return `Error desconocido / Unknown error: ${JSON.stringify(error)}`;
  }
}

/**
 * ES: Función principal del runner — testeable porque acepta dependencias inyectadas.
 *     args: array de argumentos (ej: ['add', '1500', '--nota', 'taxi']).
 *     useCase: caso de uso RegisterExpense.
 *     repo: repositorio para consultar la lista.
 *     print: función de salida (console.log en producción, array en tests).
 * EN: Main runner function — testable because it accepts injected dependencies.
 *     args: array of arguments (e.g.: ['add', '1500', '--nota', 'taxi']).
 *     useCase: RegisterExpense use case.
 *     repo: repository for list queries.
 *     print: output function (console.log in production, array in tests).
 */
export async function runCli(
  args: string[],
  useCase: RegisterExpense,
  repo: ExpenseRepository,
  print: Printer,
): Promise<void> {
  const [command, ...rest] = args;

  // ES: Sin comando → mostrar ayuda.
  // EN: No command → show help.
  if (!command) {
    printUsage(print);
    return;
  }

  switch (command) {
    // ── Comando: add ─────────────────────────────────────────────────────────
    case 'add': {
      const montoRaw = rest[0];

      // ES: Sin monto → error de uso.
      // EN: No amount → usage error.
      if (!montoRaw || montoRaw.startsWith('--')) {
        print('Error: se requiere un monto. / Error: amount is required.');
        print('');
        print('Uso / Usage: add <monto> [--categoria <id>] [--nota <texto>]');
        return;
      }

      // ES: El CLI recibe monto como positivo; montos negativos los rechaza el dominio.
      //     Pero '-100' como arg puede confundirse con un flag — lo pasamos directamente
      //     al dominio para que falle con un mensaje de error claro.
      // EN: CLI receives amount as positive; negative amounts are rejected by the domain.
      //     But '-100' as arg could be confused with a flag — we pass it directly
      //     to the domain so it fails with a clear error message.
      const flagArgs = rest.slice(1);
      const { categoriaId, nota } = parseFlags(flagArgs);

      const result = await useCase.execute({
        montoRaw,
        categoriaId,
        notaRaw: nota,
        moneda: MONEDA,
      });

      if (result.ok) {
        // ES: Éxito — imprimir el id creado.
        // EN: Success — print the created id.
        print(`Gasto registrado. / Expense registered.`);
        print(`ID: ${result.value.value}`);
      } else {
        // ES: Error — mapear a mensaje claro.
        // EN: Error — map to clear message.
        print(formatError(result.error as { kind: string; raw?: string; reason?: string; cause?: string }));
      }
      break;
    }

    // ── Comando: list ─────────────────────────────────────────────────────────
    case 'list': {
      const expenses = await repo.findAll();

      if (expenses.length === 0) {
        // ES: Sin gastos registrados.
        // EN: No registered expenses.
        print('No hay gastos registrados. / No expenses registered.');
        return;
      }

      // ES: Cabecera de la lista.
      // EN: List header.
      print(`${expenses.length} gasto(s) registrado(s) — más reciente primero:`);
      print('─'.repeat(60));

      for (const expense of expenses) {
        print(formatExpense(expense));
      }
      break;
    }

    // ── Comando desconocido ───────────────────────────────────────────────────
    default: {
      print(`Comando desconocido / Unknown command: "${command}"`);
      print('');
      printUsage(print);
      break;
    }
  }
}
