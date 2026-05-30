// ES: Tests unitarios del CLI — adaptador primario de AntsExpense.
//     Usa fakes para aislar el comportamiento del parser y los comandos.
//     NO toca SQLite ni env real; todo es in-memory y determinista.
// EN: Unit tests for the CLI — primary adapter of AntsExpense.
//     Uses fakes to isolate parser and command behavior.
//     Does NOT touch SQLite or real env; everything is in-memory and deterministic.

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { InMemoryExpenseRepository } from '../../../src/expense_capture/application/fakes/in-memory-expense-repository.ts';
import { FakeClock } from '../../../src/expense_capture/application/fakes/fake-clock.ts';
import { FixedKeyProvider } from '../../../src/expense_capture/infrastructure/fakes/fixed-key-provider.ts';
import { RegisterExpense } from '../../../src/expense_capture/application/use-cases/register-expense.ts';
import { DefaultNoteSanitizer } from '../../../src/expense_capture/domain/default-note-sanitizer.ts';
import { runCli } from '../../../src/expense_capture/cli/cli-runner.ts';

// ES: Helper: captura stdout/stderr de la CLI en un string.
// EN: Helper: captures CLI stdout/stderr into a string.
function captureOutput(): { lines: string[]; print: (msg: string) => void } {
  const lines: string[] = [];
  const print = (msg: string) => lines.push(msg);
  return { lines, print };
}

// ES: Crea dependencias frescas para cada test (sin estado compartido).
// EN: Creates fresh dependencies for each test (no shared state).
function makeDeps(clockDate?: Date) {
  const repo      = new InMemoryExpenseRepository();
  const clock     = new FakeClock(clockDate ?? new Date('2025-06-01T12:00:00Z'));
  const keyProvider = new FixedKeyProvider();
  const sanitizer = new DefaultNoteSanitizer();
  const useCase   = new RegisterExpense(repo, clock, sanitizer);
  return { repo, clock, useCase };
}

