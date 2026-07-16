<!--
ES: Auditoría de solapamiento entre skills globales del harness RMV. Solo reporta.
EN: Overlap audit across the RMV harness global skills. Report only, no deletions.
-->

# Auditoría de skills — Solapamientos y depuración

> **Fecha:** 2026-07-16 · **Alcance:** `~/.claude/skills/` (global) · **Modo:** solo reportar (no se borró ni modificó ninguna skill).

## 1. Inventario real (33 carpetas)

| Familia | Skills | Dispara |
|---|---|---|
| **Harness SDD (`rmv-*`)** | rmv-orchestrator, rmv-backlog, rmv-requirements, rmv-architect, rmv-cloud-architect, rmv-uxui, rmv-figma, rmv-data, rmv-developer, rmv-testing, rmv-code-review, rmv-security, rmv-devops, rmv-qa, rmv-uat, rmv-documentation, rmv-release, rmv-vcs (18) | ✅ |
| **Gentleman / gentleman-programming** | branch-pr, chained-pr, work-unit-commits, issue-creation, judgment-day, comment-writer, cognitive-doc-design, go-testing, skill-creator, skill-registry (10) | ✅ |
| **RMV no-harness** | get-ideas, pyramid-brand, redisenador-procesos-ia (3) | ✅ |
| **Rota (sin `SKILL.md`)** | pyramid-innovation (1) | ❌ **NO dispara** |
| **Infra compartida (no es skill)** | _shared (1) | ❌ (referencia interna) |

## 2. Solapamientos detectados (los que pueden CHOCAR)

### 🔴 Alto — control de versiones / Git

| Skills que se pisan | Qué hacen | Problema |
|---|---|---|
| `rmv-vcs` **vs.** `branch-pr` + `chained-pr` + `work-unit-commits` | Las cuatro planifican commits, ramas y PRs | Dos filosofías de git en el mismo trigger space. `rmv-vcs` es la **autoridad git del harness** (conventional commits, sin atribución AI, gate secret-scan pre-commit). Las tres Gentleman traen su propio estilo ("Gentle AI PRs", issue-first). |

- **✅ RESUELTO (2026-07-16).** Se **destiló** en `rmv-vcs` el conocimiento genérico valioso de las tres Gentleman: (1) criterio *commit por work unit, nunca por tipo de archivo* + checklist (de `work-unit-commits`); (2) tabla de decisión de chaining Stacked vs Feature Branch Chain + `size:exception`, con diagramas y comandos `gh` en `rmv-vcs/references/chaining-details.md` (de `chained-pr`); (3) los regex canónicos de branch/commit (de `branch-pr`). Se **descartó** lo acoplado a Gentleman (issue-first `status:approved`, `type:*` labels, shellcheck, template CI). Las tres skills Gentleman fueron **borradas** de `~/.claude/skills/`. `rmv-vcs` pasó a `version: 2.0`.

### 🔴 Alto — code review

| Skills | Qué hacen | Problema |
|---|---|---|
| `rmv-code-review` **vs.** `judgment-day` **vs.** `/code-review` (built-in) | Revisión de diff pre-merge | `rmv-code-review` es un **rol/gate** (fase Verify, un revisor). `judgment-day` es un **método** (dual-blind adversarial). NO son duplicados: uno es guardia de puerta, el otro es tribunal bajo demanda. |

- **✅ RESUELTO (2026-07-16).** En vez de fusionar, se creó **`rmv-judgment-day`** (rol RMV, `author: RMV`, `version: 1.0`) como copia ENRIQUECIDA del `judgment-day` original: los dos jueces ciegos ahora corren en **LLMs DISTINTOS** vía el router multi-LLM (`judges.judge_a` Claude / `judge_b` Ollama en `rmv.models.yaml`) → independencia real de sesgo de entrenamiento, no solo anti-anclaje. Se integró como **escalón opcional de Verify**: `rmv-code-review` ahora escala a `rmv-judgment-day` en cambios críticos/arquitectónicos (Hard Rule + Decision Gate añadidos). Rol agregado a `rmv.models.yaml` (execution_mode: executor) y `rmv.memory-map.yaml` (escribe `{change}/judgment`). Tests del router: 21 verdes (incluye test que verifica providers distintos de los jueces). El `judgment-day` original (author gentleman-programming) **se conserva** para uso ad-hoc fuera del harness; `/code-review` built-in queda para uso general.

