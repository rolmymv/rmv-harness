# Auditoría: Superpowers vs Harness RMV

<!--
ES: Auditoría comparativa del plugin superpowers contra las skills rmv-* del harness.
EN: Comparative audit of the superpowers plugin against the harness rmv-* skills.
-->

- **Fecha / Date:** 2026-07-16
- **Auditor:** rmv-harness-audit (solo diagnóstico / diagnosis only)
- **Alcance / Scope:** plugin `superpowers@claude-plugins-official` v6.1.1 vs 20 skills `rmv-*` + misterio `docs/superpowers/`

---

## 1. Resolución del misterio: `docs/superpowers/`

**Origen identificado con evidencia.** La carpeta contiene UN solo archivo:

```
docs/superpowers/specs/2026-06-01-harness-v0.3.0-ux-data-mcp-design.md
```

- Es el **design doc del propio harness v0.3.0** (UI/UX, data, MCP externos) — contenido 100% RMV, aprobado por el usuario el 2026-06-01.
- Fue creado por el commit `d276505` ("feat(harness): add platform policies, wireframe gate and external MCP wiring").
- La ruta la dictó la skill `superpowers:brainstorming`, cuya convención hard-codeada es escribir specs en `docs/superpowers/specs/` y planes en `docs/superpowers/plans/` (verificado en su SKILL.md).

**Conclusión:** NO es contenido ajeno. Es un artefacto de diseño del harness que la sesión de junio guardó donde superpowers manda, en vez de la ruta canónica del harness `docs/sdd/`. Hoy los designs viven en `docs/sdd/{change}/design.md` (política hybrid). El documento es histórico y valioso; la UBICACIÓN es la anomalía.

**Recomendación (no aplicada):** mover el archivo a `docs/sdd/harness-v0.3.0/design.md` y eliminar `docs/superpowers/` para que no vuelva a sugerir esa ruta como convención del repo.

---

## 2. Inventario del plugin superpowers (14 skills)

Instalado como **plugin de usuario** en `~/.claude/plugins/cache/claude-plugins-official/superpowers/6.1.1/` — NO vive en `~/.claude/skills/`, por eso ninguna auditoría anterior lo listó. Además inyecta un hook `SessionStart` que carga `using-superpowers` en TODAS las sesiones con directiva agresiva ("if 1% chance a skill applies, you MUST invoke it").

| # | Skill superpowers | Qué hace |
|---|---|---|
| 1 | using-superpowers | Meta: obliga a chequear skills antes de responder (hook SessionStart) |
| 2 | brainstorming | Explora intención/requisitos antes de implementar; escribe spec en `docs/superpowers/specs/` |
| 3 | writing-plans | Plan de implementación paso a paso en `docs/superpowers/plans/` |
| 4 | executing-plans | Ejecuta un plan escrito con checkpoints de revisión |
| 5 | subagent-driven-development | Ejecuta plan con subagentes en la sesión actual |
| 6 | dispatching-parallel-agents | Lanza agentes paralelos para tareas independientes |
| 7 | test-driven-development | TDD estricto red-green-refactor |
| 8 | systematic-debugging | Diagnóstico de raíz antes de proponer fixes |
| 9 | requesting-code-review | Pide code review al completar trabajo |
| 10 | receiving-code-review | Rigor al recibir feedback de review |
| 11 | verification-before-completion | Evidencia antes de declarar "listo" |
| 12 | finishing-a-development-branch | Opciones merge/PR/cleanup al terminar branch |
| 13 | using-git-worktrees | Aislamiento de workspace con worktrees |
| 14 | writing-skills | Crear/editar/verificar skills |

---

## 3. Tabla de solapamientos superpowers ↔ rmv-*

