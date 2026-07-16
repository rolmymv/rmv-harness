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

### 🟡 Medio — testing

| Skills | Qué hacen | Problema |
|---|---|---|
| `rmv-testing` **vs.** `go-testing` | Estrategia/cobertura de pruebas | `rmv-testing` es el ROL del harness (plan de pruebas, unit/integration/e2e, hacer cumplir TDD). `go-testing` es un MÉTODO específico de Go (teatest de Bubbletea, golden files, patrones de `go test`). |

- **✅ RESUELTO (2026-07-16).** Se separaron dos capas de `go-testing`: (1) los **principios universales** de diseño de tests (parametrizar casos, probar comportamiento, aislar entorno, unit vs integration, snapshots deterministas, mock en bordes) se destilaron en `rmv-testing` v2.0 como método **agnóstico de stack**; (2) la **sintaxis específica por lenguaje NO se pre-escribe** (evita crear un archivo por stack: Go/Python/ABAP/React…). En su lugar, `rmv-testing` resuelve la sintaxis por una **jerarquía escalonada**: 1º imitar los tests existentes del proyecto, 2º conocimiento del modelo, 3º Context7 MCP solo para stacks nicho/versiones puntuales (tope free 1.000 llamadas/mes → acelerador, no fuente por defecto), 4º doc oficial vía WebFetch (sin límite). `go-testing` se retira del global al final SIN dejar receta Go pre-escrita.

### 🟢 Bajo — comentarios de colaboración

| Skills | Qué hacen | Problema |
|---|---|---|
| `comment-writer` **vs.** `rmv-vcs` / `rmv-code-review` | Redacción de comentarios de PR/review/issue | `comment-writer` da el MÉTODO para escribir comentarios cálidos y directos (feedback de PR, respuestas de issue). Ningún rol RMV lo cubre hoy explícitamente. |

- **✅ RESUELTO (2026-07-16).** Se creó la skill transversal **`rmv-comment-style`** (método de comunicación humano: útil-primero, cálido-directo, fórmula observación→porqué→acción, ejemplos). La referencian `rmv-code-review`, `rmv-vcs` y `rmv-orchestrator` (los roles que le hablan a humanos). **Corrección crítica:** el `comment-writer` original imponía **voceo rioplatense** (`podés`, `tenés`, `dale`) — que el CLAUDE.md global PROHÍBE como regla dura. `rmv-comment-style` REEMPLAZA esa regla por **español colombiano neutro** y reescribe todos los ejemplos en ese registro. `comment-writer` se retira del global al final.

### 🟡 Medio — creación de issues / requerimientos

| Skills | Qué hacen | Problema |
|---|---|---|
| `issue-creation` **vs.** `rmv-backlog` / `rmv-requirements` | Crear issues/reportes de bug/features | `issue-creation` trae el flujo issue-first de Gentleman (labels, `status:approved`, plantillas de GitHub). `rmv-backlog` prioriza el backlog; `rmv-requirements` escribe specs. |

- **✅ RESUELTO (2026-07-16).** `issue-creation` era ~90% pipeline de Gentleman (templates `.github/ISSUE_TEMPLATE`, labels `status:needs-review`/`status:approved`, links a su repo) y ~10% estructura útil. Se **destiló SOLO la estructura universal** de reportes (bug: descripción→pasos→esperado/actual→entorno; feature: problema→solución→alternativas) en `rmv-requirements` v2.0 (Decision Gates + `references/rmv-issue-structure.md`, agnóstica de herramienta). Se **descartó todo el pipeline ajeno**: el harness NO usa flujo issue-first ni labels externos — la aprobación va por el **gate de doble aprobación** (Tech Lead + Cliente), que es superior. `issue-creation` se retira del global al final.

### 🟡 Medio — creación / registro de skills

| Skills | Qué hacen | Problema |
|---|---|---|
| `skill-creator` **vs.** `skill-registry` | Crear skills vs. mantener el registro del proyecto | Infraestructura (fabrican/catalogan skills), no roles. `skill-creator` de Gentleman competía con la **oficial de Anthropic** (ya instalada, más potente). `skill-registry` no tiene equivalente oficial. |

- **✅ RESUELTO (2026-07-16).**
  - **`skill-creator`:** se adoptó la **oficial de Anthropic** (`skill-creator@claude-plugins-official`, ya instalada — toolkit con scripts de validación/eval, agentes, benchmarking; muy superior al `SKILL.md` de Gentleman). Se **borró** `~/.claude/skills/skill-creator` (Gentleman) del global. Las reglas de creación propias (author RMV, prefijo `rmv-`, hard max 1000 tokens, idioma del Charter, sin origen externo) se movieron al **CLAUDE.md del proyecto** como convención — así aplican con cualquier creator, no atadas a una skill de terceros.
  - **`skill-registry`:** NO existe equivalente oficial (revisados los 33 plugins del marketplace). Es infraestructura clave del **memory broker** (compact rules pre-digeridas que `rmv-orchestrator` inyecta a subagentes). Se adoptó como **`rmv-skill-registry`** propia (author RMV, versionada) + su protocolo `references/rmv-skill-resolver.md` (adaptado: `rmv-orchestrator`/`rmv-judgment-day`, sin menciones externas). `skill-creator`/`skill-registry` de Gentleman se retiran del global.

