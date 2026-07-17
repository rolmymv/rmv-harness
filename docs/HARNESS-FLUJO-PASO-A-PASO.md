<!--
ES: Flujo operativo del harness RMV paso a paso: fase, líder, precede/espera, skill, modelo, MCP.
EN: RMV harness step-by-step flow: phase, lead, precedes/waits, skill, model, MCP.
-->

# Harness RMV — Flujo de desarrollo paso a paso

> **Fecha:** 2026-07-17 · **Fuentes:** `~/.claude/rmv/HARNESS.md`, `rmv.config/rmv.models.yaml`, `rmv.config/rmv.memory-map.yaml`.
> **Ciclo SDD:** Explore → Propose → Spec → Design → Tasks → Apply → Verify → Release/Archive.
> Seguridad **shift-left**: `rmv-security` participa en cada fase.
> Debugging **reactivo**: `rmv-debugging` se activa ante cualquier bug, fallo de test o comportamiento inesperado en CUALQUIER fase, y exige causa raíz ANTES de proponer un fix (Iron Law + 4 fases).

## Cómo leer este documento

- **Precede / Espera** = dependencia de datos real, derivada del `memory-map` (qué `reads` necesita un rol antes de arrancar).
- **Modelo LLM** = binding actual en `rmv.models.yaml` (no el "sugerido" del roster, sino el configurado).
- Roles con `provider: claude` → se despachan con el **`Agent` tool** nativo. Roles no-Claude (ollama) → vía **MCP `rmv_invoke`** del router.

---

## Paso 0 — Orquestación (transversal, siempre activa)

| Campo | Valor |
|---|---|
| **Rol / Skill** | `rmv-orchestrator` |
| **Propósito** | Coordina el ciclo, delega, sintetiza (fan-out/fan-in), aplica gates DevSecOps, opera el gate de doble aprobación y es el **memory broker** (inyecta rebanadas, persiste deltas). |
| **Espera a** | Al humano (charter/objetivo). |
| **Precede a** | Todas las fases: lanza y recoge cada subagente. |
| **Modelo LLM** | **claude-opus-4-7** |
| **MCP** | `rmv-model-router` (`rmv_invoke`, `rmv_list_models`, `rmv_health`) · `mcp__notion__*` (espejo humano) · Nunca el conector de cuenta. |

---

## Paso 1 — Explore

| Campo | Valor |
|---|---|
| **Líder / Skill** | `rmv-requirements` |
| **Colaboradores (paralelo)** | `rmv-architect`, `rmv-security` |
| **Propósito** | Entender el problema y la superficie de riesgo. Produce `explore.md`. |
| **Espera a** | Charter (siempre inyectado) + backlog. |
| **Precede a** | Propose / Spec. |
| **Modelos** | rmv-requirements **claude-sonnet-4-6** · rmv-architect **claude-opus-4-7** · rmv-security **claude-opus-4-7** |
| **Gate DevSecOps** | Superficie de riesgo inicial. |
| **Invocación MCP** | **Notion** (best-effort) → `rmv-backlog` (Claude) **llama `mcp__notion__*` directamente** para asegurar la DB Kanban y registrar los slices. Sin token → `notion: skipped`, no bloquea. **Candidato a eliminación.** |

## Paso 2 — Propose

| Campo | Valor |
|---|---|
| **Líder / Skill** | `rmv-orchestrator` |
| **Colaboradores** | `rmv-architect`, `rmv-cloud-architect` |
| **Propósito** | Proponer enfoque(s) de solución. Produce `proposal`. |
| **Espera a** | `explore` (de Paso 1). |
| **Precede a** | Spec. |
| **Modelos** | architect **claude-opus-4-7** · cloud-architect **claude-opus-4-7** |
| **Gate** | — |

## Paso 3 — Spec

