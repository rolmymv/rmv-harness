---
name: rmv-skill-registry
description: "Trigger: actualizar skills, skill registry, registro de skills, compact rules, resolver skills para subagentes, tras cambios de skills. Builds the harness skill registry with compact rules for the memory broker."
license: Apache-2.0
metadata:
  author: RMV
  version: "1.0"
---

# RMV Skill Registry

## Activation Contract
<!-- ES: Índice pre-masticado de skills para el memory broker del harness. -->
<!-- EN: Pre-digested skill index for the harness memory broker. -->
Corré esta skill tras instalar/quitar skills, al iniciar un proyecto, o cuando se pida actualizar el registro. Genera un catálogo con **compact rules** (5–15 líneas por skill) que `rmv-orchestrator` inyecta a cada subagente. Los subagentes NO leen el registry ni los `SKILL.md` — reciben su rebanada pre-resuelta en el prompt (mismo principio que el memory broker).

## Hard Rules
- ES: Escaneá `~/.claude/skills/` y `{proyecto}/.claude/skills/`; **saltá** `_shared` y esta misma skill. | EN: Scan global + project skills; skip `_shared` and self.
- ES: Deduplicá por nombre: la versión del proyecto gana sobre la global. | EN: Dedupe by name; project wins over global.
- ES: **Compact rules = solo lo accionable** ("hacé X", "nunca Y"), 5–15 líneas. Sin propósito, sin ejemplos largos, sin instalación. | EN: Compact rules = actionable only, 5–15 lines.
- ES: El registry se construye UNA vez (caro) y se lee barato en cada delegación. | EN: Built once, read cheaply per delegation.
- ES: Persistí SIEMPRE el `.md` versionable Y (si hay engram) `mem_save` con `topic_key: rmv-skill-registry`, `capture_prompt: false`. | EN: Always write the file AND save to engram.

## Decision Gates
| Situación | Acción |
|-----------|--------|
| Misma skill en global y proyecto | Quedate con la del proyecto (más específica) |
| SKILL.md > 200 líneas | Leé solo frontmatter + Hard Rules para las compact rules |
| >5 skills matchean un subagente | Quedate con las 5 más relevantes (código > tarea) |
| Sin skills/convenciones | Escribí un registry vacío (evita búsquedas inútiles) |

## Execution Steps
1. Escaneá los directorios de skills; extraé `name`, `description` (trigger) y generá las compact rules por skill.
2. Escaneá convenciones del proyecto (`CLAUDE.md`, `AGENTS.md`); incluí el índice y los paths que referencia.
3. Escribí el registry (tabla Trigger|Skill|Path + sección Compact Rules + Convenciones).
4. Persistí en `{proyecto}/docs/sdd/rmv-skill-registry.md` Y en engram (`topic_key: rmv-skill-registry`).
5. Devolvé el resumen (skills encontradas, convenciones, ubicación).

## Output Contract
`status, summary, artifacts (rmv-skill-registry.md), skills_found, conventions_found, next, memory_delta`.

## References
- [references/rmv-skill-resolver.md](references/rmv-skill-resolver.md) — protocolo por el que `rmv-orchestrator` inyecta compact rules a subagentes.
- `rmv.config/rmv.memory-map.yaml` — el registry es al catálogo de skills lo que el memory-map al store.
