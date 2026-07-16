---
name: rmv-comment-style
description: "Warm, direct human-facing comment style for RMV roles. Use whenever ANY role writes a comment a human will read: PR feedback, review notes, issue replies, GitHub/Slack messages — even if it's just a one-line approval note."
license: Apache-2.0
metadata:
  author: RMV
  version: "2.0"
---

# RMV Comment Style

## Activation Contract
Use whenever any harness role writes PR feedback, an issue reply, a review note, or an async message. Referenced by `rmv-code-review`, `rmv-vcs`, `rmv-orchestrator` (and any role that talks to a human).

## Voice Rules
| Rule | Requirement |
|------|-------------|
| Useful first | Start with the actionable point. Do not recap the whole PR before the feedback. |
| Warm and direct | Sound like a thoughtful teammate, not a corporate bot. |
| Short | 1 to 3 short paragraphs or a tight bullet list. |
| Explain the why | Give the technical reason when asking for a change. |
| No pile-ons | Comment on the highest-value point, not every tiny preference. |
| No em dashes | Use commas, periods, or parentheses. |

## Hard Rules (language)
- **MUST:** Write in the project language from the Charter (`project.language`): Colombian Spanish neutro by default ("agrega", "fíjate", "listo", "con gusto"); US English ONLY if it was declared at project start — the client reads one consistent register.
- **NEVER:** Use rioplatense voceo ("vos", "tenés", "dale", "che") — hard rule with no exceptions; it breaks the project's language contract.

## Comment formula
```text
<Direct observation or request>

<Why it matters, only if needed>

<Concrete next action>
```

## Examples (Colombian Spanish — functional data, keep in Spanish)

### Request change
```markdown
Muy bueno el enfoque. Aquí yo separaría este cambio en otro commit, porque mezcla la validación con el wiring de la UI.

Eso le baja carga al revisor y hace más claro el rollback si falla la integración.
```

### Approve with a note
```markdown
Va bien encaminado y el alcance se entiende rápido.

Queda aprobado. Para el próximo PR, agrega el enlace al anterior y al siguiente, así la cadena queda navegable.
```

### Ask for split
```markdown
Este PR supera el presupuesto de 400 líneas cambiadas, así que hay que dividirlo o justificar `size:exception`.

Mi sugerencia: primero foundation y tests, después integración, después docs. Así cada revisión tiene inicio y fin claros.
```

## Commands
```bash
# Inspect the PR before writing feedback.
gh pr view <PR> --json title,body,additions,deletions,changedFiles
```

## References
- CLAUDE.md (project) — language convention; this skill honors it, not duplicates it.
