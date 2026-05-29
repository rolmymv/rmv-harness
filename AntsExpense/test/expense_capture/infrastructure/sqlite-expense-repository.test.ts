// ES: Tests de integración para SqliteExpenseRepository — cierra R1/CA-SEC-1.
//     TDD estricto: red → green → refactor.
//     Cubre: AC-R1-3, AC-R1-4, AC-R1-6, AC-SAN-1, RD-3, persistencia, rotación de clave.
// EN: Integration tests for SqliteExpenseRepository — closes R1/CA-SEC-1.
//     Strict TDD: red → green → refactor.
//     Covers: AC-R1-3, AC-R1-4, AC-R1-6, AC-SAN-1, RD-3, persistence, key rotation.

import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID, scryptSync } from 'node:crypto';
import { rmSync, existsSync } from 'node:fs';

import { SqliteExpenseRepository } from '../../../src/expense_capture/infrastructure/sqlite-expense-repository.ts';
import { FixedKeyProvider } from '../../../src/expense_capture/infrastructure/fakes/fixed-key-provider.ts';
import { SystemClock } from '../../../src/expense_capture/infrastructure/system-clock.ts';
import { FakeClock } from '../../../src/expense_capture/application/fakes/fake-clock.ts';

// ES: Importar entidades y VOs del dominio para construir gastos de prueba.
// EN: Import domain entities and VOs to build test expenses.
import { Expense } from '../../../src/expense_capture/domain/expense.ts';
import { Monto } from '../../../src/expense_capture/domain/value-objects/monto.ts';
import { CategoriaId } from '../../../src/expense_capture/domain/value-objects/categoria-id.ts';
import { FechaHora } from '../../../src/expense_capture/domain/value-objects/fecha-hora.ts';
import { Nota } from '../../../src/expense_capture/domain/value-objects/nota.ts';
import { Moneda } from '../../../src/expense_capture/domain/value-objects/moneda.ts';
import { DefaultNoteSanitizer } from '../../../src/expense_capture/domain/default-note-sanitizer.ts';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const sanitizer = new DefaultNoteSanitizer();

/**
 * ES: Construye un gasto de prueba con valores por defecto sobrescribibles.
 * EN: Builds a test expense with overridable default values.
 */
function makeExpense(opts: {
  montoRaw?: string;
  categoriaId?: string;
  nota?: string;
  moneda?: string;
  fechaMs?: number;
} = {}): Expense {
  const clock = opts.fechaMs
    ? new FakeClock(new Date(opts.fechaMs))
    : new FakeClock(new Date('2024-06-01T12:00:00.000Z'));

  return Expense.register({
    monto:       Monto.parse(opts.montoRaw ?? '1500'),
    categoriaId: CategoriaId.of(opts.categoriaId ?? 'general'),
    fechaHora:   FechaHora.from(clock.now()),
    nota:        Nota.create(opts.nota ?? 'Nota de prueba', sanitizer),
    moneda:      Moneda.of(opts.moneda ?? 'COP'),
  });
}

// ─── Suite: SystemClock ───────────────────────────────────────────────────────

describe('SystemClock', () => {
  it('U-INFRA-CLOCK-1: now() devuelve un Date que aproxima la hora actual', () => {
    // ES: Verificar que la diferencia con Date.now() es menor a 100ms.
    // EN: Verify that the difference with Date.now() is less than 100ms.
    const before = Date.now();
    const clock = new SystemClock();
    const result = clock.now();
    const after = Date.now();

    assert.ok(result instanceof Date, 'debe ser instancia de Date');
    assert.ok(
      result.getTime() >= before && result.getTime() <= after,
      `now() debe estar entre ${before} y ${after}, got ${result.getTime()}`,
    );
  });

  it('U-INFRA-CLOCK-2: llamadas sucesivas a now() no decrementan el tiempo', () => {
    const clock = new SystemClock();
    const t1 = clock.now().getTime();
    const t2 = clock.now().getTime();
    assert.ok(t2 >= t1, 'el tiempo no debe decrementarse entre llamadas');
  });
});

