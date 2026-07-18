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
| **Modelo LLM** | **claude-opus-4-8** |
| **MCP** | `rmv-model-router` (`rmv_invoke`, `rmv_list_models`, `rmv_health`). |

---

## Paso 1 — Explore

| Campo | Valor |
|---|---|
| **Líder / Skill** | `rmv-requirements` |
| **Colaboradores (paralelo)** | `rmv-architect`, `rmv-security` |
| **Propósito** | Entender el problema y la superficie de riesgo. Produce `explore.md`. |
| **Espera a** | Charter (siempre inyectado) + backlog. |
| **Precede a** | Propose / Spec. |
| **Modelos** | rmv-requirements **qwen2.5-coder:7b (ollama)** → `rmv_invoke` · rmv-architect **claude-opus-4-8** · rmv-security **claude-opus-4-8** |
| **Gate DevSecOps** | Superficie de riesgo inicial. |

## Paso 2 — Propose

| Campo | Valor |
|---|---|
| **Líder / Skill** | `rmv-orchestrator` |
| **Colaboradores** | `rmv-architect`, `rmv-cloud-architect` |
| **Propósito** | Proponer enfoque(s) de solución. Produce `proposal`. |
| **Espera a** | `explore` (de Paso 1). |
| **Precede a** | Spec. |
| **Modelos** | architect **claude-opus-4-8** · cloud-architect **claude-opus-4-8** |
| **Gate** | — |

## Paso 3 — Spec

| Campo | Valor |
|---|---|
| **Líder / Skill** | `rmv-requirements` |
| **Colaboradores** | `rmv-qa` |
| **Propósito** | Convertir la intención en `spec.md` con criterios de aceptación (seguridad incluida como criterio). |
| **Espera a** | `explore` + `proposal`. |
| **Precede a** | Design. |
| **Modelos** | requirements **qwen2.5-coder:7b (ollama)** · qa **qwen2.5-coder:7b (ollama)** → vía `rmv_invoke` |
| **Gate DevSecOps** | Seguridad como criterios + **Gate de Alcance**: aprobación del Tech Lead (vía review del PR de GitHub) sobre `scope.md`. **BLOQUEA** el paso a Design. La aprobación del cliente se gestiona FUERA del harness (el PM, con `scope.md` como insumo). |

## Paso 4 — Design

| Campo | Valor |
|---|---|
| **Líderes / Skill** | `rmv-architect` + `rmv-cloud-architect` |
| **Colaboradores (paralelo)** | `rmv-security`, `rmv-devops`, `rmv-uxui`, `rmv-wireframe`, `rmv-data` |
| **Propósito** | Diseño técnico (`design.md`), threat model STRIDE, pipeline, stack greenfield, UX y datos. |
| **Espera a** | `spec` (aprobada en gate de Alcance). |
| **Precede a** | Tasks. |
| **Modelos** | architect / cloud-architect **claude-opus-4-8** · security **claude-opus-4-8** · devops **claude-sonnet-5** · uxui **claude-sonnet-5** · wireframe **claude-sonnet-5** · data **qwen2.5-coder:7b (ollama)** |
| **Gates DevSecOps** | Threat model (STRIDE) + pipeline + confirmación de stack greenfield (ADR) + cumplimiento de políticas de plataforma + **Gate de Solución** (aprobación del Tech Lead sobre `solution.md`, absorbe la validación de wireframe). **BLOQUEA** el paso a Tasks. |
| **Wireframes** | `rmv-wireframe` (Claude-executed) **escribe HTML self-contained vía FS** (Execution Step 3) en `docs/sdd/{change}/wireframes/` y los enlaza desde `solution.md`. **No usa MCP externo.** Sin `ux-spec` → `not-executable`. La aprobación del Tech Lead sobre `solution.md` **BLOQUEA** el gate de Solución en apps con UI. |

> **Apps sin UI** (CLI, librería, batch): la fase UI/UX (`rmv-uxui` + `rmv-wireframe`) se **OMITE** vía waiver documentado.

## Paso 5 — Tasks

| Campo | Valor |
|---|---|
| **Líder / Skill** | `rmv-orchestrator` |
| **Colaboradores** | `rmv-testing` |
| **Propósito** | Descomponer el diseño en tareas ejecutables; inyectar tareas de seguridad. |
| **Espera a** | `design` (aprobada en gate de Solución). |
| **Precede a** | Apply. |
| **Modelos** | testing **qwen2.5-coder:7b (ollama)** → `rmv_invoke` |
| **Gate** | Tareas de seguridad inyectadas. |

## Paso 6 — Apply

| Campo | Valor |
|---|---|
| **Líder / Skill** | `rmv-developer` |
| **Colaboradores (paralelo)** | `rmv-testing`, `rmv-documentation`, `rmv-vcs` |
| **Colaborador reactivo** | `rmv-debugging` (ante un bug o fallo de test durante la implementación). |
| **Propósito** | Implementar el código bajo TDD. Produce `apply-progress`. |
| **Espera a** | `spec` + `design` + `tasks`. |
| **Precede a** | Verify. |
| **Modelos** | developer **qwen2.5-coder:7b (ollama)** → `rmv_invoke` · testing **qwen2.5-coder:7b (ollama)** · documentation **qwen2.5-coder:7b (ollama)** → `rmv_invoke` · vcs **claude-sonnet-5** |
| **Gate DevSecOps** | secret-scan + SAST pre-commit + registro de hallazgos. **Un crítico/alto abierto BLOQUEA.** |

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
| **Modelos** | qa **qwen2.5-coder:7b (ollama)** → `rmv_invoke` · code-review **claude-sonnet-5** · security **claude-opus-4-8** · testing **qwen2.5-coder:7b (ollama)** · uat **claude-sonnet-5** |
| **Gate DevSecOps** | SAST/DAST/SCA · smoke/UAT en vivo (`rmv-uat` levanta el producto ensamblado) · registro de hallazgos cerrado · **no push a main**. Smoke que falla **BLOQUEA Release**. |