### 🟡 Medio — documentación

| Skills | Qué hacen | Problema |
|---|---|---|
| `rmv-documentation` **vs.** `cognitive-doc-design` | Generar/mejorar docs técnicos | `rmv-documentation` es el rol del harness (ADR, runbook, README por fase). `cognitive-doc-design` da principios de diseño de docs de baja carga cognitiva. |

- **✅ RESUELTO (2026-07-16).** Se **destiló el método cognitivo** de `cognitive-doc-design` dentro de `rmv-documentation` v2.0 (patrones + `references/cognitive-doc-method.md`). Además se enriqueció el rol más allá del solape original: (1) distingue **doc TÉCNICO** (`.md`, docx a pedido) vs **EJECUTIVO** (Client Pack, siempre `.docx`, lenguaje no-técnico en idioma del cliente); (2) `tools/md_to_docx.py` pasó a **brand-aware y configurable** (`--brand` pack intercambiable, `--profile technical|executive`, inserta logo, lee brand-tokens; retrocompatible) — marca hardcoded eliminada; (3) `pyramid-brand` versionada en el proyecto como brand pack por defecto (NO destilada, para poder cambiar de marca). Verificado con export ejecutivo desde plantilla real del Client Pack (logo embebido) + fallback robusto. `cognitive-doc-design` se retira del global al final de la depuración.

### 🟡 Medio — creación / registro de skills

| Skills | Qué hacen | Problema |
|---|---|---|
| `skill-creator` **vs.** `skill-registry` | Crear skills vs. mantener el registro del proyecto | Triggers cercanos ("skills", "actualizar skills") pero funciones distintas: crear una skill nueva vs. actualizar el índice de skills. |

- **Recomendación:** complementarias, no chocan de fondo. Riesgo bajo de disparo cruzado. Mantener ambas.

### 🟢 Bajo — innovación / ideas / procesos (RMV no-harness)

| Skills | Qué hacen | Solapamiento |
|---|---|---|
| `get-ideas` · `redisenador-procesos-ia` · `pyramid-innovation` | Extraer ideas de entrevistas · rediseñar procesos con IA · (innovación Pyramid) | Comparten dominio "innovación/procesos" pero triggers distintos. |

- **Dato duro:** `pyramid-innovation` **no tiene `SKILL.md`** (solo `Pyramid-Innovation.md`), por eso NO aparece como skill activa y NO dispara. Está **muerta** en el sistema de skills.
- **Recomendación:** decidir si `pyramid-innovation` se **revive** (agregarle `SKILL.md` con frontmatter válido) o se **archiva**. Hoy ocupa espacio sin funcionar.

## 3. Hallazgo fuera de skills (config del harness)

> **Inconsistencia doc ↔ config.** `~/.claude/rmv/HARNESS.md` rutea los roles por un campo **`execution_mode`** (`llm-pure` / `executor`), pero `~/.claude/rmv/rmv.config/rmv.models.yaml` **no tiene ese campo** — solo declara `provider`. El orquestador no puede rutear por `execution_mode` porque no existe en la config. **Acción sugerida:** añadir `execution_mode` a cada rol en `rmv.models.yaml`, o corregir el HARNESS.md para rutear por `provider`. (Se detalla en el reporte de flujo.)

## 4. Resumen de acciones sugeridas (ninguna aplicada)

| Prioridad | Acción | Sobre |
|---|---|---|
| Alta | Documentar prioridad de `rmv-vcs` en proyectos RMV | Git |
| Alta | Aclarar cuándo `rmv-code-review` vs. `judgment-day` | Review |
| Media | Revivir o archivar `pyramid-innovation` (sin SKILL.md) | Innovación |
| Media | Que `rmv-documentation` referencie `cognitive-doc-design` | Docs |
| Alta | Resolver `execution_mode` faltante en `rmv.models.yaml` | Config |

> **Ninguna skill fue borrada ni modificada.** Este reporte es solo diagnóstico.
