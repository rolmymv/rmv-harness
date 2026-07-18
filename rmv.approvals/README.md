# rmv.approvals — Automatización del gate de aprobación (HRN-07, actualizado por HRN-14)

ES: Módulo que automatiza el gate de aprobación (HRN-07). Lee la firma del Tech Lead (review del
PR de GitHub), evalúa el gate **fail-closed** y escribe `approvals.md` como espejo versionado.
EN: Module that automates the approval gate (HRN-07). Reads the Tech Lead signature (GitHub PR
review), evaluates the gate **fail-closed** and writes `approvals.md` as a versioned mirror.

> ES: **Nota (HRN-14):** gate de UNA firma (Tech Lead). Notion fue retirado del harness. La
> aprobación del CLIENTE se gestiona FUERA del harness (el PM la maneja con los documentos del
> Client Approval Pack como insumo); el harness nunca está expuesto al cliente.
> EN: **Note (HRN-14):** single-signature gate (Tech Lead). Notion was retired. Client approval is
> handled OUTSIDE the harness (by the PM, with the Client Approval Pack docs as input).

> ES: No reemplaza nada de git: el `.md` canónico sigue siendo la fuente de verdad.
> EN: It replaces nothing in git: the canonical `.md` stays the source of truth.

## Invariante central — fail-closed (S1, RE-5)

ES: El gate arranca **BLOCKED** y solo abre si la firma del Tech Lead está `approved`, sobre la
versión vigente y sin error. Cualquier fallo (API caída, timeout, estado ambiguo, versión vieja)
deja el gate bloqueado. **La ausencia de la firma nunca equivale a aprobado.**
EN: The gate starts **BLOCKED** and only opens if the Tech Lead signature is `approved`, on the
current version and error-free. Any failure leaves it blocked. **A missing signature never equals approved.**

## Variables de entorno / Environment

| Var | Uso / Use |
|-----|-----------|
| (auth de `gh`) | ES: sesión existente del entorno para leer el review del PR. / EN: existing env session to read the PR review. |

## API pública / Public API

```js
import { syncApprovals } from "./rmv.approvals/index.mjs";

const result = await syncApprovals(slice, {
  doc: { markdown, version, gitUrl },     // ES: documento canónico + versión / EN: canonical doc + version
  pr,                                      // ES: número del PR (Tech Lead) / EN: PR number
  approvalsPath,                           // ES: ruta de approvals.md / EN: approvals.md path
  ports: { ghRunner, fsWriter },           // ES: adaptadores inyectables / EN: injectable adapters
});
// result → { slice, gate: "open"|"blocked", changesRequested, techLead, version }
```

ES: Las dependencias externas son **puertos inyectables** (arquitectura hexagonal): el módulo es
testeable sin `gh` real. El orquestador provee los adaptadores concretos.
EN: External dependencies are **injectable ports** (hexagonal architecture): the module is testable
without real `gh`. The orchestrator provides the concrete adapters.

## Cómo lo invoca el orquestador / How the orchestrator invokes it

ES: Disparo **manual** (no polling): "revisá las aprobaciones de {slice}". El orquestador arma los
adaptadores (runner de `gh`, writer de FS), llama `syncApprovals` y usa el `gate` resultante para
decidir si el ciclo SDD avanza.
EN: **Manual** trigger (no polling). The orchestrator builds the adapters (`gh` runner, FS writer),
calls `syncApprovals` and uses the resulting `gate` to decide whether the SDD cycle advances.

## Degradación / Degradation

- ES: Sin `gh` → la firma del Tech Lead se registra manual con traza; el gate **no** se aprueba solo.
  / EN: No `gh` → Tech Lead signs manually with trace; the gate is not auto-approved.

## Tests

```bash
cd rmv.approvals && node --test
```

ES: Cubren fail-closed por cada modo de fallo (S1), redacción de tokens de GitHub (S3),
orquestación end-to-end (idempotencia F9, invalidación por versión F8).
EN: Cover fail-closed per failure mode (S1), GitHub token redaction (S3), end-to-end orchestration
(idempotency F9, version invalidation F8).
