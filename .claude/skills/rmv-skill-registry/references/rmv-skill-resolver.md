<!--
ES: Protocolo de resolución de skills del harness RMV. Autor: RMV. Lo aplica todo agente
    que delegue a subagentes (rmv-orchestrator, rmv-judgment-day, y cualquier futuro).
EN: RMV harness skill-resolution protocol. Author: RMV. Applied by any agent delegating to
    sub-agents (rmv-orchestrator, rmv-judgment-day, any future one).
-->

# Protocolo de resolución de skills / Skill resolver

ES: Los subagentes nacen SIN saber qué skills existen. Este protocolo inyecta las reglas
relevantes en su prompt — es el memory broker aplicado a skills.
EN: Sub-agents are born with no skill context; this protocol injects the relevant rules.

## Cuándo / When
ES: Antes de CADA lanzamiento de subagente que lea/escriba/revise código. Saltalo solo en
delegaciones mecánicas ("corré este test"). | EN: Before every code-touching sub-agent launch.

## Pasos / Steps
1. **Obtené el registry (una vez por sesión).** Orden: cache de la sesión → `mem_search("rmv-skill-registry")` + `mem_get_observation` → fallback `{proyecto}/docs/sdd/rmv-skill-registry.md`. Sin registry → avisá al humano y seguí sin skills.
2. **Matcheá skills por dos dimensiones:**
   - **Contexto de código:** patrón de archivo → skill (`.tsx`→react, `.py`→python, `*.test.*`→testing, etc.). La fuente de verdad es el campo `Trigger` del registry.
   - **Contexto de tarea:** acción → trigger (crear PR→"PR"; comentar→"comment"; testear→"test").
3. **Inyectá los compact rules** (NO paths) en el prompt del subagente, antes de su tarea:
   ```
   ## Project Standards (auto-resolved)
   {bloques de compact rules que matchean}
   ```
4. **Sumá convenciones del proyecto** (paths + notas) si el subagente toca código del proyecto.

## Presupuesto / Budget
ES: 50–150 tokens por skill; una delegación típica matchea 3–4 (~400–600 tokens). Si matchean >5, quedate con las 5 más relevantes (código > tarea). | EN: 50–150 tokens/skill; keep top 5.

## Feedback loop
ES: El subagente reporta su estado de resolución: `injected` (ideal) | `fallback-registry` | `fallback-path` | `none`. Si reporta algo distinto de `injected`, el orquestador RE-LEE el registry (pudo perderse por compactación) y garantiza `## Project Standards` en las siguientes delegaciones.
EN: Sub-agent reports resolution status; anything but `injected` → orchestrator re-reads registry.

## Seguridad ante compactación / Compaction safety
ES: El registry vive en engram/archivo (no en la memoria del orquestador); cada delegación lo re-lee si falta; los compact rules ya viajan en el prompt del subagente aunque el orquestador los olvide.
EN: Registry lives in engram/file; re-read on cache miss; rules already in each sub-agent's prompt.

## Puntos de integración / Integration points
- `rmv-orchestrator` — sigue este protocolo en TODAS sus delegaciones (SDD y no-SDD).
- `rmv-judgment-day` — lo aplica antes de lanzar Juez A, Juez B y el fix agent.
- Cualquier skill futura que delegue — DEBE referenciar este protocolo.
