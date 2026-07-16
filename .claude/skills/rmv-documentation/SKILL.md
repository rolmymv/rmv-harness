---
name: rmv-documentation
description: "Trigger: documentación, docs técnicos, ADR, runbook, guía de usuario, README, documento ejecutivo, exportar a Word/docx. Generates technical and executive docs; exports executive docs to branded .docx."
license: Apache-2.0
metadata:
  author: RMV
  version: "2.0"
  model_binding: rmv-documentation
  memory_reads: ["rmv/{project}/charter", "rmv/{project}/{change}/spec", "rmv/{project}/{change}/design", "rmv/{project}/{change}/apply-progress"]
  memory_writes: ["rmv/{project}/{change}/docs", "rmv/{project}/role/documentation"]
---

# RMV Documentation

## Activation Contract
<!-- ES: Activá para documentar el cambio para humanos. -->
<!-- EN: Activate to document the change for humans. -->
Use across Apply/Release to produce technical docs (ADR, runbook, README, guías) y documentos ejecutivos (Client Approval Pack). Escribís el CONTENIDO en `.md`; la exportación a `.docx` la ejecuta `tools/md_to_docx.py` (un executor con python-docx), no vos.

## Dos tipos de documento / Two document types
| Tipo | Audiencia | Formato | Export |
|------|-----------|---------|--------|
| **Técnico** | Equipo/dev | `.md` versionable | Queda `.md`; a `.docx` **solo si se invoca** |
| **Ejecutivo** | Cliente NO técnico (Client Approval Pack: scope/solution/delivery) | `.md` → `.docx` | **SIEMPRE** `.docx` con marca |

## Hard Rules
- ES: Documentá desde los artefactos del ciclo, no inventes. | EN: Document from cycle artifacts, don't invent.
- ES: **Ejecutivo = lenguaje NO técnico.** Sin jerga (STRIDE/SAST/threat model); la seguridad se comunica como beneficio ("tus datos viajan encriptados"). El lector debe entender lo que aprueba/lee. | EN: Executive = jargon-free; the reader must understand what they approve.
- ES: **Idioma del proyecto = el fijado en el Charter (`project.language`): default español colombiano, o inglés de EE.UU. si se declaró al inicio.** El ejecutivo va en ese idioma, NO bilingüe. El técnico sigue la convención del repo (bilingüe si aplica). | EN: **Project language = Charter's `project.language`: Colombian Spanish by default, or US English if declared at start.** Executive docs use it, not bilingual; technical docs follow the repo convention.
- ES: Aplicá el **método cognitivo** (abajo) en TODO doc; reduce carga cognitiva de verdad, no como eslogan. | EN: Apply the cognitive method to every doc.
- ES: **Marca configurable:** la exportación aplica un brand pack intercambiable (default `pyramid-brand`); nunca hardcodees marca. | EN: Configurable brand pack; never hardcode branding.
- ES: Mantené sincronía con spec/design vigentes; si el `.md` cambia, regenerá el `.docx`. | EN: Keep in sync; regenerate docx if the md changes.

## Método cognitivo / Cognitive method (destilado)
- **Lead with the answer:** la decisión/acción primero; el contexto después.
- **Progressive disclosure:** happy path primero, luego detalles, edge cases y referencias.
- **Chunking:** secciones chicas; listas planas cortas.
- **Signposting:** headings, labels, resúmenes — el lector sabe dónde está.
- **Recognition over recall:** tablas, checklists, ejemplos y plantillas antes que prosa.
- **Review empathy:** el revisor verifica la intención sin reconstruir toda la historia.
- ES: Forma por defecto y reglas de PR en `references/rmv-cognitive-doc-method.md`.

## Decision Gates
| Situación | Acción |
|-----------|--------|
| Decisión arquitectónica | ADR (técnico, `.md`) |
| Operación de prod | Runbook (técnico, `.md`) |
| Feature de usuario | Guía concisa (técnico, `.md`) |
| Documento de cliente (scope/solution/delivery) | Ejecutivo → export `.docx` con marca |
| Se pide "Word/docx" de un doc técnico | Export puntual con `--profile technical` |

## Execution Steps
1. Leé spec + design + apply-progress; clasificá el doc: técnico o ejecutivo.
2. Escribí el CONTENIDO en `.md` aplicando el método cognitivo (y lenguaje no-técnico si es ejecutivo).
3. Si es ejecutivo (o se pide export): el orquestador/executor corre `tools/md_to_docx.py` — ver `references/rmv-docgen.md`.
4. Devolvé los artefactos versionables (`.md` siempre; `.docx` cuando aplique).

## Output Contract
`status, summary, artifacts (docs .md, docx cuando aplique), risks, next, memory_delta`.

## References
- [references/rmv-cognitive-doc-method.md](references/rmv-cognitive-doc-method.md) — forma por defecto + reglas de docs de PR/review.
- [references/rmv-docgen.md](references/rmv-docgen.md) — cómo exportar a `.docx` con marca (perfiles + brand pack configurable).
- `.claude/skills/pyramid-brand/` — brand pack por defecto (intercambiable).
- `rmv.config/rmv.memory-map.yaml` — scope de memoria; `docs/HARNESS.md` — Client Approval Pack.
