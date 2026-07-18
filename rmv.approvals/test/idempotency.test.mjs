// ============================================================================
// ES: Tests de orquestación end-to-end de syncApprovals con puertos fake:
//     idempotencia (F9), invalidación por versión (F8) y fail-closed integrado
//     (S1). Gate de UNA firma (Tech Lead vía GitHub PR).
//     Nota (HRN-14): retirada la superficie Notion; ya no hay publicación de
//     página, identidad de cliente ni render de bloques.
// EN: End-to-end orchestration tests of syncApprovals with fake ports:
//     idempotency (F9), version invalidation (F8) and integrated fail-closed
//     (S1). Single-signature gate (Tech Lead via GitHub PR).
//     Note (HRN-14): Notion surface removed; no page publish, client identity,
//     or block rendering.
// ============================================================================
import { test } from "node:test";
import assert from "node:assert/strict";
import { syncApprovals } from "../index.mjs";
import { GATE } from "../state.mjs";

function baseCtx({ version = "v1", prState = "APPROVED" } = {}) {
  const writes = [];
  return {
    ctx: {
      doc: { markdown: "# Doc\n\n## Solución\n- punto", version, gitUrl: "git://x" },
      pr: 4,
      approvalsPath: "docs/sdd/x/approvals.md",
      ports: {
        ghRunner: { latestReview: async () => ({ state: prState, author: "lead@x.com", commitVersion: version }) },
        fsWriter: { write: async (p, c) => writes.push([p, c]) },
      },
    },
    writes,
  };
}

// ----------------------------------------------------------------------------
// ES: F9 — idempotencia: dos syncs seguidos dan el mismo gate y mismo contenido.
// EN: F9 — idempotency: two consecutive syncs give the same gate and content.
// ----------------------------------------------------------------------------
test("doble sync → mismo gate y mismo approvals.md (idempotente)", async () => {
  const { ctx, writes } = baseCtx({});
  const r1 = await syncApprovals("x", ctx);
  const r2 = await syncApprovals("x", ctx);
  assert.equal(r1.gate, r2.gate);
  assert.equal(writes[0][1], writes[1][1]); // ES: mismo contenido escrito / EN: same content written
});

// ----------------------------------------------------------------------------
// ES: Happy path integrado — Tech Lead approved sobre la versión → OPEN.
// EN: Integrated happy path — Tech Lead approved on the version → OPEN.
// ----------------------------------------------------------------------------
test("firma Tech Lead approved sobre la versión → gate OPEN", async () => {
  const { ctx } = baseCtx({ version: "v1", prState: "APPROVED" });
  const r = await syncApprovals("x", ctx);
  assert.equal(r.gate, GATE.OPEN);
});

// ----------------------------------------------------------------------------
// ES: fail-closed integrado — el PR no está approved → BLOCKED.
// EN: integrated fail-closed — PR not approved → BLOCKED.
// ----------------------------------------------------------------------------
test("PR sin approve (changes-requested) → gate BLOCKED", async () => {
  const { ctx } = baseCtx({ version: "v1", prState: "CHANGES_REQUESTED" });
  const r = await syncApprovals("x", ctx);
  assert.equal(r.gate, GATE.BLOCKED);
  assert.equal(r.changesRequested, true);
});

// ----------------------------------------------------------------------------
// ES: F8 — el doc avanzó a v2 pero la firma es de v1 → BLOCKED (invalidación).
// EN: F8 — doc moved to v2 but signature is v1 → BLOCKED (invalidation).
// ----------------------------------------------------------------------------
test("versión del doc cambió (v2) con firma v1 → gate BLOCKED (invalidación)", async () => {
  const writes = [];
  const ctx = {
    doc: { markdown: "# Doc", version: "v2", gitUrl: "git://x" },
    pr: 4,
    approvalsPath: "docs/sdd/x/approvals.md",
    ports: {
      // ES: el PR review reporta la firma sobre v1, pero el doc ya es v2 / EN: PR signed v1, doc is v2
      ghRunner: { latestReview: async () => ({ state: "APPROVED", author: "lead@x.com", commitVersion: "v1" }) },
      fsWriter: { write: async (p, c) => writes.push([p, c]) },
    },
  };
  const r = await syncApprovals("x", ctx);
  assert.equal(r.gate, GATE.BLOCKED);
});