| Campo | Valor |
|---|---|
| **Líder / Skill** | `rmv-requirements` |
| **Colaboradores** | `rmv-qa` |
| **Propósito** | Convertir la intención en `spec.md` con criterios de aceptación (seguridad incluida como criterio). |
| **Espera a** | `explore` + `proposal`. |
| **Precede a** | Design. |
| **Modelos** | requirements **claude-sonnet-4-6** · qa **qwen2.5:14b (ollama)** → vía `rmv_invoke` |
| **Gate DevSecOps** | Seguridad como criterios + **Gate de Alcance**: doble aprobación (Tech Lead vía PR GitHub + Cliente vía Notion) sobre `scope.md`. **BLOQUEA** el paso a Design. |
| **Invocación MCP** | **Notion** → el **orquestador** llama `mcp__notion__*` para publicar `scope.md` y registrar la firma del cliente. Nota: lo que bloquea el gate es la **doble aprobación humana**, no Notion en sí; Notion es el canal (best-effort). Sin token → la firma se recoge por otra vía y `notion: skipped`. **Candidato a eliminación.** |

## Paso 4 — Design

| Campo | Valor |
|---|---|
| **Líderes / Skill** | `rmv-architect` + `rmv-cloud-architect` |
| **Colaboradores (paralelo)** | `rmv-security`, `rmv-devops`, `rmv-uxui`, `rmv-wireframe`, `rmv-data` |
| **Propósito** | Diseño técnico (`design.md`), threat model STRIDE, pipeline, stack greenfield, UX y datos. |
| **Espera a** | `spec` (aprobada en gate de Alcance). |
| **Precede a** | Tasks. |
| **Modelos** | architect / cloud-architect **claude-opus-4-7** · security **claude-opus-4-7** · devops **claude-sonnet-4-6** · uxui **claude-sonnet-4-6** · wireframe **claude-sonnet-4-6** · data **claude-sonnet-4-6** |
| **Gates DevSecOps** | Threat model (STRIDE) + pipeline + confirmación de stack greenfield (ADR) + cumplimiento de políticas de plataforma + **Gate de Solución** (doble aprobación sobre `solution.md`, absorbe la validación de wireframe). **BLOQUEA** el paso a Tasks. |
| **Wireframes** | `rmv-wireframe` (Claude-executed) **escribe HTML self-contained vía FS** (Execution Step 3) en `docs/sdd/{change}/wireframes/` y los enlaza desde `solution.md`. **No usa MCP externo.** Sin `ux-spec` → `not-executable`. La aprobación del cliente **BLOQUEA** el gate de Solución en apps con UI. · **Notion** (best-effort) → el **orquestador** llama `mcp__notion__*` para adjuntar las rutas de los wireframes al card del slice y publicar la firma del cliente. Sin token → `notion: skipped`, no bloquea. |

> **Apps sin UI** (CLI, librería, batch): la fase UI/UX (`rmv-uxui` + `rmv-wireframe`) se **OMITE** vía waiver documentado.

## Paso 5 — Tasks

| Campo | Valor |
|---|---|
| **Líder / Skill** | `rmv-orchestrator` |
| **Colaboradores** | `rmv-testing` |
| **Propósito** | Descomponer el diseño en tareas ejecutables; inyectar tareas de seguridad. |
| **Espera a** | `design` (aprobada en gate de Solución). |
| **Precede a** | Apply. |
| **Modelos** | testing **claude-sonnet-4-6** |
| **Gate** | Tareas de seguridad inyectadas. |
| **Invocación MCP** | **Notion** (best-effort) → el **orquestador** llama `mcp__notion__*` para crear un card por tarea (Status `To Do`, `Slice`) y guarda el page-id en `notion-refs.cards`. Sin token → `notion: skipped`. **Notion es candidato a eliminación** (ver nota al pie). |

## Paso 6 — Apply

