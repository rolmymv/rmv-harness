// ES: Raíz de composición (DI manual) para la CLI de AntsExpense.
//     Arma el grafo de dependencias completo: infra → aplicación.
//     La ruta de la DB se configura via RMV_DB_PATH o fallback a datos locales.
// EN: Composition root (manual DI) for the AntsExpense CLI.
//     Assembles the full dependency graph: infra → application.
//     DB path is configured via RMV_DB_PATH or fallback to local data folder.

import { join } from 'node:path';
import { mkdirSync } from 'node:fs';

import { SqliteExpenseRepository } from '../infrastructure/sqlite-expense-repository.ts';
import { SystemClock } from '../infrastructure/system-clock.ts';
import { EnvSecureKeyProvider } from '../infrastructure/env-secure-key-provider.ts';
import { DefaultNoteSanitizer } from '../domain/default-note-sanitizer.ts';
import { RegisterExpense } from '../application/use-cases/register-expense.ts';

// ES: Tipos de retorno — exposición mínima al entry point.
// EN: Return types — minimal exposure to the entry point.
export interface CliDependencies {
  useCase: RegisterExpense;
  repo: SqliteExpenseRepository;
}

/**
 * ES: Construye y retorna las dependencias de la CLI.
 *     Falla rápido si RMV_DB_KEY no está definida (EnvSecureKeyProvider la valida).
 *     La ruta de la DB se lee de RMV_DB_PATH; si no está, usa ./data/expenses.db
 *     relativo al directorio de trabajo del proceso.
 * EN: Builds and returns the CLI dependencies.
 *     Fails fast if RMV_DB_KEY is not defined (EnvSecureKeyProvider validates it).
 *     DB path is read from RMV_DB_PATH; if not set, uses ./data/expenses.db
 *     relative to the process working directory.
 */
export function buildDependencies(): CliDependencies {
  // ES: 1. Proveedor de clave — lanza si RMV_DB_KEY no está en el entorno.
  // EN: 1. Key provider — throws if RMV_DB_KEY is not in the environment.
  const keyProvider = new EnvSecureKeyProvider();

  // ES: 2. Ruta de la base de datos.
  //        RMV_DB_PATH tiene prioridad; si no está, usa ./data/expenses.db.
  // EN: 2. Database path.
  //        RMV_DB_PATH takes priority; if not set, uses ./data/expenses.db.
  const dbPath = process.env['RMV_DB_PATH'] ??
    join(process.cwd(), 'data', 'expenses.db');

  // ES: Crear el directorio de datos si no existe (idempotente).
  // EN: Create the data directory if it doesn't exist (idempotent).
  if (!dbPath.startsWith(':memory:')) {
    mkdirSync(join(dbPath, '..'), { recursive: true });
  }

  // ES: 3. Repositorio SQLite — se conecta (o crea) la DB y ejecuta la migración.
  // EN: 3. SQLite repository — connects (or creates) the DB and runs migration.
  const repo = new SqliteExpenseRepository(dbPath, keyProvider);

  // ES: 4. Reloj del sistema.
  // EN: 4. System clock.
  const clock = new SystemClock();

  // ES: 5. Sanitizer de notas.
  // EN: 5. Note sanitizer.
  const sanitizer = new DefaultNoteSanitizer();

  // ES: 6. Caso de uso con todas las dependencias inyectadas.
  // EN: 6. Use case with all dependencies injected.
  const useCase = new RegisterExpense(repo, clock, sanitizer);

  return { useCase, repo };
}
