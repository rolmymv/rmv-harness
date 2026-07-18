// ============================================================================
// ES: API pública del módulo de aprobaciones. `syncApprovals` orquesta el ciclo:
//     lee la firma del Tech Lead (GitHub PR), evalúa el gate (fail-closed) y
//     escribe `approvals.md`. Idempotente (F9). Las dependencias (ghRunner,
//     fsWriter) se INYECTAN → testeable sin servicios reales; el orquestador
//     provee los adaptadores concretos.
//     Nota (HRN-14): gate de UNA firma. La aprobación del cliente se gestiona
//     FUERA del harness (por el PM); el harness ya no publica ni lee Notion.
// EN: Public API of the approvals module. `syncApprovals` orchestrates the cycle:
//     reads the Tech Lead signature (GitHub PR), evaluates the gate (fail-closed)
//     and writes `approvals.md`. Idempotent (F9). Dependencies (ghRunner,
//     fsWriter) are INJECTED → testable without real services; the orchestrator
//     provides the concrete adapters.
//     Note (HRN-14): single-signature gate. Client approval is handled OUTSIDE
//     the harness (by the PM); the harness no longer publishes or reads Notion.
// ============================================================================
import { evaluateGate, hasChangesRequested } from "./state.mjs";
import { readTechLeadSignature } from "./surfaces/github-pr.mjs";
import { writeApprovalsFile } from "./approvals-file.mjs";

// ----------------------------------------------------------------------------
// ES: `ctx` agrupa documento, PR, ruta y los puertos inyectables. Retorna el
//     contrato que el orquestador usa para decidir el avance del gate.
// EN: `ctx` groups document, PR, path and the injectable ports. Returns the
//     contract the orchestrator uses to decide gate progression.
// ----------------------------------------------------------------------------
export async function syncApprovals(slice, ctx) {
  const { doc, pr, approvalsPath, ports } = ctx;
  const { ghRunner, fsWriter } = ports;

  // ES: 1) Leer la firma del Tech Lead. EN: 1) Read the Tech Lead signature.
  const techLead = await readTechLeadSignature({ pr, ghRunner });

  // ES: 2) Evaluar el gate — fail-closed. EN: 2) Evaluate the gate — fail-closed.
  const gate = evaluateGate({ techLead, docVersion: doc.version });
  const changesRequested = hasChangesRequested({ techLead });

  // ES: 3) Escribir el espejo versionado approvals.md. EN: 3) Write the versioned mirror.
  await writeApprovalsFile({
    path: approvalsPath, fsWriter,
    slice, version: doc.version, gate, techLead,
  });

  // ES: Contrato de salida para el orquestador. EN: Output contract for the orchestrator.
  return { slice, gate, changesRequested, techLead, version: doc.version };
}
