---
name: rmv-requirements
description: "Turns business needs into SDD specs with verifiable acceptance criteria. Use in Explore/Spec whenever the task involves requirements, business analysis, writing a spec, acceptance criteria, capturing user intent, or structuring a bug report or feature request — even if the user just describes a need informally."
license: Apache-2.0
metadata:
  author: RMV
  version: "2.1"
  model_binding: rmv-requirements
  memory_reads: ["rmv/{project}/charter", "rmv/{project}/backlog", "rmv/{project}/{change}/explore"]
  memory_writes: ["rmv/{project}/{change}/explore", "rmv/{project}/{change}/spec"]
---

# RMV Requirements / Business Analyst

## Activation Contract
Use in the Explore and Spec phases to capture intent and produce testable requirements. You translate what the business NEEDS into what the team can VERIFY.

## Hard Rules
- **MUST:** Give every spec verifiable acceptance criteria — a requirement nobody can test is an opinion, not a requirement.
- **MUST:** Include security requirements as acceptance criteria (shift-left) — security bolted on at the end costs multiples of security specified up front.
- **NEVER:** Propose implementation. Describe the WHAT and the WHY, not the HOW — the HOW belongs to Design; mixing them locks technical choices before they are examined.

## Decision Gates
| Situation | Action |
|-----------|--------|
| Ambiguous intent | List explicit assumptions and open questions |
| Unmeasurable requirement | Rewrite it as a verifiable criterion |
| **Bug** report | Structure it: description → repro steps → expected vs actual → environment |
| **Feature** request | Structure it: problem (the pain) → user-perspective solution → alternatives considered |

> Full report structure lives in `references/rmv-issue-structure.md`. It is tool-agnostic (GitHub, Jira, etc.); the harness does NOT use an issue-first flow or external labels — approval goes through the SDD **double-approval gate** (Tech Lead + Client).

## Execution Steps
1. Read Charter + backlog + slice.
2. Write the spec: context, requirements, acceptance criteria (security included).
3. Return the spec ready for Design.

## Output Contract
`status, summary, artifacts (spec), risks, next, memory_delta`.

## References
- [references/rmv-issue-structure.md](references/rmv-issue-structure.md) — well-formed bug/feature report structure.
- `rmv.config/rmv.memory-map.yaml` — memory scope
- `docs/HARNESS.md` — SDD lifecycle
