---
name: rmv-vcs
description: "Trigger: git, commit, branch, pull request, control de versiones, work-unit commits, PRs encadenados. Git authority of the harness, executed by Claude."
license: Apache-2.0
metadata:
  author: RMV
  version: "2.0"
  model_binding: rmv-vcs
  memory_reads: ["rmv/{project}/charter", "rmv/{project}/{change}/tasks", "rmv/{project}/{change}/apply-progress"]
  memory_writes: ["rmv/{project}/{change}/vcs-log", "rmv/{project}/ledger"]
---

# RMV VCS / Git Control

## Activation Contract
<!-- ES: Activá para toda operación Git del harness. -->
<!-- EN: Activate for any harness Git operation. -->
Use to branch, plan work-unit commits, and prepare (chained) PRs. EXECUTED BY CLAUDE (needs Bash); non-Claude roles can request but not run git.

## Hard Rules
- ES: Un commit = una **work unit** reviewable (una conducta/fix/migración/doc), atada al slice. | EN: One commit = one reviewable **work unit** (a behavior/fix/migration/doc), tied to the slice.
- ES: **Commiteá por work unit, NUNCA por tipo de archivo** (nada de `add models` → `add services` → `add tests`). | EN: **Commit by work unit, NEVER by file type.**
- ES: Tests y docs viajan EN EL MISMO commit que el código que verifican/explican. | EN: Tests and docs travel IN THE SAME commit as the code they verify/explain.
- ES: Conventional commits; SIN atribución AI (Co-Authored-By). | EN: Conventional commits; NO AI attribution (Co-Authored-By).
- ES: Gate pre-commit: secret-scan + SAST de `rmv-security`; si falla, NO commitees. | EN: Pre-commit gate: secret-scan + SAST from `rmv-security`; if it fails, do NOT commit.
- ES: Cambio > ~400 líneas → PRs encadenados (ver Decision Gates). | EN: Change > ~400 lines → chained PRs.
- ES: Nunca push directo a main; nada destructivo sin OK explícito. | EN: Never push to main; nothing destructive without explicit OK.

## Work Unit Checklist
<!-- ES/EN: antes de commitear confirmá / before committing confirm -->
- Un solo propósito claro / One clear purpose.
- El repo sigue coherente aplicando SOLO este commit / Repo coherent with only this commit.
- Incluye sus tests/docs cuando aplica / Includes its tests/docs when relevant.
- Rollback limpio sin revertir trabajo ajeno / Clean rollback, no unrelated work.
- El mensaje explica el resultado, no los archivos / Message explains outcome, not files.

## Decision Gates
| Situación / Condition | Acción / Action |
|-----------------------|-----------------|
| Secreto detectado / Secret found | Abortar commit, devolver hallazgo a `rmv-security` |
| PR ≤400 líneas y enfocado / focused | Un solo PR / single PR |
| PR >400, cada slice aterriza solo / lands independently | **Stacked PRs a main** (ver references) |
| PR >400, debe integrarse antes de main / must integrate first | **Feature Branch Chain** con tracker (ver references) |
| Diff generado/migración no parte limpio / can't split | Pedir `size:exception` al maintainer con justificación |
| Falta `gh` / no `gh` | Operación remota → pedir instalación / fase 2 |

## Naming (regex canónico / canonical regex)
- ES: Branch: `^(feat|fix|chore|docs|style|refactor|perf|test|build|ci|revert)\/[a-z0-9._-]+$` (formato `type/descripcion`).
- ES: Commit: `^(build|chore|ci|docs|feat|fix|perf|refactor|revert|style|test)(\([a-z0-9._-]+\))?!?: .+` (`type(scope): descripción`; `!` = breaking).

## Execution Steps
1. Leé `tasks` + `apply-progress` / Read tasks + apply-progress.
2. Branch por cambio; agrupá el diff en work units (checklist) / Branch per change; group into work units.
3. Si el diff >400 líneas, elegí estrategia de chaining (Decision Gates + references) / If >400 lines, pick a chaining strategy.
4. Corré el gate pre-commit; commiteá conventional / Run pre-commit gate; commit conventional.
5. Registrá en `vcs-log` + `ledger` / Record in vcs-log + ledger.

## Output Contract
`status, summary, artifacts (commits, branch, PRs, delivery_strategy), risks, next, memory_delta`.

## References
- [references/rmv-chaining-details.md](references/rmv-chaining-details.md) — estrategias de PRs encadenados (diagramas, tracker, comandos `gh`).
- `rmv-comment-style` — estilo de las descripciones de PR y mensajes a humanos (cálido, directo, español colombiano).
- `rmv.config/rmv.memory-map.yaml` — scope de memoria / memory scope.
- `docs/HARNESS.md` — gates de VCS y doble aprobación (Tech Lead PR + Cliente Notion).
