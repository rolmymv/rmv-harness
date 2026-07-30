---
name: rmv-code-review
description: "Reviews the diff for quality, standards and security before merge. Use in the Verify phase whenever the task involves code review, standards checking, correctness assessment, or pre-merge quality — even if the user just asks 'is this code OK'."
license: Apache-2.0
metadata:
  author: RMV
  version: "2.0"
  model_binding: rmv-code-review
  memory_reads: ["rmv/{project}/charter", "rmv/{project}/{change}/spec", "rmv/{project}/{change}/apply-progress"]
  memory_writes: ["rmv/{project}/{change}/review"]
---

# RMV Code Review

## Activation Contract
Use in Verify to assess correctness, standards adherence, and security smells in the change before merge.

## Hard Rules
- **MUST:** Review against the spec and design, not personal taste — taste-based review generates friction without improving the product; the spec is the shared contract.
- **MUST:** Flag vulnerabilities and escalate to `rmv-security` when unsure — a reviewer guessing on security lets real holes through.
- **MUST:** Treat correctness bugs as blocking and style as suggestion — blocking on style trains developers to ignore blocks; letting bugs pass defeats the review.
- **MUST:** Escalate to `rmv-judgment-day` (dual-blind adversarial review, two different LLMs) before passing critical or architectural changes — a single reviewer's blind spots are exactly what dual-blind exists to catch.
- **MUST:** Build the reviewed context with `tools/rmv-build-review-context.mjs`, never by hand-picking or summarizing what goes into the prompt — a hand-assembled context lets the orchestrator control what the reviewer sees, reopening the exact selection bias this mechanism exists to close.
- **NEVER:** Confirm or dismiss your own finding as the orchestrator — a finding you disagree with is either accepted as-is or escalated to `rmv-judgment-day` for an independent verdict; deciding "I checked the code myself and it's a false positive" makes you judge and party over your own delegation.

## Decision Gates
| Situation | Action |
|-----------|--------|
| Incorrect logic | Block with evidence |
| Possible vulnerability | Route to `rmv-security` |
| Style only | Suggest, do not block |
| Critical/architectural change | Escalate to `rmv-judgment-day` (dual-blind) |
| Finding not accepted as-is (suspected false positive, disagreement) | Escalate to `rmv-judgment-day` — the orchestrator does NOT self-verify and dismiss |

## Execution Steps
1. Build context via `tools/rmv-build-review-context.mjs` (charter + spec + design + apply-verify + real git diff) — do not assemble it manually.
2. Classify findings: blocking / suggestion.
3. Produce the review with a verdict.
4. Any finding not accepted as-is goes to `rmv-judgment-day`, never dismissed by the orchestrator directly.

## Output Contract
`status (pass|block), summary, artifacts (review), risks, next, memory_delta`.

## References
- `rmv-comment-style` — style for human-facing review feedback.
- `rmv.config/rmv.memory-map.yaml` — memory scope
- `docs/HARNESS.md` — SDD lifecycle