| Campo | Valor |
|---|---|
| **Líder / Skill** | `rmv-developer` |
| **Colaboradores (paralelo)** | `rmv-testing`, `rmv-documentation`, `rmv-vcs` |
| **Colaborador reactivo** | `rmv-debugging` (ante un bug o fallo de test durante la implementación). |
| **Propósito** | Implementar el código bajo TDD. Produce `apply-progress`. |
| **Espera a** | `spec` + `design` + `tasks`. |
| **Precede a** | Verify. |
| **Modelos** | developer **gemma4:26b (ollama)** → `rmv_invoke` · testing **claude-sonnet-4-6** · documentation **gemma4:latest (ollama)** → `rmv_invoke` · vcs **claude-sonnet-4-6** |
| **Gate DevSecOps** | secret-scan + SAST pre-commit + registro de hallazgos. **Un crítico/alto abierto BLOQUEA.** |
| **Invocación MCP** | **Notion** (best-effort) → el **orquestador** llama `mcp__notion__*` para mover el Status del card (`To Do`→`In Progress`→`Done`). Sin token → `notion: skipped`. **Candidato a eliminación.** |

> **Git:** solo `rmv-vcs` (Claude) ejecuta git. Conventional commits, sin atribución AI, nunca push directo a main.

## Paso 7 — Verify

| Campo | Valor |
|---|---|
| **Líderes / Skill** | `rmv-qa` + `rmv-code-review` + `rmv-security` |
| **Colaboradores** | `rmv-testing`, `rmv-uat` |
| **Colaborador reactivo** | `rmv-debugging` (ante un fallo de QA/smoke: causa raíz antes de devolver el fix a Apply). |
| **Propósito** | Validar contra criterios de aceptación; review; smoke/UAT en vivo. |
| **Espera a** | `apply-progress`. |
| **Precede a** | Release/Archive. |
| **Modelos** | qa **qwen2.5:14b (ollama)** → `rmv_invoke` · code-review **claude-sonnet-4-6** · security **claude-opus-4-7** · testing **claude-sonnet-4-6** · uat **claude-sonnet-4-6** |
| **Gate DevSecOps** | SAST/DAST/SCA · smoke/UAT en vivo (`rmv-uat` levanta el producto ensamblado) · registro de hallazgos cerrado · **no push a main**. Smoke que falla **BLOQUEA Release**. |
| **Invocación MCP** | **Notion** (best-effort) → el **orquestador** llama `mcp__notion__*` para mover el Status del card según el resultado de Verify. Sin token → `notion: skipped`. **Candidato a eliminación.** |

## Paso 8 — Release / Archive

| Campo | Valor |
|---|---|
| **Líderes / Skill** | `rmv-devops` + `rmv-release` |
| **Colaboradores** | `rmv-documentation`, `rmv-vcs` |
| **Propósito** | Cerrar el ciclo: release, versionado, changelog, sign-off de compliance, supply-chain, archivo. |
| **Espera a** | `verify-report` (Verify aprobado). |
| **Precede a** | — (cierra el ciclo). |
| **Modelos** | devops **claude-sonnet-4-6** · release **claude-haiku-4-5** · documentation **gemma4:latest (ollama)** → `rmv_invoke` · vcs **claude-sonnet-4-6** |
| **Gate DevSecOps** | supply-chain + sign-off · tag/changelog. |
| **Invocación MCP** | **Notion** (best-effort) → el **orquestador** llama `mcp__notion__*` para publicar los docs de `rmv-documentation` como páginas y enlazarlas a los cards del slice (lo hace el orquestador porque `rmv-documentation` es no-Claude y no ejecuta MCP). Sin token → `notion: skipped`. **Candidato a eliminación.** |

---

## Resumen: modelo LLM por rol (config real)

