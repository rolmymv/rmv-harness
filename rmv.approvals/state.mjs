// ============================================================================
// ES: Máquina de estados del gate de aprobación. INVARIANTE CENTRAL (S1, RE-5):
//     fail-closed. El estado por defecto SIEMPRE es BLOCKED. El gate solo abre
//     si la firma del Tech Lead está confirmada como `approved`, sobre la versión
//     vigente y sin error. Cualquier otra cosa (API caída, timeout, estado
//     ambiguo, versión vieja, firma ausente) cae en el BLOCKED final.
//     Nota (HRN-14): el gate es de UNA firma. La aprobación del cliente se
//     gestiona FUERA del harness (el PM la maneja); el harness produce los
//     documentos del Approval Pack como insumo, no captura la firma del cliente.
// EN: Approval gate state machine. CENTRAL INVARIANT (S1, RE-5): fail-closed.
//     Default state is ALWAYS BLOCKED. The gate only opens if the Tech Lead
//     signature is confirmed `approved`, on the current version and error-free.
//     Anything else (API down, timeout, ambiguous state, stale version, missing
//     signature) falls through to the final BLOCKED.
//     Note (HRN-14): single-signature gate. Client approval is handled OUTSIDE
//     the harness (by the PM); the harness produces the Approval Pack docs as
//     input, it does not capture the client signature.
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
// ES: Evalúa el gate. Única rama que retorna OPEN: la firma del Tech Lead válida.
//     Todo lo demás → BLOCKED (default y catch-all). No hay forma de inferir
//     OPEN sin un `approved` confirmado sobre la versión vigente.
// EN: Evaluates the gate. The only branch returning OPEN: a valid Tech Lead
//     signature. Everything else → BLOCKED (default and catch-all). There is no
//     way to infer OPEN without one confirmed `approved` on the current version.
// ----------------------------------------------------------------------------
export function evaluateGate({ techLead, docVersion } = {}) {
  if (docVersion == null) return GATE.BLOCKED; // ES: sin versión, no se puede validar / EN: no version, cannot validate
  if (isApproved(techLead, docVersion)) {
    return GATE.OPEN;
  }
  return GATE.BLOCKED;
}

// ----------------------------------------------------------------------------
// ES: ¿El firmante pidió cambios? Devuelve a qué fase volver lo decide el
//     orquestador; acá solo se reporta el estado para `approvals.md`.
// EN: Did the signer request changes? The orchestrator decides which phase to
//     return to; here we only report the state for `approvals.md`.
// ----------------------------------------------------------------------------
export function hasChangesRequested({ techLead } = {}) {
  return techLead?.state === SIGNATURE.CHANGES_REQUESTED;
}