| Superpowers | Skill/mecanismo RMV que choca | Severidad | Análisis |
|---|---|---|---|
| brainstorming | `rmv-requirements` + fases Explore/Propose del ciclo SDD | **Alta** | Mismo trigger space ("let's build X"). Superpowers ordena brainstorming ANTES que todo → compite con el disparador de `rmv-orchestrator`. Ya causó el artefacto `docs/superpowers/specs/`. |
| writing-plans / executing-plans | Fases Spec→Design→Tasks del SDD + artefactos en `docs/sdd/` | **Alta** | Dos sistemas de planificación con rutas de artefactos distintas (`docs/superpowers/plans/` vs `docs/sdd/{change}/tasks.md`). Divergencia doc↔artefacto garantizada. |
| subagent-driven-development / dispatching-parallel-agents | `rmv-orchestrator` (broker de memoria, ruteo por `rmv.models.yaml`, paralelismo por tandas) | **Alta** | Superpowers despacha subagentes SIN pasar por el memory broker ni el router → viola la regla dura "subagentes nunca leen el store; solo su rebanada". |
| test-driven-development | `rmv-testing` + `rmv-developer` (TDD obligatorio en Apply) | **Media** | Filosofía idéntica (red-green-refactor). No contradice, pero duplica y el hook lo dispara fuera del ciclo SDD. |
| requesting/receiving-code-review | `rmv-code-review` + escalación `rmv-judgment-day` | **Media** | Superpowers usa su propio flujo de review con subagentes genéricos; el harness tiene rol, gate y ruteo de modelo definidos. |
| finishing-a-development-branch | `rmv-vcs` (autoridad git única del harness) | **Alta** | Choca de frente con la regla dura "toda operación git la ejecuta rmv-vcs". Superpowers presenta menú merge/PR/cleanup por su cuenta. |
| using-git-worktrees | `rmv-vcs` | Media | Técnica útil, pero decisiones de branch/aislamiento pertenecen a rmv-vcs. |
| verification-before-completion | Gates DevSecOps + `rmv-qa`/`rmv-uat` (Verify) | **Baja** | Principio compatible ("evidencia antes de declarar listo") — el harness ya lo institucionaliza como gates. Redundante, no dañino. |
| systematic-debugging | — (sin equivalente rmv) | **Baja** | NO hay skill rmv de debugging metódico. Único candidato real a absorción. |
| writing-skills | skill-creator oficial + convención de skills en CLAUDE.md + `rmv-skill-registry` | **Media** | Tres fuentes de verdad para crear skills. Ya se decidió (PR #8): skill-creator oficial fabrica, CLAUDE.md manda. writing-skills es la tercera voz sobrante. |
| using-superpowers (hook SessionStart) | Disparador de `rmv-orchestrator` en CLAUDE.md global | **Alta** | El hook inyecta en CADA sesión una directiva imperativa que compite en precedencia con el orquestador. Es la raíz de que superpowers "se meta" en el flujo del harness. |
| brainstorming (pre-plan-mode) | — | (cubierta arriba) | |

---

## 4. Diferencia estructural clave vs caso Gentleman

| | Gentleman | Superpowers |
|---|---|---|
| Instalación | Skills sueltas en `~/.claude/skills/` | Plugin oficial Anthropic en `~/.claude/plugins/` |
| Remoción | Borrar carpetas (hecho) | `claude plugin uninstall superpowers` (o `/plugin`) |
| Naturaleza | Roles/pipelines de otro autor | **Metodología de proceso** transversal (no roles) |
| Hook de sesión | No | Sí — SessionStart agresivo en TODA sesión |
| Contenido único valioso | judgment-day, comment-writer, etc. (ya absorbidos) | `systematic-debugging` (sin equivalente rmv) |

**Punto crítico:** superpowers no es "otro roster de roles" como Gentleman — es un **sistema operativo de proceso** paralelo al ciclo SDD. Dos sistemas de proceso simultáneos = conflictos de precedencia en cada sesión de desarrollo del harness.

---

## 5. Divergencias doc↔config detectadas

1. `docs/superpowers/specs/*.md` — artefacto fuera de la ruta canónica `docs/sdd/` (política hybrid). Evidencia: sección 1.
2. El hook SessionStart de superpowers no está documentado en `HARNESS.md` ni en el CLAUDE.md del proyecto, pero afecta TODAS las sesiones del harness. Comportamiento no gobernado.
3. Ninguna skill superpowers tiene binding en `rmv.models.yaml` ni slice en `rmv.memory-map.yaml` — correcto (no son roles), pero confirma que operan FUERA del gobierno del harness.

---

## 6. Acciones sugeridas (priorizadas — NINGUNA aplicada)

| # | Acción | Prioridad | Justificación |
|---|---|---|---|
| 1 | Decidir el destino del plugin: desinstalar vs convivencia acotada | **Alta** | Es la decisión madre. Como metodología compite con el SDD; como caja de técnicas, casi todo ya existe en rmv-*. |
| 2 | Si se retira: absorber `systematic-debugging` en una skill rmv (candidata: `rmv-developer` reference o nueva `rmv-debugging`) | Alta | Único contenido sin equivalente rmv. Mismo patrón de absorción que Gentleman. |
| 3 | Mover `docs/superpowers/specs/2026-06-01-*.md` → `docs/sdd/` y borrar la carpeta | Media | Restaura la ruta canónica de artefactos. |
| 4 | Si se conserva: documentar en CLAUDE.md la precedencia explícita (SDD manda; superpowers solo fuera del ciclo) | Media | Sin esto, el hook SessionStart seguirá compitiendo con el orquestador. |
| 5 | Evaluar rescate de principios puntuales: `verification-before-completion` como refuerzo textual de los gates Verify | Baja | Redundante pero barato de citar en `rmv-qa`/`rmv-uat`. |

---

*Reporte de diagnóstico. Ninguna skill, config ni gate fue modificado.*
