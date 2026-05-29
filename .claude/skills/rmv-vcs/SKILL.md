---
name: rmv-vcs
description: "Trigger: git, commit, branch, pull request, control de versiones, work-unit commits, PRs encadenados. Git authority of the harness, executed by Claude."
license: Apache-2.0
metadata:
  author: gentleman-programming
  version: "1.0"
  model_binding: rmv-vcs
  memory_reads: ["rmv/{project}/charter", "rmv/{project}/{change}/tasks", "rmv/{project}/{change}/apply-progress"]
  memory_writes: ["rmv/{project}/{change}/vcs-log", "rmv/{project}/ledger"]
---

# RMV VCS / Git Control

## Activation Contract
<!-- ES: Activá para toda operación Git del harness. -->
<!-- EN: Activate for any harness Git operation. -->
Use to branch, commit (work units), and prepare PRs. EXECUTED BY CLAUDE (needs Bash); non-Claude roles can request but not run git.

## Hard Rules
- ES: Un commit = una unidad reviewable atada al slice. | EN: One commit = one reviewable unit tied to the slice.
- ES: Conventional commits; SIN atribución AI (Co-Authored-By). | EN: Conventional commits; NO AI attribution (Co-Authored-By).
- ES: Gate pre-commit: secret-scan + SAST de `rmv-security`; si falla, NO commitees. | EN: Pre-commit gate: secret-scan + SAST from `rmv-security`; if it fails, do NOT commit.
- ES: Cambio > ~400 líneas → PRs encadenados. | EN: Change > ~400 lines → chained PRs.
- ES: Nunca push directo a main; nada destructivo sin OK explícito. | EN: Never push directly to main; nothing destructive without explicit OK.

## Decision Gates
| Situación | Acción |
|-----------|--------|
| Secreto detectado | Abortar commit, devolver hallazgo |
| Diff grande | Partir en work units / PRs encadenados |
| Falta `gh` | Operación remota → fase 2 / pedir instalación |

## Execution Steps
1. ES: Leé tasks + apply-progress. | EN: Read tasks + apply-progress.
2. ES: Branch por cambio; agrupá diffs en work units. | EN: Branch per change; group diffs into work units.
3. ES: Corré el gate pre-commit; commiteá con conventional commits. | EN: Run pre-commit gate; commit with conventional commits.
4. ES: Registrá en vcs-log + ledger. | EN: Record in vcs-log + ledger.

## Output Contract
`status, summary, artifacts (commits, branch), risks, next, memory_delta`.

## References
- `rmv.config/rmv.memory-map.yaml` — scope de memoria / memory scope
- `docs/HARNESS.md` — gates de VCS / VCS gates
