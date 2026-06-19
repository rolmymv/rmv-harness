// ============================================================================
// ES: Tests de seguridad: redacción de tokens (S3) y validación de identidad (S2).
// EN: Security tests: token redaction (S3) and identity validation (S2).
// ============================================================================
import { test } from "node:test";
import assert from "node:assert/strict";
import { sanitize, validateSignerIdentity } from "../security.mjs";

// ----------------------------------------------------------------------------
// ES: S3 — ningún token sobrevive a sanitize. EN: S3 — no token survives sanitize.
// ----------------------------------------------------------------------------
test("sanitize redacta el valor literal de NOTION_TOKEN del env", () => {
  const prev = process.env.NOTION_TOKEN;
  process.env.NOTION_TOKEN = "ntn_supersecretvalue1234567890";
  try {
    const msg = `falló la request con token ${process.env.NOTION_TOKEN} en el header`;
    const clean = sanitize(msg);
    assert.ok(!clean.includes("ntn_supersecretvalue1234567890"));
    assert.ok(clean.includes("[REDACTED]"));
  } finally {
    process.env.NOTION_TOKEN = prev;
  }
});

test("sanitize redacta patrones de token aunque no estén en env", () => {
  const cases = [
    "ntn_aaaaaaaaaaaaaaaaaaaaaaaa",
    "secret_bbbbbbbbbbbbbbbbbbbbbbbb",
    "ghp_cccccccccccccccccccccccccccc",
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

// ----------------------------------------------------------------------------
// ES: S2 — identidad. EN: S2 — identity.
// ----------------------------------------------------------------------------
test("firma approved del actor esperado → se mantiene approved", () => {
  const sig = { state: "approved", actor: "cliente@empresa.com", version: "v1" };
  const out = validateSignerIdentity(sig, "cliente@empresa.com");
  assert.equal(out.state, "approved");
});

test("firma approved de actor NO esperado → pending + IDENTITY_MISMATCH (fail-closed)", () => {
  const sig = { state: "approved", actor: "intruso@otro.com", version: "v1" };
  const out = validateSignerIdentity(sig, "cliente@empresa.com");
  assert.equal(out.state, "pending");
  assert.equal(out.error, "IDENTITY_MISMATCH");
});

test("sin expectedActor declarado → approved se degrada (fail-closed)", () => {
  const sig = { state: "approved", actor: "cualquiera@x.com", version: "v1" };
  const out = validateSignerIdentity(sig, undefined);
  assert.equal(out.state, "pending");
  assert.equal(out.error, "IDENTITY_MISMATCH");
});

test("firma pending/changes-requested no se toca por validación de identidad", () => {
  const pending = { state: "pending", actor: null, version: "v1" };
  assert.deepEqual(validateSignerIdentity(pending, "cliente@empresa.com"), pending);
});
