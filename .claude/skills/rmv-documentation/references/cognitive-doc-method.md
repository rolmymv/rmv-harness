<!--
ES: Método de diseño de docs de baja carga cognitiva. Destilado de cognitive-doc-design
    (gentleman-programming) hacia el rol rmv-documentation del harness.
EN: Low-cognitive-load doc design method. Distilled from cognitive-doc-design into the
    rmv-documentation harness role.
-->

# Método cognitivo de documentación — detalle

## Patrones / Patterns
| Patrón | Regla |
|--------|-------|
| Lead with the answer | La decisión, acción o resultado PRIMERO. El contexto después. |
| Progressive disclosure | Happy path primero; luego detalles, edge cases y referencias. |
| Chunking | Agrupá info relacionada en secciones chicas. Listas planas cortas. |
| Signposting | Headings, labels, callouts y resúmenes para que el lector sepa dónde está. |
| Recognition over recall | Tablas, checklists, ejemplos y plantillas antes que prosa que hay que recordar. |
| Review empathy | Diseñá para que el revisor verifique la intención sin reconstruir toda la historia. |

## Forma por defecto / Default shape
ES: Usá esta estructura salvo que el repo ya tenga una plantilla más fuerte (ej. plantillas del Client Pack).
```markdown
# <Título orientado a resultado>

<Un párrafo: qué cambió, a quién ayuda y por qué importa.>

## Ruta rápida / Quick path
1. <Primera acción>
2. <Segunda acción>
3. <Verificación o resultado esperado>

## Detalles / Details
| Tema | Decisión |
|------|----------|
| <área> | <explicación concisa> |

## Checklist
- [ ] <El lector puede confirmar esto>
- [ ] <El lector puede confirmar aquello>

## Próximo paso / Next step
<Link o acción que continúa el flujo.>
```

## Docs de PR y review / PR and review docs
ES: Para reducir fatiga del revisor, hacé explícita la ruta de revisión:
- Indicá qué revisar primero.
- Indicá qué queda intencionalmente fuera de alcance.
- Enlazá el PR previo y el siguiente cuando el trabajo está encadenado (ver `rmv-vcs`).
- Cada sección enfocada en UNA decisión o unidad de trabajo.
- Usá checklists para criterios de aceptación y verificación.

## Comandos útiles / Useful commands
```bash
git diff --name-only -- '*.md'                    # ES: docs .md tocados en la rama
gh pr view <PR> --json additions,deletions,changedFiles  # ES: carga cognitiva del PR
```
