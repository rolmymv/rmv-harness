// ES: Tests del VO Nota. TDD estricto — primero el test, luego la implementación.
//     Nota depende del puerto NoteSanitizer; en estos tests usamos un sanitizer falso simple.
// EN: Tests for VO Nota. Strict TDD — test first, then implementation.
//     Nota depends on the NoteSanitizer port; these tests use a simple fake sanitizer.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { Nota } from '../../../src/expense_capture/domain/value-objects/nota.ts';
import type { NoteSanitizer } from '../../../src/expense_capture/domain/ports/note-sanitizer.ts';

// ES: Sanitizer de identidad: devuelve la cadena tal cual (sin cambios) para aislar el VO.
// EN: Identity sanitizer: returns the string as-is (no changes) to isolate the VO.
const identitySanitizer: NoteSanitizer = {
  sanitize: (raw: string) => raw,
};

describe('Nota', () => {
  // U-NOT-01: nota vacía (opcional)
  it('U-NOT-01: acepta nota vacía (nota opcional)', () => {
    const nota = Nota.create('', identitySanitizer);
    assert.equal(nota.value, '');
    assert.ok(nota.isEmpty);
  });

  // U-NOT-02: nota de exactamente 140 caracteres se acepta (CA-04b)
  it('U-NOT-02: acepta nota de exactamente 140 caracteres', () => {
    const rawOf140 = 'a'.repeat(140);
    const nota = Nota.create(rawOf140, identitySanitizer);
    assert.equal(nota.value.length, 140);
  });

  // U-NOT-03: nota de 141 caracteres se trunca a 140 (CA-04b — bloqueante de seguridad)
  it('U-NOT-03: nota de 141 caracteres se trunca a 140 (CA-04b)', () => {
    const rawOf141 = 'b'.repeat(141);
    const nota = Nota.create(rawOf141, identitySanitizer);
    assert.equal(nota.value.length, 140);
  });

  // U-NOT-04/05 se prueban con DefaultNoteSanitizer en nota-sanitizer.test.ts
  // Aquí solo verificamos que Nota invoca el sanitizer antes de truncar.
  it('U-NOT-04: invoca el sanitizer antes de truncar', () => {
    let sanitizerCalled = false;
    const spySanitizer: NoteSanitizer = {
      sanitize: (raw: string) => {
        sanitizerCalled = true;
        return raw;
      },
    };
    Nota.create('hola', spySanitizer);
    assert.ok(sanitizerCalled, 'El sanitizer debe ser invocado');
  });

  // ES: El resultado del sanitizer es el texto final (antes del truncado).
  // EN: The sanitizer result is the final text (before truncation).
  it('U-NOT-05: usa la cadena devuelta por el sanitizer', () => {
    const replacingSanitizer: NoteSanitizer = {
      sanitize: (_raw: string) => 'SANEADO',
    };
    const nota = Nota.create('original', replacingSanitizer);
    assert.equal(nota.value, 'SANEADO');
  });

  // ES: isEmpty es false para notas con contenido.
  // EN: isEmpty is false for non-empty notes.
  it('isEmpty es false cuando la nota tiene contenido', () => {
    const nota = Nota.create('algo', identitySanitizer);
    assert.ok(!nota.isEmpty);
  });

  // ES: Igualdad estructural.
  // EN: Structural equality.
  it('equals: dos Nota con el mismo valor son equivalentes', () => {
    const a = Nota.create('hola', identitySanitizer);
    const b = Nota.create('hola', identitySanitizer);
    assert.ok(a.equals(b));
  });

  it('equals: dos Nota con distinto valor no son equivalentes', () => {
    const a = Nota.create('hola', identitySanitizer);
    const b = Nota.create('mundo', identitySanitizer);
    assert.ok(!a.equals(b));
  });

  // ES: toString devuelve el valor.
  // EN: toString returns the value.
  it('toString devuelve el valor de la nota', () => {
    const nota = Nota.create('prueba', identitySanitizer);
    assert.equal(nota.toString(), 'prueba');
  });
});
