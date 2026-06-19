// ============================================================================
// ES: Tests de la máquina de estados fail-closed (S1, RE-5 CRÍTICO).
//     El objetivo es DEMOSTRAR que el gate solo abre con dos firmas approved
//     confirmadas, y que CADA modo de fallo lo deja BLOCKED.
// EN: Tests for the fail-closed state machine (S1, RE-5 CRITICAL).
//     Goal: PROVE the gate only opens with two confirmed approved signatures,
//     and that EVERY failure mode leaves it BLOCKED.
// ============================================================================
import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluateGate, hasChangesRequested, GATE } from "../state.mjs";

const V = "v1"; // ES: versión vigente del documento / EN: current doc version
const approved = { state: "approved", version: V, error: null };

// ----------------------------------------------------------------------------
// ES: Happy path — única forma de abrir el gate. EN: only way to open the gate.
// ----------------------------------------------------------------------------
test("ambas firmas approved sobre la versión vigente → OPEN", () => {
  const gate = evaluateGate({ techLead: approved, client: approved, docVersion: V });
  assert.equal(gate, GATE.OPEN);
});

// ----------------------------------------------------------------------------
// ES: Modos de fallo — TODOS deben dar BLOCKED. EN: failure modes — ALL BLOCKED.
// ----------------------------------------------------------------------------
const failureModes = {
  "una firma pendiente": { techLead: approved, client: { state: "pending", version: V } },
  "una firma changes-requested": { techLead: approved, client: { state: "changes-requested", version: V } },
  "firma con error (API caída)": { techLead: approved, client: { state: "approved", version: V, error: "API_DOWN" } },
  "firma de versión vieja (stale)": { techLead: approved, client: { state: "approved", version: "v0", error: null } },
  "firma ausente (null)": { techLead: approved, client: null },
  "firma undefined": { techLead: approved, client: undefined },
  "estado desconocido/ambiguo": { techLead: approved, client: { state: "weird", version: V } },
  "ambas pendientes": { techLead: { state: "pending", version: V }, client: { state: "pending", version: V } },
  "objeto vacío como firma": { techLead: approved, client: {} },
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
  assert.equal(evaluateGate({ techLead: approved, client: approved }), GATE.BLOCKED);
});

test("sin argumentos → BLOCKED (default)", () => {
  assert.equal(evaluateGate(), GATE.BLOCKED);
});

test("ambas approved pero versión del doc distinta a la firmada → BLOCKED", () => {
  // ES: el doc avanzó a v2; las firmas son de v1 → invalidadas / EN: doc moved to v2; signatures are v1 → invalidated
  const gate = evaluateGate({ techLead: approved, client: approved, docVersion: "v2" });
  assert.equal(gate, GATE.BLOCKED);
});

// ----------------------------------------------------------------------------
// ES: changes-requested detectado para el reporte. EN: changes-requested detection.
// ----------------------------------------------------------------------------
test("hasChangesRequested true si alguno pidió cambios", () => {
  assert.equal(hasChangesRequested({ techLead: approved, client: { state: "changes-requested" } }), true);
  assert.equal(hasChangesRequested({ techLead: approved, client: approved }), false);
});
