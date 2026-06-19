# rmv.approvals — Automatización del gate de doble aprobación (HRN-12)

ES: Módulo que automatiza el gate de doble aprobación (HRN-07). Publica el documento del Approval
Pack a Notion, lee las dos superficies de firma (PR de GitHub para el Tech Lead, dropdown de Notion
para el Cliente), evalúa el gate **fail-closed** y escribe `approvals.md` como espejo versionado.
EN: Module that automates the double-approval gate (HRN-07). Publishes the Approval Pack document to
Notion, reads both signing surfaces (GitHub PR for the Tech Lead, Notion dropdown for the Client),
evaluates the gate **fail-closed** and writes `approvals.md` as a versioned mirror.

> ES: No reemplaza nada de git: el `.md` canónico sigue siendo la fuente de verdad. Notion espeja.
> EN: It replaces nothing in git: the canonical `.md` stays the source of truth. Notion mirrors.

## Invariante central — fail-closed (S1, RE-5)

ES: El gate arranca **BLOCKED** y solo abre si AMBAS firmas están `approved`, sobre la versión
vigente y sin error. Cualquier fallo (API caída, timeout, estado ambiguo, versión vieja, identidad
no coincidente) deja el gate bloqueado. **La ausencia de una firma nunca equivale a aprobado.**
EN: The gate starts **BLOCKED** and only opens if BOTH signatures are `approved`, on the current
version and error-free. Any failure leaves it blocked. **A missing signature never equals approved.**

## Variables de entorno / Environment

| Var | Uso / Use |
|-----|-----------|
| `NOTION_TOKEN` | ES: token del MCP de proyecto Notion (scope mínimo). Nunca en git/logs. / EN: project Notion token. Never in git/logs. |
| (auth de `gh`) | ES: sesión existente del entorno para leer el review del PR. / EN: existing env session to read the PR review. |

## API pública / Public API

```js
import { syncApprovals } from "./rmv.approvals/index.mjs";

const result = await syncApprovals(slice, {
  doc: { markdown, version, gitUrl },     // ES: documento canónico + versión / EN: canonical doc + version
  pr,                                      // ES: número del PR (Tech Lead) / EN: PR number
  pageId, parentCardId,                    // ES: punteros Notion (de notion-refs) / EN: Notion pointers
  expectedClient,                          // ES: identidad esperada del cliente (S2) / EN: expected client identity
  approvalsPath,                           // ES: ruta de approvals.md / EN: approvals.md path
  ports: { notion, ghRunner, renderer, fsWriter }, // ES: adaptadores inyectables / EN: injectable adapters
});
// result → { slice, gate: "open"|"blocked", changesRequested, techLead, client, version, publish }
```

ES: Todas las dependencias externas son **puertos inyectables** (arquitectura hexagonal): el módulo
es testeable sin Notion/`gh` reales. El orquestador provee los adaptadores concretos.
EN: All external dependencies are **injectable ports** (hexagonal architecture): the module is
testable without real Notion/`gh`. The orchestrator provides the concrete adapters.

## Cómo lo invoca el orquestador / How the orchestrator invokes it

ES: Disparo **manual** (no polling): "revisá las aprobaciones de {slice}". El orquestador arma los
adaptadores (cliente Notion con `NOTION_TOKEN`, runner de `gh`, renderer de Mermaid, writer de FS),
llama `syncApprovals` y usa el `gate` resultante para decidir si el ciclo SDD avanza.
EN: **Manual** trigger (no polling). The orchestrator builds the adapters, calls `syncApprovals` and
uses the resulting `gate` to decide whether the SDD cycle advances.

## Degradación / Degradation (DD-7)

- ES: Sin `NOTION_TOKEN`/MCP → publicación `notion: skipped`; firma del cliente `awaiting-approval`;
  el gate **no** se aprueba. / EN: No Notion → `notion: skipped`; client `awaiting-approval`; gate not approved.
- ES: Sin `gh` → la firma del Tech Lead se registra manual con traza. / EN: No `gh` → Tech Lead signs manually with trace.
- ES: Render de Mermaid falla → bloque de fallback con enlace al `.md`; nunca rompe la publicación.
  / EN: Mermaid render fails → fallback block linking to the `.md`; never breaks publication.

## Tests

```bash
cd rmv.approvals && node --test
```

ES: Cubren fail-closed por cada modo de fallo (S1), identidad (S2), redacción de tokens (S3),
inyección (S4), mapeo de superficies (F3/F4), idempotencia (F9) e invalidación por versión (F8).
EN: Cover fail-closed per failure mode (S1), identity (S2), token redaction (S3), injection (S4),
surface mapping (F3/F4), idempotency (F9) and version invalidation (F8).
