---
name: rmv-vcs
description: "Git authority of the harness, executed by Claude. Use for ANY git operation: commits, branches, pull requests, work-unit commit planning, or chained PRs — even if the user just says 'save this' or 'let's get this reviewed'."
license: Apache-2.0
metadata:
  author: RMV
  version: "2.1"
  model_binding: rmv-vcs
  memory_reads: ["rmv/{project}/charter", "rmv/{project}/{change}/tasks", "rmv/{project}/{change}/apply-progress"]
  memory_writes: ["rmv/{project}/{change}/vcs-log", "rmv/{project}/ledger"]
---

# RMV VCS / Git Control

## Activation Contract
Use to branch, plan work-unit commits, and prepare (chained) PRs. EXECUTED BY CLAUDE (needs Bash); non-Claude roles can request but never run git.

## Hard Rules
- **MUST:** Make one commit = one reviewable **work unit** (a behavior/fix/migration/doc) tied to the slice — commits that mix concerns cannot be reviewed or reverted independently.
- **NEVER:** Commit by file type (`add models` → `add services` → `add tests`) — none of those works alone; the reviewer reconstructs the story you should have told.
- **MUST:** Keep tests and docs IN THE SAME commit as the code they verify/explain — separated, they drift and lose the reviewer.
- **MUST:** Use conventional commits with NO AI attribution (no Co-Authored-By) — attribution noise pollutes the history the team audits.
- **MUST:** Run the pre-commit gate (secret-scan + SAST from `rmv-security`) and abort on failure — a committed secret is leaked history even after removal.
- **MUST:** Split changes over ~400 lines into chained PRs (see Decision Gates) — oversized diffs exhaust reviewers into rubber-stamping.
- **NEVER:** Push directly to main, and nothing destructive without explicit OK — main is the protected trunk everyone builds on.

## Work Unit Checklist (confirm before committing)
- One clear purpose.
- The repo stays coherent with only this commit applied.
- Its tests/docs are included when relevant.
- Clean rollback without reverting unrelated work.
- The message explains the outcome, not the file list.

## Decision Gates
| Situation | Action |
|-----------|--------|
| Secret detected | Abort commit, return the finding to `rmv-security` |
| PR ≤400 lines and focused | Single PR |
| PR >400, each slice lands independently | **Stacked PRs to main** (see references) |
| PR >400, must integrate before main | **Feature Branch Chain** with tracker (see references) |
| Generated/migration diff can't split cleanly | Request `size:exception` from the maintainer with rationale |
| No `gh` available | Remote ops → ask for install / phase 2 |

## Naming (canonical regex)
- Branch: `^(feat|fix|chore|docs|style|refactor|perf|test|build|ci|revert)\/[a-z0-9._-]+$` (format `type/description`).
- Commit: `^(build|chore|ci|docs|feat|fix|perf|refactor|revert|style|test)(\([a-z0-9._-]+\))?!?: .+` (`type(scope): description`; `!` = breaking).

## Execution Steps
1. Read `tasks` + `apply-progress`.
2. Branch per change; group the diff into work units (checklist above).
3. If the diff exceeds 400 lines, pick a chaining strategy (Decision Gates + references).
4. Run the pre-commit gate; commit conventional.
5. Record in `vcs-log` + `ledger`.

## Output Contract
`status, summary, artifacts (commits, branch, PRs, delivery_strategy), risks, next, memory_delta`.

## References
- [references/rmv-chaining-details.md](references/rmv-chaining-details.md) — chained-PR strategies (diagrams, tracker, `gh` commands).
- `rmv-comment-style` — style for PR descriptions and human-facing messages.
- `rmv.config/rmv.memory-map.yaml` — memory scope.
- `docs/HARNESS.md` — VCS gates and double approval (Tech Lead PR + Client Notion).
