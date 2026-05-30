// ES: Entry point de la CLI de AntsExpense.
//     Arma las dependencias via composition root y despacha al runner.
//     Uso: node --experimental-strip-types src/expense_capture/cli/main.ts <comando> [args]
// EN: AntsExpense CLI entry point.
//     Builds dependencies via composition root and dispatches to runner.
//     Usage: node --experimental-strip-types src/expense_capture/cli/main.ts <command> [args]

import { buildDependencies } from './composition-root.ts';
import { runCli } from './cli-runner.ts';

// ES: process.argv[0] = node, process.argv[1] = main.ts, resto = args del usuario.
// EN: process.argv[0] = node, process.argv[1] = main.ts, rest = user args.
const args = process.argv.slice(2);

// ES: Construir dependencias — puede lanzar si RMV_DB_KEY no está definida.
// EN: Build dependencies — may throw if RMV_DB_KEY is not defined.
let deps;
try {
  deps = buildDependencies();
} catch (err: unknown) {
  const msg = err instanceof Error ? err.message : String(err);
  console.error(`Error de configuración / Configuration error: ${msg}`);
  process.exit(1);
}

// ES: Ejecutar el CLI con console.log como printer de producción.
// EN: Run the CLI with console.log as the production printer.
runCli(args, deps.useCase, deps.repo, console.log)
  .then(() => {
    // ES: Cerrar la DB limpiamente al terminar.
    // EN: Close the DB cleanly on finish.
    deps.repo.close();
  })
  .catch((err: unknown) => {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`Error inesperado / Unexpected error: ${msg}`);
    deps.repo.close();
    process.exit(1);
  });