| Rol | Provider | Modelo | Despacho |
|---|---|---|---|
| rmv-orchestrator | claude | claude-opus-4-7 | Agent nativo |
| rmv-architect | claude | claude-opus-4-7 | Agent nativo |
| rmv-cloud-architect | claude | claude-opus-4-7 | Agent nativo |
| rmv-security | claude | claude-opus-4-7 | Agent nativo |
| rmv-backlog | claude | claude-sonnet-4-6 | Agent nativo |
| rmv-requirements | claude | claude-sonnet-4-6 | Agent nativo |
| rmv-testing | claude | claude-sonnet-4-6 | Agent nativo |
| rmv-devops | claude | claude-sonnet-4-6 | Agent nativo |
| rmv-vcs | claude | claude-sonnet-4-6 | Agent nativo |
| rmv-code-review | claude | claude-sonnet-4-6 | Agent nativo |
| rmv-debugging | claude | claude-sonnet-4-6 | Agent nativo |
| rmv-uat | claude | claude-sonnet-4-6 | Agent nativo |
| rmv-uxui | claude | claude-sonnet-4-6 | Agent nativo |
| rmv-wireframe | claude | claude-sonnet-4-6 | Agent nativo |
| rmv-data | claude | claude-sonnet-4-6 | Agent nativo |
| rmv-release | claude | claude-haiku-4-5 | Agent nativo |
| **rmv-developer** | **ollama** | **gemma4:26b-a4b-it-q4_K_M** | **MCP `rmv_invoke`** |
| **rmv-qa** | **ollama** | **qwen2.5:14b-instruct-q4_K_M** | **MCP `rmv_invoke`** |
| **rmv-documentation** | **ollama** | **gemma4:latest** | **MCP `rmv_invoke`** |

## MCP externos usados en el flujo

| MCP | Env | Fase(s) | Rol que lo usa |
|---|---|---|---|---|
| MCP | Env | Fase(s) | Rol que lo invoca | Estado |
| **Notion** | `NOTION_TOKEN` | Explore, Spec, Design, Tasks, Apply, Verify, Release | rmv-backlog (Kanban, invoca directo), orquestador (cards/status/firma cliente/publica docs), rmv-wireframe (rutas wireframe) | **Candidato a eliminación** ⚠️ best-effort, nunca bloquea; aislado para retirarlo sin tocar core (ver nota) |
| **n8n** | `N8N_API_URL`, `N8N_API_KEY` | Release/DevOps | rmv-devops (automatizaciones) | Opcional |
| **rmv-model-router** | `ANTHROPIC_API_KEY`, etc. | Todas | orquestador (despacha roles no-Claude vía `rmv_invoke`) | Core |

> **Nota — Notion es candidato a eliminación del harness.** El store híbrido (engram + `.md` en git) es el canónico; Notion solo espeja para humanos (best-effort, NUNCA bloquea un gate). Su lógica vive aislada en `rmv-orchestrator/references/rmv-notion-mirror.md` justamente para poder retirarlo sin tocar el core: si se retira, se borra ese reference y su enlace en el `SKILL.md` del orquestador, y nada más depende de él. **Nota:** el harness ya NO usa Figma — los wireframes se generan como HTML self-contained local (`rmv-wireframe`), sin MCP externo; su aprobación sigue siendo un gate bloqueante de validación de cliente en apps con UI.

## ⚠️ Inconsistencias detectadas (a resolver)

1. **Roster "sugerido" ≠ config real.** El roster del HARNESS.md sugiere DeepSeek para `rmv-developer` y Claude Sonnet para `rmv-qa`; la config real usa **ollama** (gemma4 / qwen2.5) para developer, qa y documentation.
2. **Nombres de modelo a verificar.** `gemma4`, `claude-opus-4-7` y `claude-sonnet-4-6` deben validarse contra los IDs vigentes (los más recientes son Opus 4.8, Sonnet 5, Haiku 4.5). Confirmar disponibilidad antes de correr en producción.

## ✅ Resueltas

- **`execution_mode` en `rmv.models.yaml`** (HRN-05). El campo ya existe en la config para cada rol (`llm-pure` / `executor`), con doc bilingüe; el orquestador rutea por él. Ya no es una inconsistencia.
