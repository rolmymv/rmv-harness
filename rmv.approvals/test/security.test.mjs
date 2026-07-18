// ============================================================================
// ES: Tests de seguridad: redacción de tokens (S3).
//     Nota (HRN-14): retirada la validación de identidad del cliente (era de la
//     superficie Notion) y la redacción del token Notion; sanitize conserva los
//     patrones de token de GitHub.
// EN: Security tests: token redaction (S3).
//     Note (HRN-14): client identity validation removed (Notion surface) and
//     Notion-token redaction dropped; sanitize keeps GitHub token patterns.
// ============================================================================
import { test } from "node:test";
import assert from "node:assert/strict";
import { sanitize } from "../security.mjs";

// ----------------------------------------------------------------------------
// ES: S3 — ningún token de GitHub sobrevive a sanitize. EN: S3 — no GitHub token survives.
// ----------------------------------------------------------------------------
test("sanitize redacta patrones de token de GitHub", () => {
  const cases = [
    "ghp_cccccccccccccccccccccccccccc",
    "gho_eeeeeeeeeeeeeeeeeeeeeeeeeeee",
    "github_pat_dddddddddddddddddddddd",
  ];
  for (const tok of cases) {
    const clean = sanitize(`error: ${tok} inválido`);
    assert.ok(!clean.includes(tok), `no debe contener ${tok}`);
    assert.ok(clean.includes("[REDACTED]"));
  }
});

test("sanitize es null-safe y no rompe con texto limpio", () => {
  assert.equal(sanitize(null), "");
  assert.equal(sanitize(undefined), "");
  assert.equal(sanitize("texto sin secretos"), "texto sin secretos");
});
