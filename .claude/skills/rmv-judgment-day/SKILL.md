---
name: rmv-judgment-day
description: "Dual-blind adversarial review with two DIFFERENT LLMs as judges; escalation step from rmv-code-review. Use whenever the task involves judgment day, dual review, adversarial review, deep scrutiny of a critical change, or escalating a code review — even if the user just says 'juzgar' or 'que lo juzguen'."
license: Apache-2.0
metadata:
  author: RMV
  version: "2.0"
  model_binding: rmv-judgment-day
  memory_reads: ["rmv/{project}/charter", "rmv/{project}/{change}/spec", "rmv/{project}/{change}/design", "rmv/{project}/{change}/apply-progress", "rmv/{project}/{change}/review"]
  memory_writes: ["rmv/{project}/{change}/judgment"]
---

# RMV Judgment Day — Dual-Blind Adversarial Review

## Activation Contract
Use when `rmv-code-review` escalates (critical or architectural change) or on explicit request ("judgment day", "dual review", "juzgar"). Target: files, feature, PR, or architecture slice. Claude-executed (launches judges + a fix agent with real tools).

## Why two blind judges
- **Anti-anchoring:** judges never see each other's verdict — a second opinion that saw the first is an echo, not an opinion.
- **Not judge-and-party:** the orchestrating agent never reviews the code itself; it only synthesizes — reviewing your own delegation biases the verdict.
- **Bias independence:** Judge A and Judge B run on **DIFFERENT LLMs** (`judges.judge_a`/`judge_b` in `rmv.models.yaml`) — two instances of the same model share the same training blind spots; different models catch what the other normalizes.

## Hard Rules
- **NEVER:** Review the code yourself or accept/dismiss a judge's verdict on your own — the orchestrator only synthesizes what both judges agree on; deciding a verdict is wrong by re-checking the code personally is exactly the judge-and-party bias this skill exists to remove.
- **MUST:** Launch two blind judges in parallel with IDENTICAL target and criteria; never review the code yourself — the method's power comes from independent agreement.
- **MUST:** Build the judges' context with `tools/rmv-build-review-context.mjs`, never by hand-picking what to show each judge — a hand-assembled context defeats blind independence even when the verdicts themselves are separate.
- **MUST:** Dispatch Judge A via `rmv_invoke(judge_a)` and Judge B via `rmv_invoke(judge_b)` on different models — same-model judges only fake independence.
- **MUST:** Wait for BOTH judges before synthesizing; never accept a partial verdict — one judge alone is exactly the single-reviewer problem this skill exists to solve.
- **MUST:** Classify a WARNING as real only if normal intended use can trigger it; contrived/impossible paths downgrade to `WARNING (theoretical)` = INFO — theoretical alarms drown the real ones.
- **ALWAYS:** Ask before applying Round 1 confirmed fixes — the human owns the decision to modify code.
- **ALWAYS:** Re-judge with both judges in parallel after any fix, before closing — an unverified fix can introduce the next defect.
- **NEVER:** End in a state other than `JUDGMENT: APPROVED` or `JUDGMENT: ESCALATED` — an open judgment is a review that never happened.
- **ALWAYS:** After 2 fix iterations with remaining issues, ask the user whether to continue — endless loops burn budget without converging.

## Verdict synthesis
| Judges | Meaning | Action |
|--------|---------|--------|
| Both flag the same CRITICAL/real WARNING | **Confirmed** (real signal) | Fix (with approval) |
| Only one flags it | **Suspect** (possible noise) | Report; do NOT auto-fix |
| They contradict | Ambiguous | **Escalate to human decision** |
| Round 2+ has only theoretical/suggestions | INFO | Report; do not re-judge |

## Decision Gates
| Condition | Action |
|-----------|--------|
| Target unclear | Ask for scope; do NOT launch judges |
| `judge_b` (non-Claude) unavailable | Degrade to single-model WITH a `judges: single-model` flag — never fake independence |
| Both confirm CRITICAL/real WARNING | Confirmed → ask/fix per round rules |
| Approved | Zero confirmed CRITICALs and zero confirmed real WARNINGs |

## Execution Steps
1. Confirm target + criteria; read `spec`/`design`/`apply-progress`/`review`.
2. Launch Judge A and Judge B in parallel, on different models, with the prompt from `references/`.
3. Synthesize into buckets: confirmed / suspect / contradiction / INFO.
4. Ask before Round 1; delegate a fix agent ONLY for approved confirmed items.
5. Re-judge in parallel after the fix; repeat until APPROVED, ESCALATED, or user stop.
6. Write the verdict to `{change}/judgment`; return the Output Contract.

## Output Contract
`status (APPROVED|ESCALATED), summary, artifacts (judgment: verdict table, rounds, fixes), risks, next, memory_delta`.

## References
- [references/rmv-prompts-and-formats.md](references/rmv-prompts-and-formats.md) — judge/fix prompts, warning rubric, verdict tables.
- `rmv.config/rmv.models.yaml` — binding + `judges.judge_a/judge_b` (different models).
- `docs/HARNESS.md` — Verify phase and its gate.
