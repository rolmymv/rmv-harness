---
name: rmv-comment-style
description: "Trigger: comentario de PR, feedback de review, respuesta a issue, mensaje a un humano, comentar en GitHub/Slack. Warm, direct human-facing comment style for RMV roles (Colombian Spanish)."
license: Apache-2.0
metadata:
  author: RMV
  version: "1.0"
---

# RMV Comment Style

## Activation Contract
<!-- ES: Método de comunicación transversal: cualquier rol que escriba un comentario que un humano leerá. -->
<!-- EN: Cross-cutting communication method for any RMV role writing a human-facing comment. -->
Usa esta guía cuando cualquier rol del harness escriba feedback de PR, respuesta a issue, nota de review o mensaje async. La referencian `rmv-code-review`, `rmv-vcs`, `rmv-orchestrator` (y cualquier rol que le hable a un humano).

## Voice Rules / Reglas de voz
| Regla | Requisito |
|-------|-----------|
| Útil primero | Empieza por el punto accionable. No recapitules todo el PR antes del feedback. |
| Cálido y directo | Suena como un compañero que piensa, no como un bot corporativo. |
| Corto | 1 a 3 párrafos cortos o una lista puntual y apretada. |
| Explica el porqué | Da la razón técnica al pedir un cambio. |
| Sin pile-ons | Comenta el punto de mayor valor, no cada preferencia mínima. |
| Idioma del proyecto | **Default: español colombiano neutro** (tuteo/ustedeo: "agrega", "fíjate", "listo", "con gusto"). **NUNCA voceo rioplatense** ("vos", "tenés", "dale", "che"). La ÚNICA alternativa es **inglés de EE.UU.**, y SOLO si se declaró explícitamente al inicio del proyecto (ver Charter, `project.language`). Sin declaración → todo va en español colombiano. Regla dura. |
| Sin em dashes | Usa comas, puntos o paréntesis. |

## Fórmula del comentario / Comment formula
```text
<Observación o pedido directo>

<Por qué importa, solo si hace falta>

<Próxima acción concreta>
```

## Ejemplos / Examples (español colombiano)

### Pedir un cambio / Request change
```markdown
Muy bueno el enfoque. Aquí yo separaría este cambio en otro commit, porque mezcla la validación con el wiring de la UI.

Eso le baja carga al revisor y hace más claro el rollback si falla la integración.
```

### Aprobar con nota / Approve with a note
```markdown
Va bien encaminado y el alcance se entiende rápido.

Queda aprobado. Para el próximo PR, agrega el enlace al anterior y al siguiente, así la cadena queda navegable.
```

### Pedir división / Ask for split
```markdown
Este PR supera el presupuesto de 400 líneas cambiadas, así que hay que dividirlo o justificar `size:exception`.

Mi sugerencia: primero foundation y tests, después integración, después docs. Así cada revisión tiene inicio y fin claros.
```

## Comandos / Commands
```bash
# ES: inspecciona el PR antes de escribir el feedback. EN: inspect the PR before feedback.
gh pr view <PR> --json title,body,additions,deletions,changedFiles
```

## References
- CLAUDE.md (global) — regla dura de español colombiano; esta skill la honra, no la duplica.
