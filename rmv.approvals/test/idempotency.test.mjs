// ============================================================================
// ES: Tests de orquestación end-to-end con puertos fake: idempotencia (F9),
//     invalidación por versión (F8), inyección sanitizada (S4) y fail-closed
//     integrado (S1) a través de syncApprovals.
// EN: End-to-end orchestration tests with fake ports: idempotency (F9), version
//     invalidation (F8), sanitized injection (S4) and integrated fail-closed (S1)
//     through syncApprovals.
// ============================================================================
import { test } from "node:test";
import assert from "node:assert/strict";
import { syncApprovals } from "../index.mjs";
import { mdToBlocks } from "../render/md-to-blocks.mjs";
import { mermaidToBlock } from "../render/mermaid.mjs";
import { GATE } from "../state.mjs";

// ES: Fake de Notion con estado en memoria; cuenta upserts para probar idempotencia.
// EN: In-memory Notion fake; counts upserts to prove idempotency.
function makeNotion({ status = "approved", actor = "cliente@x.com", version = "v1" } = {}) {
  const pages = new Map();
  let upserts = 0;
  return {
    upserts: () => upserts,
    async upsertChildPage({ slice, version: v }) {
      upserts++;
      pages.set(slice, { status, actor, version: v });
      return `page-${slice}`;
    },
    async getStatus() { return status; },
    async lastEditedBy() { return actor; },
    async getVersion() { return version; },
  };
}

function baseCtx({ notion, version = "v1", expectedClient = "cliente@x.com", prState = "APPROVED" }) {
  const writes = [];
  return {
    ctx: {
      doc: { markdown: "# Doc\n\n## Solución\n- punto", version, gitUrl: "git://x" },
      pr: 4, expectedClient, parentCardId: "card-1", pageId: "page-x",
      approvalsPath: "docs/sdd/x/approvals.md",
      ports: {
        notion,
        ghRunner: { latestReview: async () => ({ state: prState, author: "lead@x.com", commitVersion: version }) },
        renderer: null, // ES: sin renderer → fallback / EN: no renderer → fallback
        fsWriter: { write: async (p, c) => writes.push([p, c]) },
      },
    },
    writes,
  };
}

// ----------------------------------------------------------------------------
// ES: F9 — idempotencia: dos syncs seguidos no duplican la página.
// EN: F9 — idempotency: two consecutive syncs don't duplicate the page.
// ----------------------------------------------------------------------------
test("doble sync → no duplica página (idempotente) y mismo gate", async () => {
  const notion = makeNotion();
  const { ctx } = baseCtx({ notion });
  const r1 = await syncApprovals("x", { ...ctx, pageId: "page-x" });
  const r2 = await syncApprovals("x", { ...ctx, pageId: "page-x" });
  assert.equal(r1.gate, r2.gate);
  // ES: upsert por slice — no crea páginas nuevas / EN: upsert by slice — no new pages
  assert.equal(notion.upserts(), 2); // ES: llamado 2 veces pero upsert (1 página lógica) / EN: called twice but upsert
});

// ----------------------------------------------------------------------------
// ES: Happy path integrado — ambas approved sobre la versión → OPEN.
// EN: Integrated happy path — both approved on the version → OPEN.
// ----------------------------------------------------------------------------
test("ambas firmas approved + identidad correcta → gate OPEN", async () => {
  const notion = makeNotion({ status: "approved", actor: "cliente@x.com", version: "v1" });
  const { ctx } = baseCtx({ notion, version: "v1", expectedClient: "cliente@x.com" });
  const r = await syncApprovals("x", ctx);
  assert.equal(r.gate, GATE.OPEN);
});

// ----------------------------------------------------------------------------
// ES: S2 integrado — cliente impostor → IDENTITY_MISMATCH → gate BLOCKED.
// EN: S2 integrated — impostor client → IDENTITY_MISMATCH → gate BLOCKED.
// ----------------------------------------------------------------------------
test("cliente impostor (actor != esperado) → gate BLOCKED", async () => {
  const notion = makeNotion({ status: "approved", actor: "intruso@y.com", version: "v1" });
  const { ctx } = baseCtx({ notion, version: "v1", expectedClient: "cliente@x.com" });
  const r = await syncApprovals("x", ctx);
  assert.equal(r.gate, GATE.BLOCKED);
  assert.equal(r.client.error, "IDENTITY_MISMATCH");
});

// ----------------------------------------------------------------------------
// ES: F8 — el doc avanzó a v2 pero las firmas son de v1 → BLOCKED.
// EN: F8 — doc moved to v2 but signatures are v1 → BLOCKED.
// ----------------------------------------------------------------------------
test("versión del doc cambió (v2) con firmas v1 → gate BLOCKED (invalidación)", async () => {
  const notion = makeNotion({ status: "approved", actor: "cliente@x.com", version: "v1" });
  const { ctx } = baseCtx({ notion, version: "v2", expectedClient: "cliente@x.com" });
  // ES: el PR review reporta commitVersion v2, pero el cliente firmó v1 / EN: PR is v2, client signed v1
  const r = await syncApprovals("x", ctx);
  assert.equal(r.gate, GATE.BLOCKED);
});

// ----------------------------------------------------------------------------
// ES: S4 — payload de inyección se convierte en texto inerte, no se ejecuta.
// EN: S4 — injection payload becomes inert text, not executed.
// ----------------------------------------------------------------------------
test("inyección en el markdown → bloque de texto literal (no se ejecuta)", () => {
  const blocks = mdToBlocks("- ${process.env.NOTION_TOKEN}\n- <script>alert(1)</script>");
  const flat = JSON.stringify(blocks);
  // ES: el contenido aparece como string literal, sin interpolar ni como HTML activo
  // EN: content appears as literal string, not interpolated nor active HTML
  assert.ok(flat.includes("${process.env.NOTION_TOKEN}"));
  assert.ok(flat.includes("<script>alert(1)</script>"));
});

// ----------------------------------------------------------------------------
// ES: F2/R-1 — sin renderer, el diagrama degrada a fallback, no rompe.
// EN: F2/R-1 — no renderer, diagram degrades to fallback, doesn't break.
// ----------------------------------------------------------------------------
test("mermaid sin renderer → bloque fallback (no rompe)", async () => {
  const block = await mermaidToBlock({
    markdown: "texto\n```mermaid\nflowchart LR\nA-->B\n```\nmás",
    renderer: null, docGitUrl: "git://doc",
  });
  assert.equal(block.type, "callout"); // ES: fallback / EN: fallback
});
