// ============================================================================
// ES: Tests de superficies: lectura del PR de GitHub (F3) y serialización de
//     approvals.md (F5). Runners/writers inyectables → sin gh ni disco reales.
// EN: Surface tests: GitHub PR read (F3) and approvals.md serialization (F5).
//     Injectable runners/writers → no real gh or disk.
// ============================================================================
import { test } from "node:test";
import assert from "node:assert/strict";
import { readTechLeadSignature } from "../surfaces/github-pr.mjs";
import { renderApprovalsMarkdown, writeApprovalsFile } from "../approvals-file.mjs";

// ----------------------------------------------------------------------------
// ES: F3 — mapeo de estados del review. EN: F3 — review state mapping.
// ----------------------------------------------------------------------------
test("review APPROVED → approved", async () => {
  const ghRunner = { latestReview: async () => ({ state: "APPROVED", author: "lead@x.com", commitVersion: "v1" }) };
  const sig = await readTechLeadSignature({ pr: 4, ghRunner });
  assert.equal(sig.state, "approved");
  assert.equal(sig.actor, "lead@x.com");
  assert.equal(sig.error, null);
});

test("review CHANGES_REQUESTED → changes-requested", async () => {
  const ghRunner = { latestReview: async () => ({ state: "CHANGES_REQUESTED", author: "lead@x.com" }) };
  const sig = await readTechLeadSignature({ pr: 4, ghRunner });
  assert.equal(sig.state, "changes-requested");
});

test("review COMMENTED (no mapeado) → pending (fail-closed)", async () => {
  const ghRunner = { latestReview: async () => ({ state: "COMMENTED", author: "lead@x.com" }) };
  const sig = await readTechLeadSignature({ pr: 4, ghRunner });
  assert.equal(sig.state, "pending");
});

test("gh lanza error → pending con error saneado (fail-closed)", async () => {
  const ghRunner = { latestReview: async () => { throw new Error("gh not authenticated"); } };
  const sig = await readTechLeadSignature({ pr: 4, ghRunner });
  assert.equal(sig.state, "pending");
  assert.ok(sig.error); // ES: hay error reportado / EN: error reported
});

// ----------------------------------------------------------------------------
// ES: F5 — serialización de approvals.md. EN: F5 — approvals.md serialization.
// ----------------------------------------------------------------------------
test("renderApprovalsMarkdown produce tabla con gate y la firma del Tech Lead", () => {
  const md = renderApprovalsMarkdown({
    slice: "hrn-99-demo",
    version: "v1",
    gate: "blocked",
    techLead: { state: "approved", actor: "lead@x.com", version: "v1", error: null },
  });
  assert.ok(md.includes("Gate: **blocked**"));
  assert.ok(md.includes("Tech Lead"));
  assert.ok(md.includes("approved"));
  assert.ok(md.includes("NO editar a mano"));
  // ES: gate de una firma → no hay fila de Cliente / EN: single-signature gate → no Client row
  assert.ok(!md.includes("Cliente"));
});

test("writeApprovalsFile usa el fsWriter inyectable y es determinista", async () => {
  const writes = [];
  const fsWriter = { write: async (p, c) => writes.push([p, c]) };
  const state = {
    path: "docs/sdd/x/approvals.md", fsWriter,
    slice: "x", version: "v1", gate: "open",
    techLead: { state: "approved", actor: "a", version: "v1" },
  };
  const c1 = await writeApprovalsFile({ ...state });
  const c2 = await writeApprovalsFile({ ...state });
  assert.equal(writes.length, 2);
  assert.equal(c1, c2); // ES: misma entrada → mismo contenido (idempotencia) / EN: same input → same content
});