## Paso 8 — Release / Archive

| Campo | Valor |
|---|---|
| **Líderes / Skill** | `rmv-devops` + `rmv-release` |
| **Colaboradores** | `rmv-documentation`, `rmv-vcs` |
| **Propósito** | Cerrar el ciclo: release, versionado, changelog, sign-off de compliance, supply-chain, archivo. |
| **Espera a** | `verify-report` (Verify aprobado). |
| **Precede a** | — (cierra el ciclo). |
| **Modelos** | devops **claude-sonnet-5** · release **claude-haiku-4-5** · documentation **qwen2.5-coder:7b (ollama)** → `rmv_invoke` · vcs **claude-sonnet-5** |
| **Gate DevSecOps** | supply-chain + sign-off · tag/changelog. |

---

## Resumen: modelo LLM por rol (config real)

> Mix Claude/Ollama optimizado por costo vs calidad, calibrado contra el hardware real (RTX 4060, 8 GB VRAM). Locales investigados en HuggingFace y **medidos** en el equipo (`qwen2.5-coder:7b`: 40 tok/s, código+texto, sin thinking mode). IDs Claude verificados contra la skill de API (Opus 4.8, Sonnet 5, Haiku 4.5).

| Rol | Provider | Modelo | Despacho |
|---|---|---|---|
| rmv-orchestrator | claude | claude-opus-4-8 | Agent nativo |
| rmv-architect | claude | claude-opus-4-8 | Agent nativo |
| rmv-cloud-architect | claude | claude-opus-4-8 | Agent nativo |
| rmv-security | claude | claude-opus-4-8 | Agent nativo |
| rmv-judgment-day | claude | claude-opus-4-8 | Agent nativo |
| rmv-debugging | claude | claude-sonnet-5 | Agent nativo |
| rmv-code-review | claude | claude-sonnet-5 | Agent nativo |
| rmv-devops | claude | claude-sonnet-5 | Agent nativo |
| rmv-vcs | claude | claude-sonnet-5 | Agent nativo |
| rmv-uat | claude | claude-sonnet-5 | Agent nativo |
| rmv-uxui | claude | claude-sonnet-5 | Agent nativo |
| rmv-wireframe | claude | claude-sonnet-5 | Agent nativo |
| rmv-release | claude | claude-haiku-4-5 | Agent nativo |
| **rmv-developer** | **ollama** | **qwen2.5-coder:7b** | **MCP `rmv_invoke`** |
| **rmv-qa** | **ollama** | **qwen2.5-coder:7b** | **MCP `rmv_invoke`** |
| **rmv-documentation** | **ollama** | **qwen2.5-coder:7b** | **MCP `rmv_invoke`** |
| **rmv-backlog** | **ollama** | **qwen2.5-coder:7b** (fronterizo, a validar) | **MCP `rmv_invoke`** |
| **rmv-requirements** | **ollama** | **qwen2.5-coder:7b** (fronterizo, a validar) | **MCP `rmv_invoke`** |
| **rmv-testing** | **ollama** | **qwen2.5-coder:7b** (fronterizo, a validar) | **MCP `rmv_invoke`** |
| **rmv-data** | **ollama** | **qwen2.5-coder:7b** (fronterizo, a validar) | **MCP `rmv_invoke`** |

## MCP externos usados en el flujo

| MCP | Env | Fase(s) | Rol que lo invoca | Estado |
|---|---|---|---|---|
| **n8n** | `N8N_API_URL`, `N8N_API_KEY` | Release/DevOps | rmv-devops (automatizaciones) | Opcional |
| **rmv-model-router** | `ANTHROPIC_API_KEY`, etc. | Todas | orquestador (despacha roles no-Claude vía `rmv_invoke`) | Core |

> **Nota (HRN-13/HRN-14) — Figma y Notion retirados.** El harness ya NO usa Figma (wireframes = HTML self-contained local vía `rmv-wireframe`, sin MCP) ni Notion (el gate de aprobación es de UNA firma, el Tech Lead vía review del PR de GitHub). La aprobación del cliente se gestiona FUERA del harness (el PM, con los documentos del Client Approval Pack como insumo); el harness nunca está expuesto al cliente. El store híbrido (engram + `.md` en git) es la fuente canónica.

## ✅ Resueltas

- **`execution_mode` en `rmv.models.yaml`** (HRN-05). El campo ya existe en la config para cada rol (`llm-pure` / `executor`), con doc bilingüe; el orquestador rutea por él. Ya no es una inconsistencia.
- **Roster de modelos deliberado y verificado (HRN-15).** La config ya no es "sugerido vs real": es un mix Claude/Ollama optimizado por costo vs calidad, calibrado contra el hardware (RTX 4060, 8 GB) y con locales medidos. `qwen2.5-coder:7b` reemplaza los gemma4/qwen2.5:14b que no cabían o divagaban. Ver tabla resumen.
- **IDs de modelo Claude actualizados a los vigentes (HRN-15).** `claude-opus-4-7`→`claude-opus-4-8`, `claude-sonnet-4-6`→`claude-sonnet-5` (verificado contra la skill de API). Haiku ya estaba correcto.
