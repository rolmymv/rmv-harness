// ============================================================================
// ES: Superficie del Cliente — página Notion del documento (F1, F4, S2, S5).
//     Responsabilidades: (1) publicar/actualizar la página (upsert idempotente,
//     hija del card del slice); (2) leer el dropdown de estado; (3) validar la
//     identidad del firmante (last_edited_by). El `notion` es INYECTABLE (puerto)
//     → testeable sin el API real.
// EN: Client surface — Notion document page (F1, F4, S2, S5). Responsibilities:
//     (1) publish/update the page (idempotent upsert, child of the slice card);
//     (2) read the status dropdown; (3) validate signer identity (last_edited_by).
//     `notion` is INJECTABLE (port) → testable without the real API.
// ============================================================================
import { validateSignerIdentity, sanitize } from "../security.mjs";
import { mdToBlocks } from "../render/md-to-blocks.mjs";
import { mermaidToBlock } from "../render/mermaid.mjs";

// ----------------------------------------------------------------------------
// ES: Publica (upsert) la página del documento. Idempotente: si ya existe para
//     el slice, actualiza contenido + propiedad Versión; no crea duplicados (F9).
// EN: Publishes (upsert) the document page. Idempotent: if it exists for the slice,
//     updates content + Version property; no duplicates (F9).
// ----------------------------------------------------------------------------
export async function publishDocPage({ slice, markdown, version, parentCardId, renderer, docGitUrl, notion }) {
  const blocks = mdToBlocks(markdown);
  const diagram = await mermaidToBlock({ markdown, renderer, docGitUrl });
  if (diagram) blocks.push(diagram);
  // ES: upsert por slice → idempotente / EN: upsert by slice → idempotent
  const pageId = await notion.upsertChildPage({ parentCardId, slice, version, blocks });
  return pageId;
}

// ----------------------------------------------------------------------------
// ES: Lee la firma del cliente y valida identidad (S2). Fail-closed ante error.
// EN: Reads the client signature and validates identity (S2). Fail-closed on error.
// ----------------------------------------------------------------------------
export async function readClientSignature({ pageId, expectedActor, notion }) {
  try {
    const status = await notion.getStatus(pageId);     // ES: dropdown / EN: dropdown
    const actor = await notion.lastEditedBy(pageId);   // ES: quién lo cambió / EN: who changed it
    const version = await notion.getVersion(pageId);
    const raw = { state: status ?? "pending", actor: actor ?? null, version: version ?? null, error: null };
    // ES: capa de identidad (S2) — actor != esperado en un approved → IDENTITY_MISMATCH
    // EN: identity layer (S2) — actor != expected on an approved → IDENTITY_MISMATCH
    return validateSignerIdentity(raw, expectedActor);
  } catch (err) {
    return { state: "pending", actor: null, version: null, error: sanitize(err?.message) || "READ_ERROR" };
  }
}
