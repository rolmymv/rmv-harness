// ============================================================================
// ES: Máquina de estados del gate de aprobación. INVARIANTE CENTRAL (S1, RE-5):
//     fail-closed. El estado por defecto SIEMPRE es BLOCKED. El gate solo abre
//     si AMBAS firmas están confirmadas como `approved`, sobre la versión vigente
//     y sin error. Cualquier otra cosa (API caída, timeout, estado ambiguo,
//     versión vieja, firma ausente) cae en el BLOCKED final.
// EN: Approval gate state machine. CENTRAL INVARIANT (S1, RE-5): fail-closed.
//     Default state is ALWAYS BLOCKED. The gate only opens if BOTH signatures
//     are confirmed `approved`, on the current version and error-free. Anything
//     else (API down, timeout, ambiguous state, stale version, missing signature)
//     falls through to the final BLOCKED.
// ============================================================================

// ES: Estados del gate. EN: Gate states.
export const GATE = { BLOCKED: "blocked", OPEN: "open" };

// ES: Estados de firma válidos. EN: Valid signature states.
export const SIGNATURE = {
  APPROVED: "approved",
  CHANGES_REQUESTED: "changes-requested",
  PENDING: "pending",
};

// ----------------------------------------------------------------------------
// ES: Una firma cuenta como válida SOLO si: existe, su estado es exactamente
//     "approved", su versión coincide con la del documento vigente, y no trae
//     error. Comparaciones estrictas; nada de "truthy".
// EN: A signature counts as valid ONLY if: it exists, its state is exactly
//     "approved", its version matches the current document, and it carries no
//     error. Strict comparisons; no "truthy" shortcuts.
// ----------------------------------------------------------------------------
function isApproved(sig, docVersion) {
  return (
    sig != null &&
    sig.state === SIGNATURE.APPROVED &&
    sig.version === docVersion &&
    sig.error == null
  );
}

// ----------------------------------------------------------------------------
// ES: Evalúa el gate. Única rama que retorna OPEN: ambas firmas válidas.
//     Todo lo demás → BLOCKED (default y catch-all). No hay forma de inferir
//     OPEN sin dos `approved` confirmados sobre la versión vigente.
// EN: Evaluates the gate. The only branch returning OPEN: both signatures valid.
//     Everything else → BLOCKED (default and catch-all). There is no way to infer
//     OPEN without two confirmed `approved` on the current version.
// ----------------------------------------------------------------------------
export function evaluateGate({ techLead, client, docVersion } = {}) {
  if (docVersion == null) return GATE.BLOCKED; // ES: sin versión, no se puede validar / EN: no version, cannot validate
  if (isApproved(techLead, docVersion) && isApproved(client, docVersion)) {
    return GATE.OPEN;
  }
  return GATE.BLOCKED;
}

// ----------------------------------------------------------------------------
// ES: ¿Algún firmante pidió cambios? Devuelve a qué fase volver lo decide el
//     orquestador; acá solo se reporta el estado agregado para `approvals.md`.
// EN: Did any signer request changes? The orchestrator decides which phase to
//     return to; here we only report the aggregate state for `approvals.md`.
// ----------------------------------------------------------------------------
export function hasChangesRequested({ techLead, client } = {}) {
  return (
    techLead?.state === SIGNATURE.CHANGES_REQUESTED ||
    client?.state === SIGNATURE.CHANGES_REQUESTED
  );
}
