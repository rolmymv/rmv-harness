// ES: Tests del DefaultNoteSanitizer. Valida CA-SEC-3 a nivel dominio (AC-SAN-2).
//     HTML strip + neutralización de inyección CSV.
// EN: Tests for DefaultNoteSanitizer. Validates CA-SEC-3 at domain level (AC-SAN-2).
//     HTML strip + CSV injection neutralization.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { DefaultNoteSanitizer } from '../../../src/expense_capture/domain/default-note-sanitizer.ts';

describe('DefaultNoteSanitizer', () => {
  const sanitizer = new DefaultNoteSanitizer();

  // U-NOT-SAN-01: texto sin HTML pasa sin cambios
  it('U-NOT-SAN-01: texto plano pasa sin modificaciones', () => {
    assert.equal(sanitizer.sanitize('Café con leche'), 'Café con leche');
  });

  // U-NOT-SAN-02: etiquetas HTML eliminadas (CA-SEC-3)
  it('U-NOT-SAN-02: elimina etiquetas HTML básicas', () => {
    const result = sanitizer.sanitize('<b>negrita</b>');
    assert.ok(!result.includes('<b>'), 'debe eliminar <b>');
    assert.ok(!result.includes('</b>'), 'debe eliminar </b>');
    assert.ok(result.includes('negrita'), 'debe conservar el texto');
  });

  // U-NOT-SAN-03: script tag eliminado
  it('U-NOT-SAN-03: elimina <script> tag (XSS)', () => {
    const result = sanitizer.sanitize('<script>alert("xss")</script>');
    assert.ok(!result.includes('<script>'));
    assert.ok(!result.includes('</script>'));
  });

  // U-NOT-SAN-04: neutralización CSV — "=" prefijado con ' (CA-SEC-3)
  it('U-NOT-SAN-04: neutraliza fórmula CSV que comienza con "="', () => {
    const result = sanitizer.sanitize('=SUMA(A1:A10)');
    assert.ok(result.startsWith("'"), `debe comenzar con apóstrofe, recibido: ${result}`);
  });

  // U-NOT-SAN-05: neutralización CSV — "+" prefijado con '
  it('U-NOT-SAN-05: neutraliza fórmula CSV que comienza con "+"', () => {
    const result = sanitizer.sanitize('+SUMA(A1:A10)');
    assert.ok(result.startsWith("'"));
  });

  // U-NOT-SAN-06: neutralización CSV — "-" prefijado con '
  it('U-NOT-SAN-06: neutraliza fórmula CSV que comienza con "-"', () => {
    const result = sanitizer.sanitize('-1+2');
    assert.ok(result.startsWith("'"));
  });

  // U-NOT-SAN-07: neutralización CSV — "@" prefijado con '
  it('U-NOT-SAN-07: neutraliza fórmula CSV que comienza con "@"', () => {
    const result = sanitizer.sanitize('@usuario');
    assert.ok(result.startsWith("'"));
  });

  // U-NOT-SAN-08: neutralización CSV — TAB prefijado con '
  it('U-NOT-SAN-08: neutraliza fórmula CSV que comienza con TAB', () => {
    const result = sanitizer.sanitize('\thola');
    assert.ok(result.startsWith("'"));
  });

  // U-NOT-SAN-09: neutralización CSV — CR prefijado con '
  it('U-NOT-SAN-09: neutraliza fórmula CSV que comienza con CR (\\r)', () => {
    const result = sanitizer.sanitize('\rhola');
    assert.ok(result.startsWith("'"));
  });

  // U-NOT-SAN-10: cadena vacía pasa sin cambios
  it('U-NOT-SAN-10: cadena vacía pasa sin cambios', () => {
    assert.equal(sanitizer.sanitize(''), '');
  });

  // U-NOT-SAN-11: texto con "=" en el medio NO se neutraliza (solo al inicio)
  it('U-NOT-SAN-11: "=" en el medio no dispara la neutralización CSV', () => {
    const result = sanitizer.sanitize('total=100');
    assert.ok(!result.startsWith("'"), 'no debe prefijarse si "=" no es el primer carácter');
  });

  // U-NOT-SAN-12: caracteres de control \x00-\x1F eliminados (excepto newlines permitidos)
  it('U-NOT-SAN-12: elimina caracteres de control NUL', () => {
    const result = sanitizer.sanitize('hola\x00mundo');
    assert.ok(!result.includes('\x00'));
  });
});
