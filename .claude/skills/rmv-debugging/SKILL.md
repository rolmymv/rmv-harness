---
name: rmv-debugging
description: "Method-driven root-cause debugging for the harness. Use whenever the task involves a bug, test failure, build failure, flaky behavior, performance regression, or any unexpected behavior — before proposing ANY fix — even if the user just says 'this is broken' or 'why does this fail'."
license: Apache-2.0
metadata:
  author: RMV
  version: "1.0"
  model_binding: rmv-debugging
  memory_reads: ["rmv/{project}/charter", "rmv/{project}/{change}/spec", "rmv/{project}/{change}/apply-progress"]
  memory_writes: ["rmv/{project}/{change}/debug"]
---

# RMV Debugging

## Activation Contract
Use in ANY phase when facing a bug, failing test, build failure, flake, performance regression, or unexpected behavior. Runs BEFORE a fix is proposed; feeds the failing test to `rmv-testing`/`rmv-developer` under TDD.

## Hard Rules
- **NEVER:** Propose or apply a fix before the root cause is identified — symptom patches mask the defect and breed new bugs, and a fix without a cause is a guess.
- **MUST:** Reproduce the failure reliably before analysing it — a bug you cannot trigger on demand you cannot prove you fixed.
- **MUST:** Test ONE hypothesis with the SMALLEST possible change at a time — bundling changes hides which one worked and creates new defects.
- **MUST:** Write a failing test that reproduces the bug before implementing the fix — an untested fix has no proof it holds and no guard against regression.
- **MUST:** After 3 failed fixes, STOP and question the architecture with the human — repeated failures in different places signal a wrong design, not a wrong hypothesis.

## The Four Phases
Complete each phase before the next.

1. **Root cause** — Read the full error and stack trace; reproduce consistently; check recent changes (git diff, new deps, config); in multi-component systems, instrument each boundary (log data in/out) to locate WHERE it breaks; trace the bad value back to its source.
2. **Pattern** — Find similar working code in the same codebase; read any reference implementation completely; list every difference between working and broken, however small; map dependencies and assumptions.
3. **Hypothesis** — State one specific cause ("X is the cause because Y"); test it with the minimal change; if it fails, form a NEW hypothesis — do not stack fixes. Say "I don't understand X" rather than pretend.
4. **Implementation** — Create the failing test first; apply ONE fix at the root, no "while I'm here" edits; verify the test passes and nothing else broke. If the fix fails and you've tried ≥3, escalate to architecture (see Hard Rules).

## Red Flags — STOP, return to Phase 1
"Quick fix now, investigate later" · "just try changing X" · "change several things, run tests" · "skip the test, I'll verify by hand" · "it's probably X" · proposing a fix before tracing data flow · "one more attempt" after 2+ failures · each fix reveals a new problem elsewhere.

## Output Contract
`status (root_cause_found|needs_more_data|architectural), summary, root_cause, failing_test, fix, risks, next, memory_delta`.

## References
- `rmv-testing` — writing the failing test (Phase 4) and coverage.
- `rmv-developer` — implements the fix under TDD.
- `rmv.config/rmv.memory-map.yaml` — memory scope.
- `docs/HARNESS.md` — SDD lifecycle.