describe('CLI — comando add', () => {
  it('U-CLI-01: add con monto válido imprime el id creado y persiste el gasto', async () => {
    const { repo, useCase } = makeDeps();
    const { lines, print } = captureOutput();

    await runCli(['add', '1500'], useCase, repo, print);

    // ES: La salida debe contener el id del gasto creado (UUID).
    // EN: Output must contain the created expense id (UUID).
    assert.ok(lines.length > 0, 'debe imprimir algo');
    const output = lines.join('\n');
    assert.match(output, /[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i,
      'la salida debe contener un UUID');
    // ES: El gasto fue persistido.
    // EN: The expense was persisted.
    const all = await repo.findAll();
    assert.equal(all.length, 1);
    assert.equal(all[0].monto.value, 1500);
  });

  it('U-CLI-02: add con --categoria establece la categoría correcta', async () => {
    const { repo, useCase } = makeDeps();
    const { lines, print } = captureOutput();

    await runCli(['add', '2000', '--categoria', 'transporte'], useCase, repo, print);

    const all = await repo.findAll();
    assert.equal(all.length, 1);
    assert.equal(all[0].categoriaId.value, 'transporte');
  });

  it('U-CLI-03: add con --nota establece la nota correcta', async () => {
    const { repo, useCase } = makeDeps();
    const { print } = captureOutput();

    await runCli(['add', '500', '--nota', 'taxi al trabajo'], useCase, repo, print);

    const all = await repo.findAll();
    assert.equal(all[0].nota.value, 'taxi al trabajo');
  });

  it('U-CLI-04: add con monto 0 imprime error y NO persiste', async () => {
    const { repo, useCase } = makeDeps();
    const { lines, print } = captureOutput();

    await runCli(['add', '0'], useCase, repo, print);

    const output = lines.join('\n').toLowerCase();
    // ES: El mensaje de error debe mencionar el monto.
    // EN: Error message must mention amount.
    assert.match(output, /monto|amount|error/i, 'debe imprimir error de monto');
    // ES: NO debe persistir nada.
    // EN: Must NOT persist anything.
    const all = await repo.findAll();
    assert.equal(all.length, 0);
  });

  it('U-CLI-05: add con monto negativo imprime error y NO persiste', async () => {
    const { repo, useCase } = makeDeps();
    const { lines, print } = captureOutput();

    await runCli(['add', '-100'], useCase, repo, print);

    const output = lines.join('\n');
    assert.match(output, /error|monto|amount/i);
    const all = await repo.findAll();
    assert.equal(all.length, 0);
  });

  it('U-CLI-06: add con monto no numérico imprime error y NO persiste', async () => {
    const { repo, useCase } = makeDeps();
    const { lines, print } = captureOutput();

    await runCli(['add', 'abc'], useCase, repo, print);

    const output = lines.join('\n');
    assert.match(output, /error|monto|amount/i);
    const all = await repo.findAll();
    assert.equal(all.length, 0);
  });

  it('U-CLI-07: add sin monto imprime uso correcto', async () => {
    const { repo, useCase } = makeDeps();
    const { lines, print } = captureOutput();

    await runCli(['add'], useCase, repo, print);

    const output = lines.join('\n').toLowerCase();
    assert.match(output, /uso|usage|monto|error/i);
  });
});

describe('CLI — comando list', () => {
  it('U-CLI-08: list con cero gastos imprime mensaje vacío', async () => {
    const { repo, useCase } = makeDeps();
    const { lines, print } = captureOutput();

    await runCli(['list'], useCase, repo, print);

    const output = lines.join('\n').toLowerCase();
    assert.match(output, /no hay|empty|vacío|0 gasto/i, 'debe indicar que no hay gastos');
  });

  it('U-CLI-09: list imprime los gastos en orden descendente por fecha', async () => {
    const { repo, useCase } = makeDeps(new Date('2025-06-01T10:00:00Z'));

    // ES: Agregar tres gastos con fechas distintas (usando la misma instancia de clock).
    // EN: Add three expenses with different dates (using the same clock instance).
    const clock = new FakeClock(new Date('2025-06-01T10:00:00Z'));
    const sanitizer = new DefaultNoteSanitizer();
    const uc = new RegisterExpense(repo, clock, sanitizer);

    await uc.execute({ montoRaw: '100', notaRaw: 'primero', moneda: 'COP' });
    clock.advance(1000);
    await uc.execute({ montoRaw: '200', notaRaw: 'segundo', moneda: 'COP' });
    clock.advance(1000);
    await uc.execute({ montoRaw: '300', notaRaw: 'tercero', moneda: 'COP' });

    const { lines, print } = captureOutput();
    await runCli(['list'], useCase, repo, print);

    const output = lines.join('\n');
    // ES: El gasto más reciente (tercero, 300) debe aparecer primero.
    // EN: The most recent expense (tercero, 300) must appear first.
    const idx300 = output.indexOf('300');
    const idx100 = output.indexOf('100');
    assert.ok(idx300 < idx100, `300 (${idx300}) debe aparecer antes que 100 (${idx100})`);
  });

  it('U-CLI-10: list muestra fecha, monto, categoría y nota de cada gasto', async () => {
    const { repo, useCase } = makeDeps(new Date('2025-06-01T15:30:00Z'));
    const clock = new FakeClock(new Date('2025-06-01T15:30:00Z'));
    const sanitizer = new DefaultNoteSanitizer();
    const uc = new RegisterExpense(repo, clock, sanitizer);

    await uc.execute({ montoRaw: '4500', categoriaId: 'comida', notaRaw: 'almuerzo', moneda: 'COP' });

    const { lines, print } = captureOutput();
    await runCli(['list'], useCase, repo, print);

    const output = lines.join('\n');
    // ES: Cada campo debe aparecer en la salida.
    //     El monto puede estar formateado con separadores de miles (4.500 o 4,500 o 4500).
    // EN: Each field must appear in the output.
    //     Amount may be formatted with thousand separators (4.500 or 4,500 or 4500).
    assert.match(output, /4[.,\s]?500|4500/, 'debe mostrar el monto (con o sin separador de miles)');
    assert.match(output, /comida/, 'debe mostrar la categoría');
    assert.match(output, /almuerzo/, 'debe mostrar la nota');
    // ES: La fecha debe aparecer en algún formato legible.
    // EN: Date must appear in some readable format.
    assert.match(output, /2025/, 'debe mostrar el año');
  });
});

describe('CLI — comando desconocido', () => {
  it('U-CLI-11: comando desconocido imprime ayuda/uso', async () => {
    const { repo, useCase } = makeDeps();
    const { lines, print } = captureOutput();

    await runCli(['foobar'], useCase, repo, print);

    const output = lines.join('\n').toLowerCase();
    assert.match(output, /uso|usage|ayuda|help|comando|command/i);
  });

  it('U-CLI-12: sin argumentos imprime ayuda/uso', async () => {
    const { repo, useCase } = makeDeps();
    const { lines, print } = captureOutput();

    await runCli([], useCase, repo, print);

    const output = lines.join('\n').toLowerCase();
    assert.match(output, /uso|usage|ayuda|help|add|list/i);
  });
});
