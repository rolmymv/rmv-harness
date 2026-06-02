import { describe, it, expect } from 'vitest';
// ES: Tests del parser locale-aware (riesgo D-R1). Tabla §4.1 es-CO / en-US. AC-09/AC-11/AC-12.
// EN: Locale-aware parser tests (risk D-R1). Table §4.1 es-CO / en-US.
import { parseAmountToMinor } from '../../src/budget/domain/amount-parser.js';

type OkCase = { id: string; raw: string; locale: string; minor: number };
type ErrCase = { id: string; raw: string; locale: string; kind: string };

const okCases: OkCase[] = [
  { id: 'P1', raw: '0.01', locale: 'en-US', minor: 1 },
  { id: 'P2', raw: '600.000', locale: 'es-CO', minor: 60000000 },
  { id: 'P3', raw: '600,000', locale: 'en-US', minor: 60000000 },
  { id: 'P4', raw: '600.000,50', locale: 'es-CO', minor: 60000050 },
  { id: 'P5', raw: '600,000.50', locale: 'en-US', minor: 60000050 },
  { id: 'P6', raw: '999999999.99', locale: 'en-US', minor: 99999999999 },
];

const errCases: ErrCase[] = [
  { id: 'P7', raw: '100.999', locale: 'en-US', kind: 'AMOUNT_TOO_MANY_DECIMALS' },
  { id: 'P8', raw: '100,999', locale: 'es-CO', kind: 'AMOUNT_TOO_MANY_DECIMALS' },
  { id: 'P9', raw: 'abc', locale: 'en-US', kind: 'AMOUNT_UNPARSEABLE' },
  { id: 'P10', raw: '1.2.3.4', locale: 'en-US', kind: 'AMOUNT_UNPARSEABLE' },
  { id: 'P11', raw: '', locale: 'en-US', kind: 'AMOUNT_UNPARSEABLE' },
  { id: 'P12', raw: '-100', locale: 'en-US', kind: 'AMOUNT_NOT_POSITIVE' },
  { id: 'P13', raw: '0', locale: 'en-US', kind: 'AMOUNT_NOT_POSITIVE' },
];

describe('parseAmountToMinor — válidos / valid', () => {
  it.each(okCases)('$id: "$raw" ($locale) -> $minor', ({ raw, locale, minor }) => {
    const r = parseAmountToMinor(raw, locale);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value).toBe(minor);
      // ES: canónico SIEMPRE entero (anti-float). EN: canonical is ALWAYS integer.
      expect(Number.isInteger(r.value)).toBe(true);
    }
  });

  it('AC-11: es-CO y en-US producen el MISMO canónico / same canonical', () => {
    const co = parseAmountToMinor('600.000,50', 'es-CO');
    const us = parseAmountToMinor('600,000.50', 'en-US');
    expect(co.ok && us.ok).toBe(true);
    if (co.ok && us.ok) expect(co.value).toBe(us.value);
  });

  it('AC-12: anti-float, "0.30" -> 30 exacto, sin 30.00000004', () => {
    const r = parseAmountToMinor('0.30', 'en-US');
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value).toBe(30);
      expect(Number.isInteger(r.value)).toBe(true);
    }
  });
});

describe('parseAmountToMinor — inválidos / invalid', () => {
  it.each(errCases)('$id: "$raw" ($locale) -> $kind', ({ raw, locale, kind }) => {
    const r = parseAmountToMinor(raw, locale);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.kind).toBe(kind);
  });
});
