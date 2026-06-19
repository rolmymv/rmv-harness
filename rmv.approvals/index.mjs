// ============================================================================
// ES: API pública del módulo de aprobaciones. `syncApprovals` orquesta el ciclo
//     completo: publica el documento a Notion, lee ambas superficies de firma,
//     evalúa el gate (fail-closed) y escribe `approvals.md`. Idempotente (F9).
//     Todas las dependencias (notion, ghRunner, renderer, fsWriter) se INYECTAN
//     → el módulo es testeable sin servicios reales y el orquestador provee los
//     adaptadores concretos.
// EN: Public API of the approvals module. `syncApprovals` orchestrates the full
//     cycle: publishes the document to Notion, reads both signing surfaces,
//     evaluates the gate (fail-closed) and writes `approvals.md`. Idempotent (F9).
//     All dependencies are INJECTED → testable without real services; the
//     orchestrator provides the concrete adapters.
// ============================================================================
import { evaluateGate, hasChangesRequested } from "./state.mjs";
import { readTechLeadSignature } from "./surfaces/github-pr.mjs";
import { publishDocPage, readClientSignature } from "./surfaces/notion-doc.mjs";
import { writeApprovalsFile } from "./approvals-file.mjs";

// ----------------------------------------------------------------------------
// ES: `ctx` agrupa documento, identidades, punteros y los puertos inyectables.
//     Retorna el contrato que el orquestador usa para decidir el avance del gate.
// EN: `ctx` groups document, identities, pointers and the injectable ports.
//     Returns the contract the orchestrator uses to decide gate progression.
// ----------------------------------------------------------------------------
export async function syncApprovals(slice, ctx) {
  const { doc, pr, expectedClient, parentCardId, approvalsPath, ports } = ctx;
  const { notion, ghRunner, renderer, fsWriter } = ports;

  // ES: 1) Publicar/actualizar la página del documento (best-effort, idempotente).
  // EN: 1) Publish/update the document page (best-effort, idempotent).
  let publish = { ok: true, note: null };
  try {
    await publishDocPage({
      slice, markdown: doc.markdown, version: doc.version,
      parentCardId, renderer, docGitUrl: doc.gitUrl, notion,
    });
  } catch (err) {
    // ES: la PUBLICACIÓN es best-effort: si falla, se registra pero NO aborta la
    //     lectura de firmas. Sin Notion → notion: skipped (DD-7).
    // EN: PUBLISH is best-effort: on failure it's recorded but does NOT abort the
    //     signature read. No Notion → notion: skipped (DD-7).
    publish = { ok: false, note: "notion: skipped" };
  }

  // ES: 2) Leer ambas superficies de firma. EN: 2) Read both signing surfaces.
  const techLead = await readTechLeadSignature({ pr, ghRunner });
  const client = publish.ok
    ? await readClientSignature({ pageId: ctx.pageId, expectedActor: expectedClient, notion })
    : { state: "pending", actor: null, version: null, error: "notion: skipped" }; // ES: sin página, no hay firma de cliente

  // ES: 3) Evaluar el gate — fail-closed. EN: 3) Evaluate the gate — fail-closed.
  const gate = evaluateGate({ techLead, client, docVersion: doc.version });
  const changesRequested = hasChangesRequested({ techLead, client });

  // ES: 4) Escribir el espejo versionado approvals.md. EN: 4) Write the versioned mirror.
  await writeApprovalsFile({
    path: approvalsPath, fsWriter,
    slice, version: doc.version, gate, techLead, client,
  });

  // ES: Contrato de salida para el orquestador. EN: Output contract for the orchestrator.
  return { slice, gate, changesRequested, techLead, client, version: doc.version, publish };
}
