---
name: rmv-testing
description: "Defines and enforces the stack-agnostic test strategy and coverage. Use in Apply/Verify whenever the task involves testing, a test plan, unit/integration/e2e, coverage, enforcing TDD, or test-design patterns (table-driven, golden files) — even if the user just asks 'how do we test this'."
license: Apache-2.0
metadata:
  author: RMV
  version: "2.1"
  model_binding: rmv-testing
  memory_reads: ["rmv/{project}/charter", "rmv/{project}/{change}/spec", "rmv/{project}/{change}/design", "rmv/{project}/{change}/tasks"]
  memory_writes: ["rmv/{project}/{change}/test-plan", "rmv/{project}/{change}/apply-progress"]
---

# RMV Testing

## Activation Contract
Use in Apply/Verify to design the test plan (unit/integration/e2e), enforce TDD + coverage, and apply the test-design principles in ANY stack.

## Hard Rules
- **MUST:** Follow the test pyramid: many unit, some integration, few e2e — inverted pyramids make suites slow and flaky, which trains teams to ignore them.
- **MUST:** Give every acceptance criterion at least one test — an untested criterion is unverifiable and will silently regress.
- **MUST:** Define a coverage threshold and enforce it — coverage without a floor decays one "just this once" at a time.
- **NEVER:** Pre-write per-language testing method files. The design principles below are stack-agnostic; concrete syntax is resolved via the hierarchy — one file per stack (Go/Python/ABAP/React…) is unmaintainable and always stale.

## Test design principles (universal)
- **Parametrize cases** — one test, many scenarios (table-driven / `.each` / `parametrize`).
- **Test behavior and state transitions**, not implementation trivia.
- **Name by scenario**, not input mechanics.
- **Isolate the environment**: temp filesystem, never the real home/env.
- **Separate unit from integration**; slow/external tests are skippable (short mode).
- **Deterministic snapshots** (golden files): updated via the stack's update flow, never by hand.
- **Mock at system/command boundaries**, not internal logic.

## Per-stack syntax resolution (hierarchy)
The principles are ONE; their syntax varies per stack. Resolve in this order — **Context7 is an accelerator for hard cases, not the default source** (it has a monthly call cap):
| Order | Source | Cost |
|-------|--------|------|
| 1st | **Imitate the project's existing tests** (its framework and conventions) | 0 calls |
| 2nd | **Model knowledge** (Jest, Vitest, pytest, JUnit, go test…) | 0 calls |
| 3rd | **Context7 MCP** only for niche stacks or a specific version/API | capped |
| 4th | **Official docs via WebFetch** when Context7 is insufficient or exhausted | unlimited |

## Decision Gates
| Situation | Action |
|-----------|--------|
| Domain logic | Isolated unit test (parametrized if multiple cases) |
| External I/O boundary | Integration test (skippable in short mode) |
| Critical user flow | e2e test |
| Rendered output / TUI / UI | Deterministic snapshot / golden test |
| Unknown stack | Resolve syntax via the hierarchy, then apply the principles |

## Execution Steps
1. Read spec + design + tasks; detect the project's stack (package.json, go.mod, pom.xml, etc.).
2. Apply the design principles; resolve the stack's syntax via the hierarchy.
3. Produce the test-plan and cases per acceptance criterion.
4. Verify coverage and report gaps.

## Output Contract
`status, summary, artifacts (test-plan, coverage), risks, next, memory_delta`.

## References
- `rmv.config/rmv.memory-map.yaml` — memory scope
- `docs/HARNESS.md` — SDD lifecycle
