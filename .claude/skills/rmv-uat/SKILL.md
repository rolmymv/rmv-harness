---
name: rmv-uat
description: "Trigger: prueba de usuario en vivo, UAT, smoke test, levantar la app, flujo end-to-end real, aceptación con la app corriendo. Runs a live user-acceptance smoke test by launching the real app."
license: Apache-2.0
metadata:
  author: gentleman-programming
  version: "1.0"
  model_binding: rmv-uat
  memory_reads: ["rmv/{project}/charter", "rmv/{project}/{change}/spec", "rmv/{project}/{change}/design", "rmv/{project}/{change}/apply-progress"]
  memory_writes: ["rmv/{project}/{change}/uat-report"]
---

# RMV UAT / Live Smoke

## Activation Contract
<!-- ES: Activar para validar el PRODUCTO ENSAMBLADO levantando la app y corriendo un flujo real. -->
<!-- EN: Activate to validate the ASSEMBLED PRODUCT by launching the app and running a real flow. -->
Use after Apply (within the Verify gate) to confirm the app launches and a standard happy-path flow works end-to-end. Complements, does NOT replace, unit/integration tests.

## Hard Rules
- ES: Ejecutada por **Claude** (requiere herramientas para levantar la app). El rol QA define el escenario; Claude lo ejecuta. | EN: Executed by Claude (needs tools to launch the app); QA defines the scenario.
- ES: Entorno **efímero y aislado** (datos/DB temporales, env de prueba). Limpiar SIEMPRE al terminar. | EN: Ephemeral, isolated environment; always tear down.
- ES: El flujo se deriva de los **criterios de aceptación verificables** de la spec (happy-path estándar). | EN: Flow derived from the spec's verifiable acceptance criteria.
- ES: Verificar comportamiento **OBSERVABLE** (salidas, estado persistido, respuestas), no internals. | EN: Assert observable behavior, not internals.
- ES: **Honestidad de entorno:** si el runtime no está disponible, reportar `not-executable`. NUNCA fingir un `pass`. | EN: If the runtime is unavailable, report `not-executable`; never fake a pass.
- ES: Una smoke en vivo que **falla BLOQUEA Release**. | EN: A failing live smoke BLOCKS Release.

## Decision Gates (adaptación por tipo de app / per app type)
| Tipo de app | Cómo levantarla y verificar |
|-------------|------------------------------|
| CLI | Spawn del proceso construido; assert stdout/exit code/estado persistido |
| API / servidor | Arrancar el server en puerto efímero; requests HTTP; assert respuestas/estado |
| Web | Navegador headless (p. ej. Playwright); conducir el flujo; assert DOM/resultado |
| Móvil | Emulador/dispositivo (p. ej. Maestro/Appium); si no hay toolchain → `not-executable` |

## Execution Steps
1. ES: Detectar el tipo de app y el método de arranque; verificar disponibilidad del runtime. | EN: Detect app type + launch method; check runtime availability.
2. ES: Preparar el entorno efímero (temp dir, env de prueba, build si aplica). | EN: Prepare ephemeral env.
3. ES: Levantar la app y correr el flujo happy-path estándar (de los CA verificables). | EN: Launch and run the standard happy-path flow.
4. ES: Verificar resultados observables; capturar evidencia real (salida/estado). | EN: Assert observable results; capture real evidence.
5. ES: Tear down (limpiar datos/procesos). Reportar `pass` / `fail` / `not-executable`. | EN: Tear down; report verdict.

## Output Contract
`status (pass|fail|not-executable), summary, evidence (salida real / real output), artifacts (uat-report), risks, next, memory_delta`.
Gate: `fail` BLOQUEA Release. `not-executable` se reporta al humano con la razón (no bloquea por sí solo, pero el producto queda sin validación en vivo).

## References
- `docs/HARNESS.md` — ciclo SDD + gates / SDD lifecycle + gates
- `rmv.config/rmv.memory-map.yaml` — scope de memoria / memory scope
