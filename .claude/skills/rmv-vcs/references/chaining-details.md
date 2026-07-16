<!--
ES: Detalle de PRs encadenados para rmv-vcs. Destilado del conocimiento genérico
    de chaining y adaptado a los gates del harness RMV (doble aprobación, sin
    issue-first ni type:* labels de otros proyectos).
EN: Chained-PR detail for rmv-vcs. Generic chaining knowledge distilled and
    adapted to RMV harness gates (double-approval; no foreign issue-first / labels).
-->

# PRs encadenados / Chained PRs — detalle

## Cuándo / When
ES: Partí un PR cuando supera **~400 líneas cambiadas** (o cuando `rmv-testing`/tasks
pronostican riesgo alto de presupuesto). Meta: cada PR reviewable en **≤60 min**.
EN: Split a PR over **~400 changed lines** (or when tasks forecast high budget risk).
Target: each PR reviewable in **≤60 min**.

## Estrategias / Strategies

| | Stacked PRs a main | Feature Branch Chain |
|---|---|---|
| Velocidad / Speed | Cada slice puede mergear en orden | La feature espera al merge del tracker |
| Rollback | Revertir PRs individuales de main | Revertir/retener toda la feature branch |
| Riesgo / Risk | Conducta parcial puede aterrizar | Nada aterriza hasta completar la cadena |
| Complejidad / Complexity | Retarget/rebase más simple | Requiere tracker + higiene de diff estricta |

### Feature Branch Chain (integra antes de main)
```text
main
 └── feat/mi-feature              ← tracker / integración final (draft, no-merge)
      ↑ PR #1 base: feat/mi-feature
      └── feat/mi-feature-01-core
           ↑ PR #2 base: feat/mi-feature-01-core
           └── feat/mi-feature-02-slice
```
1. Creá la branch tracker desde `main`; abrí su PR a `main` como **draft/no-merge**.
2. PR #1 desde una branch hija, apuntando al tracker.
3. Cada hija posterior sale de la branch de la PR anterior y apunta a ese padre.
4. Integrá hijas en orden; mergeá el tracker SOLO al completar la cadena.

### Stacked PRs a main (cada slice aterriza solo)
```text
main <- PR 1: fundación
          └── PR 2: slice sobre PR 1
                └── PR 3: docs/tests sobre PR 2
```
ES: Tras mergear un padre, rebase/retarget del siguiente para que GitHub muestre solo el slice actual.
EN: After a parent merges, rebase/retarget the next so GitHub shows only the current slice.

## Chain Context (sección para el cuerpo del PR)
ES: Agregá esta sección; NO reemplaces el template del repo ni el bloque de doble aprobación.
EN: Append this section; do NOT replace the repo template nor the double-approval block.
```markdown
## Chain Context
| Campo | Valor |
|-------|-------|
| Chain | <feature o stack> |
| Tracker PR | <#NNN o "N/A"> |
| Posición | <N de total> |
| Base | `<branch destino>` |
| Depende de | <PR/slice o "Ninguno"> |
| Sigue con | <próximo PR o "Ninguno"> |
| Presupuesto | <líneas cambiadas> / 400 |

### Overview
main └── #NNN previo └── 📍 #NNN este PR └── #NNN próximo
```

## Comandos / Commands
```bash
gh pr view <PR> --json additions,deletions,changedFiles,title,url
gh pr create --base feat/mi-feature       --title "feat(scope): slice enfocado" --body-file pr-body.md
gh pr create --base feat/mi-feature-01-core --title "feat(scope): próximo slice"  --body-file pr-body.md
```

## Higiene / Hygiene
- ES: Un diff contaminado es un **bug de branching**: retarget/rebase hasta ver solo la work unit actual.
  EN: A polluted diff is a **branching bug**: retarget/rebase until only the current work unit shows.
- ES: No mezcles estrategias de cadena una vez elegida. | EN: Don't mix chain strategies after choosing.
- ES: El gate de doble aprobación del harness (Tech Lead vía review + Cliente vía Notion) sigue vigente por PR.
  EN: The harness double-approval gate (Tech Lead review + Client Notion) still applies per PR.