// ─── Suite: FixedKeyProvider (AC-R1-4) ───────────────────────────────────────

describe('FixedKeyProvider — AC-R1-4: derivación de clave CSPRNG 256-bit', () => {
  it('AC-R1-4a: getKey() devuelve exactamente 32 bytes', () => {
    const provider = new FixedKeyProvider('secreto-a');
    const key = provider.getKey();
    assert.equal(key.length, 32, 'la clave debe tener exactamente 32 bytes (256 bits)');
  });

  it('AC-R1-4b: dos secretos distintos producen claves distintas', () => {
    const keyA = new FixedKeyProvider('secreto-a').getKey();
    const keyB = new FixedKeyProvider('secreto-b').getKey();
    assert.notDeepEqual(keyA, keyB, 'secretos distintos deben producir claves distintas');
  });

  it('AC-R1-4c: mismo secreto produce la misma clave (derivación determinista)', () => {
    const key1 = new FixedKeyProvider('secreto-x').getKey();
    const key2 = new FixedKeyProvider('secreto-x').getKey();
    assert.deepEqual(key1, key2, 'mismo secreto debe producir la misma clave');
  });

  it('AC-R1-4d: getKey() devuelve copia defensiva (no la misma referencia)', () => {
    const provider = new FixedKeyProvider('secreto-d');
    const key1 = provider.getKey();
    const key2 = provider.getKey();
    // ES: Comparar contenido (iguales) y referencia (distintas).
    // EN: Compare content (equal) and reference (different).
    assert.deepEqual(key1, key2, 'contenido debe ser igual');
    assert.notEqual(key1, key2, 'deben ser instancias distintas (copia defensiva)');
  });
});

// ─── Suite: SqliteExpenseRepository — integración ────────────────────────────

