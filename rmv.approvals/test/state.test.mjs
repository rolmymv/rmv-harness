// ============================================================================
// ES: Tests de la máquina de estados fail-closed (S1, RE-5 CRÍTICO).
//     El objetivo es DEMOSTRAR que el gate solo abre con la firma del Tech Lead
//     approved y confirmada sobre la versión vigente, y que CADA modo de fallo
//     lo deja BLOCKED.
//     Nota (HRN-14): gate de UNA firma (Tech Lead). La aprobación del cliente se
//     gestiona fuera del harness; ya no es parte del gate.
// EN: Tests for the fail-closed state machine (S1, RE-5 CRITICAL).
//     Goal: PROVE the gate only opens with the Tech Lead signature approved and
//     confirmed on the current version, and that EVERY failure mode leaves it
//     BLOCKED.
//     Note (HRN-14): single-signature gate (Tech Lead). Client approval is
//     handled outside the harness; it is no longer part of the gate.
// ============================================================================
import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluateGate, hasChangesRequested, GATE } from "../state.mjs";

const V = "v1"; // ES: versión vigente del documento / EN: current doc version
const approved = { state: "approved", version: V, error: null };

// ----------------------------------------------------------------------------
// ES: Happy path — única forma de abrir el gate. EN: only way to open the gate.
// ----------------------------------------------------------------------------
test("firma Tech Lead approved sobre la versión vigente → OPEN", () => {
  const gate = evaluateGate({ techLead: approved, docVersion: V });
  assert.equal(gate, GATE.OPEN);
});

// ----------------------------------------------------------------------------
// ES: Modos de fallo — TODOS deben dar BLOCKED. EN: failure modes — ALL BLOCKED.
// ----------------------------------------------------------------------------
const failureModes = {
  "firma pendiente": { techLead: { state: "pending", version: V } },
  "firma changes-requested": { techLead: { state: "changes-requested", version: V } },
  "firma con error (API caída)": { techLead: { state: "approved", version: V, error: "API_DOWN" } },
  "firma de versión vieja (stale)": { techLead: { state: "approved", version: "v0", error: null } },
  "firma ausente (null)": { techLead: null },
  "firma undefined": { techLead: undefined },
  "estado desconocido/ambiguo": { techLead: { state: "weird", version: V } },
  "objeto vacío como firma": { techLead: {} },
};

for (const [name, sigs] of Object.entries(failureModes)) {
  test(`fail-closed: ${name} → BLOCKED`, () => {
    const gate = evaluateGate({ ...sigs, docVersion: V });
    assert.equal(gate, GATE.BLOCKED);
  });
}

// ----------------------------------------------------------------------------
// ES: Casos límite del propio evaluador. EN: evaluator edge cases.
// ----------------------------------------------------------------------------
test("sin docVersion → BLOCKED (no se puede validar)", () => {
  assert.equal(evaluateGate({ techLead: approved }), GATE.BLOCKED);
});

test("sin argumentos → BLOCKED (default)", () => {
  assert.equal(evaluateGate(), GATE.BLOCKED);
});

test("approved pero versión del doc distinta a la firmada → BLOCKED", () => {
  // ES: el doc avanzó a v2; la firma es de v1 → invalidada / EN: doc moved to v2; signature is v1 → invalidated
  const gate = evaluateGate({ techLead: approved, docVersion: "v2" });
  assert.equal(gate, GATE.BLOCKED);
});

// ----------------------------------------------------------------------------
// ES: changes-requested detectado para el reporte. EN: changes-requested detection.
// ----------------------------------------------------------------------------
test("hasChangesRequested true si el Tech Lead pidió cambios", () => {
  assert.equal(hasChangesRequested({ techLead: { state: "changes-requested" } }), true);
  assert.equal(hasChangesRequested({ techLead: approved }), false);
});