### 🟢 Bajo — innovación / ideas / procesos (RMV no-harness)

| Skills | Qué hacen | Solapamiento |
|---|---|---|
| `get-ideas` · `redisenador-procesos-ia` · `pyramid-innovation` | Extraer ideas de entrevistas · rediseñar procesos con IA · (innovación Pyramid) | Comparten dominio "innovación/procesos" pero triggers distintos. |

- **Dato duro:** `pyramid-innovation` **no tiene `SKILL.md`** (solo `Pyramid-Innovation.md`), por eso NO aparece como skill activa y NO dispara. Está **muerta** en el sistema de skills.
- **Recomendación:** decidir si `pyramid-innovation` se **revive** (agregarle `SKILL.md` con frontmatter válido) o se **archiva**. Hoy ocupa espacio sin funcionar.

## 3. Hallazgo fuera de skills (config del harness)

> **Inconsistencia doc ↔ config.** `~/.claude/rmv/HARNESS.md` rutea los roles por un campo **`execution_mode`** (`llm-pure` / `executor`), pero `~/.claude/rmv/rmv.config/rmv.models.yaml` **no tiene ese campo** — solo declara `provider`. El orquestador no puede rutear por `execution_mode` porque no existe en la config. **Acción sugerida:** añadir `execution_mode` a cada rol en `rmv.models.yaml`, o corregir el HARNESS.md para rutear por `provider`. (Se detalla en el reporte de flujo.)

## 4. Backlog de absorción (objetivo: global 100% RMV)

> **Objetivo rector.** La depuración es un proceso de ABSORCIÓN: cada skill externa (Gentleman)
> se compara, su valor se destila en las `rmv-*`, y la externa se retira del global al FINAL.
> El global debe quedar solo con skills RMV (`pyramid-brand` se conserva como brand pack intercambiable).

| Skill externa | → se absorbe en | Estado |
|---|---|---|
| `judgment-day` | `rmv-judgment-day` (nueva) | ✅ RESUELTO |
| `cognitive-doc-design` | `rmv-documentation` v2.0 | ✅ RESUELTO |
| `branch-pr` + `chained-pr` + `work-unit-commits` | `rmv-vcs` v2.0 | ✅ RESUELTO (borradas del global) |
| `go-testing` | `rmv-testing` v2.0 | ✅ RESUELTO |
| `comment-writer` | `rmv-comment-style` (nueva, transversal) | ✅ RESUELTO |
| `issue-creation` | `rmv-requirements` v2.0 (estructura) | ✅ RESUELTO |
| `skill-creator` | oficial de Anthropic (adoptada) | ✅ RESUELTO |
| `skill-registry` | `rmv-skill-registry` (nueva, propia) | ✅ RESUELTO |
| `pyramid-innovation` (rota, sin SKILL.md) | — | 🔒 INTOCABLE (otro proyecto la usa; decisión externa a esta depuración) |

## 5. Otros hallazgos aplicados

| Estado | Acción | Sobre |
|---|---|---|
| ✅ RESUELTO | `execution_mode` implementado end-to-end (config + router + tests) | Config |
| 🔒 INTOCABLE | `pyramid-innovation` la usa otro proyecto — no se toca | Innovación |
| ✅ RESUELTO | Retiro final del global completado (ver §6) | Global RMV-only |

## 6. ✅ RETIRO FINAL COMPLETADO (2026-07-16) — objetivo cumplido

Tras el merge del PR #8 y la sincronización proyecto→global, se retiraron del global las
externas ya absorbidas: `cognitive-doc-design`, `judgment-day`, `comment-writer`,
`issue-creation`, `go-testing`, `skill-registry`, y la infraestructura huérfana `_shared/`
(su `skill-resolver` ya vive en `rmv-skill-registry/references/rmv-skill-resolver.md`; el
resto era de la era `sdd-*` legacy que este harness descarta). Previamente se habían
retirado `branch-pr`, `chained-pr`, `work-unit-commits` y `skill-creator` (reemplazada por
la oficial de Anthropic, plugin `skill-creator@claude-plugins-official`).

**Estado final del global `~/.claude/skills/` (26 carpetas, cero Gentleman):**
- 23 skills `rmv-*` del harness (inglés, hard rules parseables, author RMV).
- 3 RMV no-harness: `get-ideas`, `pyramid-brand` (brand pack intercambiable), `redisenador-procesos-ia`.
- `pyramid-innovation` (intocable — otro proyecto).

> Verificado: pre-check de que cada externa tenía su destino `rmv-*` vivo ANTES de borrar;
> post-check de cero `author: gentleman-programming` restante en el global.

> **Nota de traza.** Las resoluciones se desarrollan en el PROYECTO (rama + PR), se prueban, y
> se instalan al global vía `install.ps1`. Ver detalle por sección arriba.