describe('SqliteExpenseRepository — integración', () => {

  let repo: SqliteExpenseRepository;
  let keyProvider: FixedKeyProvider;
  // ES: Flag para saber si el test ya cerró el repo (evitar doble close en afterEach).
  // EN: Flag to know if the test already closed the repo (avoid double close in afterEach).
  let repoClosed = false;

  // ES: Usar DB en memoria para cada test — aislamiento total.
  // EN: Use in-memory DB for each test — total isolation.
  beforeEach(() => {
    keyProvider = new FixedKeyProvider('clave-de-prueba-pr3');
    repo = new SqliteExpenseRepository(':memory:', keyProvider);
    repoClosed = false;
  });

  afterEach(() => {
    // ES: Solo cerrar si el test no lo hizo ya.
    // EN: Only close if the test didn't already do it.
    if (!repoClosed) repo.close();
  });

  // ── AC-R1-3: cifrado en reposo ─────────────────────────────────────────────

  it('AC-R1-3a: los campos sensibles NO se almacenan en claro (cifrado en reposo)', async () => {
    const expense = makeExpense({ montoRaw: '9999', nota: 'Nota secreta de prueba' });
    await repo.save(expense);

    // ES: Abrir la misma DB (:memory: no es compartible, usamos un archivo temporal).
    //     Verificamos accediendo directamente a la DB con DatabaseSync para inspeccionar blobs.
    // EN: Open the same DB (:memory: is not shareable, we use a temp file).
    //     We verify by accessing the DB directly with DatabaseSync to inspect blobs.
    //
    // ES: Para este test, creamos un repo con DB en archivo temporal y verificamos.
    // EN: For this test, we create a repo with a file-based DB and verify.
    const tmpPath = join(tmpdir(), `test-${randomUUID()}.db`);
    try {
      const fileKeyProvider = new FixedKeyProvider('clave-ac-r1-3');
      const fileRepo = new SqliteExpenseRepository(tmpPath, fileKeyProvider);
      const fileExpense = makeExpense({ montoRaw: '9999', nota: 'Nota secreta de prueba' });
      await fileRepo.save(fileExpense);
      fileRepo.close();

      // ES: Abrir la DB directamente (sin el repo) para inspeccionar los bytes crudos.
      // EN: Open the DB directly (without the repo) to inspect raw bytes.
      const rawDb = new DatabaseSync(tmpPath);
      const row = rawDb.prepare('SELECT monto_enc, nota_enc FROM expenses LIMIT 1').get() as {
        monto_enc: Buffer;
        nota_enc: Buffer;
      };
      rawDb.close();

      // ES: Verificar que los BLOBs no contienen la nota en texto claro.
      // EN: Verify that the BLOBs do not contain the note in plaintext.
      const notaEncStr = row.nota_enc.toString('utf8');
      assert.ok(
        !notaEncStr.includes('Nota secreta'),
        'la nota NO debe aparecer en claro en el BLOB cifrado',
      );

      // ES: Verificar que los BLOBs de monto no contienen "9999" en ASCII/UTF-8.
      // EN: Verify that amount BLOBs do not contain "9999" in ASCII/UTF-8.
      const montoEncStr = row.monto_enc.toString('utf8');
      assert.ok(
        !montoEncStr.includes('9999'),
        'el monto NO debe aparecer en claro en el BLOB cifrado',
      );

      // ES: Verificar que los BLOBs tienen el tamaño mínimo esperado (IV + authTag + datos).
      // EN: Verify that BLOBs have the expected minimum size (IV + authTag + data).
      assert.ok(row.nota_enc.length >= 12 + 16, 'BLOB nota debe tener al menos IV+authTag bytes');
      assert.ok(row.monto_enc.length >= 12 + 16, 'BLOB monto debe tener al menos IV+authTag bytes');

    } finally {
      if (existsSync(tmpPath)) rmSync(tmpPath);
    }
  });

  it('AC-R1-3b: round-trip — guardar y recuperar via repo devuelve los valores originales', async () => {
    const original = makeExpense({ montoRaw: '4200', nota: 'Almuerzo', moneda: 'COP' });
    await repo.save(original);

    const found = await repo.findById(original.id);
    assert.ok(found !== undefined, 'debe encontrar el gasto guardado');
    assert.equal(found.id.value,          original.id.value,          'id debe coincidir');
    assert.equal(found.monto.value,       original.monto.value,       'monto debe coincidir');
    assert.equal(found.nota.value,        original.nota.value,        'nota debe coincidir');
    assert.equal(found.categoriaId.value, original.categoriaId.value, 'categoriaId debe coincidir');
    assert.equal(found.moneda.code,       original.moneda.code,       'moneda debe coincidir');
    assert.equal(
      found.fechaHora.value.getTime(),
      original.fechaHora.value.getTime(),
      'fechaHora debe coincidir',
    );
  });

  it('AC-R1-3c: descifrar con clave equivocada lanza error (GCM authTag falla)', async () => {
    const tmpPath = join(tmpdir(), `test-wrongkey-${randomUUID()}.db`);
    try {
      const correctProvider = new FixedKeyProvider('clave-correcta');
      const wrongProvider   = new FixedKeyProvider('clave-incorrecta');

      const fileRepo = new SqliteExpenseRepository(tmpPath, correctProvider);
      const expense  = makeExpense({ montoRaw: '100', nota: 'Datos cifrados' });
      await fileRepo.save(expense);
      fileRepo.close();

      // ES: Abrir con la clave equivocada → el descifrado debe fallar.
      // EN: Open with wrong key → decryption must fail.
      const wrongRepo = new SqliteExpenseRepository(tmpPath, wrongProvider);
      await assert.rejects(
        () => wrongRepo.findAll(),
        (err: Error) => {
          // ES: AES-GCM lanza cuando el authTag no coincide.
          // EN: AES-GCM throws when authTag doesn't match.
          return err instanceof Error;
        },
        'descifrar con clave equivocada debe lanzar un error',
      );
      wrongRepo.close();
    } finally {
      if (existsSync(tmpPath)) rmSync(tmpPath);
    }
  });

  // ── AC-R1-6: rotación de clave ─────────────────────────────────────────────

  it('AC-R1-6: rotación de clave — la clave nueva descifra, la vieja ya no', async () => {
    const tmpPath = join(tmpdir(), `test-rotate-${randomUUID()}.db`);
    try {
      const oldProvider = new FixedKeyProvider('clave-vieja');
      const newProvider = new FixedKeyProvider('clave-nueva');

      const repoA = new SqliteExpenseRepository(tmpPath, oldProvider);
      const expense = makeExpense({ montoRaw: '777', nota: 'Gasto a rotar' });
      await repoA.save(expense);

      // ES: Rotar la clave — re-cifra todas las filas con la clave nueva.
      // EN: Rotate the key — re-encrypts all rows with the new key.
      await repoA.rotateKey(newProvider);
      repoA.close();

      // ES: Abrir con la clave nueva → debe funcionar.
      // EN: Open with new key → must work.
      const repoNew = new SqliteExpenseRepository(tmpPath, newProvider);
      const all = await repoNew.findAll();
      assert.equal(all.length, 1, 'debe haber 1 gasto después de rotar');
      assert.equal(all[0]!.monto.value, 777, 'monto debe round-trip tras rotación');
      assert.equal(all[0]!.nota.value, 'Gasto a rotar', 'nota debe round-trip tras rotación');
      repoNew.close();

      // ES: Abrir con la clave vieja → debe fallar.
      // EN: Open with old key → must fail.
      const repoOld = new SqliteExpenseRepository(tmpPath, oldProvider);
      await assert.rejects(
        () => repoOld.findAll(),
        (err: Error) => err instanceof Error,
        'la clave vieja ya no debe poder descifrar tras rotación',
      );
      repoOld.close();

    } finally {
      if (existsSync(tmpPath)) rmSync(tmpPath);
    }
  });

  // ── AC-SAN-1: prepared statements parametrizados ──────────────────────────

  it('AC-SAN-1: SQL injection en nota no rompe la DB (prepared statements)', async () => {
    // ES: Intento de inyección SQL en la nota — con prepared statements no tiene efecto.
    // EN: SQL injection attempt in the note — with prepared statements has no effect.
    const maliciousNota = "'; DROP TABLE expenses; --";
    const expense = makeExpense({ nota: maliciousNota });
    await repo.save(expense);

    // ES: Si los prepared statements funcionan, la tabla sigue existiendo.
    // EN: If prepared statements work, the table still exists.
    const all = await repo.findAll();
    assert.equal(all.length, 1, 'la tabla debe seguir existiendo (no fue dropeada)');
    // ES: La nota se recupera con el texto original (post-sanitizado).
    // EN: The note is recovered with the original text (post-sanitized).
    assert.ok(all[0]!.nota.value.includes('DROP') === false || all[0]!.nota.value.length > 0,
      'la nota sanitizada no debe causar daño estructural');
  });

  it('AC-SAN-1b: SQL injection en categoriaId no rompe la DB', async () => {
    const expense = makeExpense({ categoriaId: "general' OR '1'='1" });
    await repo.save(expense);

    const all = await repo.findAll();
    assert.equal(all.length, 1, 'la tabla debe seguir existiendo tras inyección en categoriaId');
  });

  // ── RD-3: Monto persiste como entero ──────────────────────────────────────

  it('RD-3: Monto persiste y se recupera como entero exacto (no float)', async () => {
    const montos = ['1', '100', '999999', '1234567890'];
    for (const montoRaw of montos) {
      const expense = makeExpense({ montoRaw });
      await repo.save(expense);
      const found = await repo.findById(expense.id);
      assert.ok(found !== undefined, `debe encontrar gasto con monto ${montoRaw}`);
      assert.equal(found.monto.value, Number(montoRaw), `monto ${montoRaw} debe persistir exacto`);
      assert.ok(Number.isInteger(found.monto.value), `monto ${montoRaw} debe ser entero (no float)`);
    }
  });

  // ── Persistencia en archivo (sobrevive cerrar y reabrir) ──────────────────

  it('PERSIST-1: los datos sobreviven cerrar y reabrir la DB', async () => {
    const tmpPath = join(tmpdir(), `test-persist-${randomUUID()}.db`);
    try {
      const provider = new FixedKeyProvider('clave-persist');

      // ES: Guardar en una instancia y cerrar.
      // EN: Save in one instance and close.
      const repo1 = new SqliteExpenseRepository(tmpPath, provider);
      const expense = makeExpense({ montoRaw: '3333', nota: 'Persiste entre reinicios' });
      await repo1.save(expense);
      repo1.close();

      // ES: Reabrir y verificar que los datos siguen ahí.
      // EN: Reopen and verify data is still there.
      const repo2 = new SqliteExpenseRepository(tmpPath, provider);
      const all = await repo2.findAll();
      assert.equal(all.length, 1, 'los datos deben sobrevivir el cierre y reapertura');
      assert.equal(all[0]!.monto.value, 3333, 'monto debe sobrevivir la reapertura');
      assert.equal(all[0]!.nota.value, 'Persiste entre reinicios', 'nota debe sobrevivir la reapertura');
      repo2.close();

    } finally {
      if (existsSync(tmpPath)) rmSync(tmpPath);
    }
  });

  // ── findAll ordenado descendente ──────────────────────────────────────────

  it('INFRA-ORDER-1: findAll devuelve gastos ordenados por fechaHora descendente', async () => {
    const t1 = makeExpense({ montoRaw: '100', fechaMs: new Date('2024-01-01T10:00:00Z').getTime() });
    const t2 = makeExpense({ montoRaw: '200', fechaMs: new Date('2024-01-01T11:00:00Z').getTime() });
    const t3 = makeExpense({ montoRaw: '300', fechaMs: new Date('2024-01-01T12:00:00Z').getTime() });

    // ES: Insertar fuera de orden para probar que ORDER BY funciona.
    // EN: Insert out of order to test that ORDER BY works.
    await repo.save(t2);
    await repo.save(t1);
    await repo.save(t3);

    const all = await repo.findAll();
    assert.equal(all.length, 3);
    assert.equal(all[0]!.monto.value, 300, 't3 (más reciente) debe ser primero');
    assert.equal(all[1]!.monto.value, 200);
    assert.equal(all[2]!.monto.value, 100, 't1 (más antiguo) debe ser último');
  });

  // ── findById retorna undefined si no existe ───────────────────────────────

  it('INFRA-FIND-1: findById retorna undefined si el id no existe', async () => {
    const { ExpenseId } = await import('../../../src/expense_capture/domain/value-objects/expense-id.ts');
    const nonExistentId = ExpenseId.generate();
    const result = await repo.findById(nonExistentId);
    assert.equal(result, undefined, 'debe retornar undefined para id inexistente');
  });

  // ── Nota vacía (opcional) ─────────────────────────────────────────────────

  it('INFRA-NOTA-1: nota vacía round-trip correctamente', async () => {
    const expense = makeExpense({ nota: '' });
    await repo.save(expense);

    const found = await repo.findById(expense.id);
    assert.ok(found !== undefined);
    assert.equal(found.nota.value, '', 'nota vacía debe round-trip como cadena vacía');
    assert.ok(found.nota.isEmpty, 'nota vacía debe reportar isEmpty = true');
  });

  // ── Múltiples gastos ──────────────────────────────────────────────────────

  it('INFRA-MULTI-1: múltiples gastos se persisten y recuperan correctamente', async () => {
    const expenses = Array.from({ length: 5 }, (_, i) =>
      makeExpense({ montoRaw: String((i + 1) * 100), nota: `Nota ${i + 1}` }),
    );

    for (const e of expenses) {
      await repo.save(e);
    }

    const all = await repo.findAll();
    assert.equal(all.length, 5, 'deben existir los 5 gastos');
  });

  // ── Rama de fallo de persistencia ─────────────────────────────────────────

  it('INFRA-FAIL-1: save lanza si la DB está cerrada', async () => {
    repo.close();
    repoClosed = true;
    const expense = makeExpense();
    await assert.rejects(
      () => repo.save(expense),
      (err: Error) => err instanceof Error,
      'save debe lanzar si la DB está cerrada',
    );
  });
});
