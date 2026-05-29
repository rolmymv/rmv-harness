// ES: Implementación por defecto del puerto NoteSanitizer.
//     Elimina HTML, caracteres de control y neutraliza inyección CSV (CA-SEC-3, AC-SAN-2, ADR-07).
//     Sin dependencias externas — TS puro para máxima portabilidad (cierra R3).
// EN: Default implementation of the NoteSanitizer port.
//     Strips HTML, control characters and neutralizes CSV injection (CA-SEC-3, AC-SAN-2, ADR-07).
//     No external dependencies — pure TS for maximum portability (closes R3).

import type { NoteSanitizer } from './ports/note-sanitizer.ts';

// ES: Caracteres que disparan la neutralización CSV al ser el primer carácter de la cadena.
//     Basado en CA-SEC-3: = + - @ TAB CR
// EN: Characters that trigger CSV neutralization when they are the first character.
//     Based on CA-SEC-3: = + - @ TAB CR
const CSV_INJECTION_CHARS = new Set(['=', '+', '-', '@', '\t', '\r']);

export class DefaultNoteSanitizer implements NoteSanitizer {
  /**
   * ES: Sanea la nota del gasto:
   *     1. Elimina etiquetas HTML (regex conservadora — no parsea el DOM).
   *     2. Elimina caracteres de control (excepto \n y \r que son parte del texto normal).
   *        Nota: \r se elimina como control, pero si es el PRIMER char dispara CSV — se aplica
   *        en este orden: primero strip de controles, luego CSV check.
   *     3. Neutraliza inyección CSV: prefija ' si el primer carácter es =, +, -, @, TAB o CR.
   *     NO trunca — eso lo hace Nota.create.
   * EN: Sanitizes the expense note:
   *     1. Strips HTML tags (conservative regex — does not parse the DOM).
   *     2. Removes control characters (except \n which is normal text).
   *        Note: \r is stripped as control, but if it's the FIRST char it triggers CSV — order:
   *        first strip controls, then CSV check.
   *     3. Neutralizes CSV injection: prefixes ' if the first char is =, +, -, @, TAB or CR.
   *     Does NOT truncate — Nota.create does that.
   */
  sanitize(raw: string): string {
    if (raw === '') return '';

    // ES: Paso 1 — eliminar etiquetas HTML con regex conservadora.
    //     Captura <tag>, </tag>, <tag/>, y atributos simples.
    // EN: Step 1 — strip HTML tags with conservative regex.
    //     Matches <tag>, </tag>, <tag/>, and simple attributes.
    let result = raw.replace(/<[^>]*>/g, '');

    // ES: Paso 2 — eliminar caracteres de control C0/C1 que no sean \n (newline legítimo).
    //     Rango \x00-\x08, \x0B-\x0C, \x0E-\x1F, \x7F-\x9F (sin \x09=TAB, \x0A=LF, \x0D=CR).
    //     Nota: TAB (\x09) y CR (\x0D) se conservan en este paso pero se chequean en CSV.
    // EN: Step 2 — strip C0/C1 control characters that are not \n (legitimate newline).
    //     Range \x00-\x08, \x0B-\x0C, \x0E-\x1F, \x7F-\x9F (excluding \x09=TAB, \x0A=LF, \x0D=CR).
    //     Note: TAB (\x09) and CR (\x0D) are kept in this step but checked in CSV step.
    // eslint-disable-next-line no-control-regex
    result = result.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F]/g, '');

    // ES: Paso 3 — neutralización de inyección CSV.
    //     Si el primer carácter es uno de los peligrosos, se antepone un apóstrofe.
    // EN: Step 3 — CSV injection neutralization.
    //     If the first character is one of the dangerous ones, prepend an apostrophe.
    if (result.length > 0) {
      const firstChar = result[0];
      if (firstChar !== undefined && CSV_INJECTION_CHARS.has(firstChar)) {
        result = "'" + result;
      }
    }

    return result;
  }
}
