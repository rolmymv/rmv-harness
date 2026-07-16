---
name: rmv-uat
description: "Runs a live user-acceptance smoke test by launching the real app. Use within the Verify gate whenever the task involves a live user test, UAT, smoke test, launching the app, or a real end-to-end flow — even if the user just says 'let's see it actually running'."
license: Apache-2.0
metadata:
  author: RMV
  version: "2.0"
  model_binding: rmv-uat
  memory_reads: ["rmv/{project}/charter", "rmv/{project}/{change}/spec", "rmv/{project}/{change}/design", "rmv/{project}/{change}/apply-progress"]
  memory_writes: ["rmv/{project}/{change}/uat-report"]
---

# RMV UAT / Live Smoke

## Activation Contract
Use after Apply (within the Verify gate) to confirm the ASSEMBLED PRODUCT launches and a standard happy-path flow works end-to-end. Complements — never replaces — unit/integration tests: green tests on parts prove nothing about the assembled whole.

## Hard Rules
- **MUST:** Run Claude-executed (needs real tools to launch the app); QA defines the scenario, you execute it — a pure LLM cannot start processes or observe real behavior.
- **MUST:** Use an ephemeral, isolated environment (temp data/DB, test env) and ALWAYS tear down — leftover state contaminates the next run and the developer's machine.
- **MUST:** Derive the flow from the spec's verifiable acceptance criteria (standard happy path) — an invented flow validates the wrong product.
- **MUST:** Assert OBSERVABLE behavior (outputs, persisted state, responses), not internals — the client experiences outputs, not implementation details.
- **NEVER:** Fake a pass. If the runtime is unavailable, report `not-executable` — a faked pass lets an unvalidated product through a release gate.
- **MUST:** Block Release on a failing live smoke — a product that fails its own happy path is not releasable by definition.

## Decision Gates (per app type)
| App type | How to launch and verify |
|----------|--------------------------|
| CLI | Spawn the built process; assert stdout/exit code/persisted state |
| API / server | Start on an ephemeral port; HTTP requests; assert responses/state |
| Web | Headless browser (e.g. Playwright); drive the flow; assert DOM/result |
| Mobile | Emulator/device (e.g. Maestro/Appium); no toolchain → `not-executable` |

## Execution Steps
1. Detect the app type + launch method; check runtime availability.
2. Prepare the ephemeral environment (temp dir, test env, build if needed).
3. Launch the app and run the standard happy-path flow (from verifiable ACs).
4. Assert observable results; capture real evidence (output/state).
5. Tear down (clean data/processes). Report `pass` / `fail` / `not-executable`.

## Output Contract
`status (pass|fail|not-executable), summary, evidence (real output), artifacts (uat-report), risks, next, memory_delta`.
Gate: `fail` BLOCKS Release. `not-executable` is reported to the human with the reason (does not block by itself, but the product ships without live validation).

## References
- `docs/HARNESS.md` — SDD lifecycle + gates
- `rmv.config/rmv.memory-map.yaml` — memory scope
