import { describe, it, expect } from 'vitest';
// ES: Test del tipo Result y sus constructores. EN: Test for Result type and constructors.
import { ok, err } from '../../src/budget/domain/result.js';

describe('Result', () => {
  it('ok() crea un resultado exitoso / ok() builds a success result', () => {
    const r = ok(42);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value).toBe(42);
  });

  it('err() crea un resultado de error / err() builds an error result', () => {
    const r = err({ kind: 'AMOUNT_NOT_POSITIVE' } as const);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.kind).toBe('AMOUNT_NOT_POSITIVE');
  });
});
