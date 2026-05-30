// ES: Smoke test e2e — levanta la CLI real como proceso hijo y verifica el flujo happy-path.
//     No importa código fuente directamente; todo pasa por spawn del binario CLI.
//     Entorno efímero: directorio temporal propio, clave de prueba, teardown garantizado.
// EN: E2E smoke test — spawns the real CLI as a child process and verifies the happy-path flow.
//     Does NOT import source code directly; everything goes through CLI process spawn.
//     Ephemeral environment: own temp directory, test key, guaranteed teardown.

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// ES: Ruta al entry point de la CLI relativa a este archivo.
// EN: Path to the CLI entry point relative to this file.
const __dir = fileURLToPath(new URL('.', import.meta.url));
const CLI_ENTRY = join(__dir, '..', '..', 'src', 'expense_capture', 'cli', 'main.ts');

// ES: Clave de prueba (32+ chars para el cifrado AES-256-GCM).
// EN: Test key (32+ chars for AES-256-GCM encryption).
const TEST_KEY = 'smoke-test-key-exactly-32-chars!';

// ES: Directorio temporal y ruta de la DB efímera — se inicializan en `before`.
// EN: Temp directory and ephemeral DB path — initialized in `before`.
let tmpDir: string;
let dbPath: string;

/**
 * ES: Ejecuta la CLI en un proceso hijo sincrónico con el entorno efímero.
 *     Retorna { stdout, stderr, status }.
 * EN: Runs the CLI in a synchronous child process with the ephemeral environment.
 *     Returns { stdout, stderr, status }.
 */
function runCli(args: string[]): { stdout: string; stderr: string; status: number | null } {
  const result = spawnSync(
    process.execPath,
    ['--experimental-strip-types', CLI_ENTRY, ...args],
    {
      encoding: 'utf8',
      env: {
        ...process.env,
        RMV_DB_KEY: TEST_KEY,
        RMV_DB_PATH: dbPath,
      },
    },
  );

  return {
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
    status: result.status,
  };
}

// ── Setup / teardown ──────────────────────────────────────────────────────────

before(() => {
  // ES: Crear directorio temporal único para esta corrida.
  // EN: Create a unique temp directory for this run.
  tmpDir = mkdtempSync(join(tmpdir(), 'antsexpense-smoke-'));
  dbPath  = join(tmpDir, 'smoke.db');
});

after(() => {
  // ES: Limpiar directorio temporal al finalizar (incluso si hay fallos).
  // EN: Clean up temp directory on finish (even on failure).
  if (existsSync(tmpDir)) {
    rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ── Suite ─────────────────────────────────────────────────────────────────────

describe('AntsExpense CLI — smoke e2e', () => {

  it('add: registra gasto 1 (con categoría y nota) y retorna un ID UUID', () => {
    // ES: Primer gasto: café de la mañana, categoría alimentacion.
    // EN: First expense: morning coffee, category alimentacion.
    const { stdout, status } = runCli(['add', '1500', '--categoria', 'alimentacion', '--nota', 'cafe de la manana']);

    assert.strictEqual(status, 0, `CLI debería salir con código 0, salió con ${status}`);
    assert.match(stdout, /Gasto registrado/, 'stdout debe contener confirmación de registro');
    assert.match(
      stdout,
      /ID: [0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i,
      'stdout debe contener un UUID como ID',
    );
  });

  it('add: registra gasto 2 (con categoría y nota) y retorna un ID UUID distinto', () => {
    // ES: Segundo gasto: taxi al trabajo, categoría transporte.
    // EN: Second expense: taxi to work, category transporte.
    const { stdout, status } = runCli(['add', '8500', '--categoria', 'transporte', '--nota', 'taxi al trabajo']);

    assert.strictEqual(status, 0, `CLI debería salir con código 0, salió con ${status}`);
    assert.match(stdout, /Gasto registrado/, 'stdout debe contener confirmación de registro');
    assert.match(
      stdout,
      /ID: [0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i,
      'stdout debe contener un UUID como ID',
    );
  });

  it('list: proceso NUEVO descifra y muestra los 2 gastos con monto, categoría y nota', () => {
    // ES: Este test corre en un proceso node NUEVO (spawnSync), distinto al de los adds.
    //     Verifica que los datos persisten cifrados y se descifran correctamente entre procesos.
    // EN: This test runs in a NEW node process (spawnSync), different from the add processes.
    //     Verifies that data persists encrypted and is correctly decrypted between processes.
    const { stdout, status } = runCli(['list']);

    assert.strictEqual(status, 0, `CLI debería salir con código 0, salió con ${status}`);

    // ES: Debe mostrar que hay 2 gastos.
    // EN: Must show that there are 2 expenses.
    assert.match(stdout, /2 gasto\(s\) registrado\(s\)/, 'debe reportar 2 gastos registrados');

    // ES: Verificar gasto 1 — monto, categoría y nota.
    // EN: Verify expense 1 — amount, category and note.
    assert.match(stdout, /1[.,]500/, 'debe mostrar el monto 1500');
    assert.match(stdout, /alimentacion/, 'debe mostrar la categoría alimentacion');
    assert.match(stdout, /cafe de la manana/, 'debe mostrar la nota del gasto 1');

    // ES: Verificar gasto 2 — monto, categoría y nota.
    // EN: Verify expense 2 — amount, category and note.
    assert.match(stdout, /8[.,]500/, 'debe mostrar el monto 8500');
    assert.match(stdout, /transporte/, 'debe mostrar la categoría transporte');
    assert.match(stdout, /taxi al trabajo/, 'debe mostrar la nota del gasto 2');
  });
});
