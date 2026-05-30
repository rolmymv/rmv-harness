<!--
ES: Documento de proceso del IA Develop Harness (RMV). Describe el ciclo SDD,
    la matriz fase->agente, los gates DevSecOps, el ruteo multi-LLM y la memoria.
EN: Process document for the IA Develop Harness (RMV). Describes the SDD cycle,
    the phase->agent matrix, DevSecOps gates, multi-LLM routing and memory.
-->

# IA Develop Harness (RMV)

Harness de agentes para desarrollo de software de calidad con **DevSecOps** como
columna vertebral y **Spec Driven Development (SDD)** como framework. / Agent harness
for quality software with DevSecOps as the backbone and SDD as the framework.

## Arquitectura / Architecture

Tres capas / Three layers:
1. **Orquestación / Orchestration** — `rmv-orchestrator` (Claude Opus): coordina, delega, sintetiza, aplica gates, broker de memoria.
2. **Especialistas / Specialists** — 13 subagentes, uno por rol, cada uno con su binding de modelo.
3. **Ruteo de modelos / Model routing** — `rmv-model-router` (MCP) + `rmv.config/rmv.models.yaml` + adaptadores por proveedor.

## Ruteo multi-LLM / Multi-LLM routing

Cada rol apunta a su proveedor en `rmv.config/rmv.models.yaml`. / Each role points to its provider.
- `provider: claude` → el orquestador lanza un subagente nativo con el **Agent tool**.
- `provider: ollama | deepseek | openai-compatible` → el orquestador llama **`rmv_invoke`** del router MCP.

> ES: Los agentes no-Claude son LLM puros: NO ejecutan herramientas. La ejecución real
> (git, tests, archivos) la hace Claude (orquestador o subagente Claude). Por eso `rmv-vcs`
> es ejecutado por Claude.
> EN: Non-Claude agents are pure LLMs: they do NOT run tools. Real execution (git, tests,
> files) is done by Claude. That's why `rmv-vcs` is executed by Claude.

Herramientas del router / Router tools: `rmv_invoke`, `rmv_list_models`, `rmv_health`.

## Ejecución paralela / Parallel execution

El orquestador lanza roles independientes en una sola tanda: varios `Agent` (Claude) y/o
varias `rmv_invoke` (no-Claude) en el mismo mensaje. Lotes mixtos permitidos. Secuencial solo
cuando una salida alimenta a otra. / Independent roles fan out in one batch; sequential only on data dependency.

## Roster (15 skills)

| Skill | Rol | Modelo sugerido |
|-------|-----|-----------------|
| rmv-orchestrator | Orquestador / broker de memoria | Claude Opus |
| rmv-backlog | Backlog / Product Owner | Claude Sonnet |
| rmv-requirements | Análisis de requerimientos | Claude Sonnet |
| rmv-architect | Arquitectura de aplicación | Claude Opus |
| rmv-cloud-architect | Arquitectura cloud (AWS) | Claude Opus |
| rmv-security | Seguridad / DevSecOps | Claude Opus |
| rmv-developer | Implementación / código | DeepSeek |
| rmv-testing | Testing | Claude Sonnet |
| rmv-qa | QA | Claude Sonnet |
| rmv-devops | DevOps / CI-CD | Claude Sonnet |
| rmv-vcs | Control de versiones / Git | Claude Sonnet (ejecutor) |
| rmv-code-review | Code review | Claude Sonnet |
| rmv-documentation | Documentación | Ollama + Gemma |
| rmv-release | Release / Compliance | Claude Haiku |
| rmv-uat | Prueba de usuario en vivo / Live smoke | Claude (ejecutor) |

## Ciclo SDD + gates DevSecOps / SDD lifecycle + gates

Fases: Explore → Propose → Spec → Design → Tasks → Apply → Verify → Release/Archive.
Seguridad shift-left: participa en cada fase. / Security shift-left in every phase.

| Fase | Líder | Colaboradores (paralelo) | Gate DevSecOps |
|------|-------|--------------------------|----------------|
| Explore | rmv-requirements | rmv-architect, rmv-security | superficie de riesgo |
| Propose | rmv-orchestrator | rmv-architect, rmv-cloud-architect | — |
| Spec | rmv-requirements | rmv-qa | seguridad como criterios de aceptación |
| Design | rmv-architect + rmv-cloud-architect | rmv-security, rmv-devops | threat model (STRIDE) + pipeline + confirmación de stack (greenfield) |
| Tasks | rmv-orchestrator | rmv-testing | tareas de seguridad inyectadas |
| Apply | rmv-developer | rmv-testing, rmv-documentation, rmv-vcs | secret-scan + SAST pre-commit + registro de hallazgos (sin crítico/alto abierto) |
| Verify | rmv-qa + rmv-code-review + rmv-security | rmv-testing, rmv-uat | SAST/DAST/SCA · smoke/UAT en vivo · registro de hallazgos cerrado · no push a main |
| Release/Archive | rmv-devops + rmv-release | rmv-documentation, rmv-vcs | supply-chain + sign-off · tag/changelog |

> ES: **Gate de stack (greenfield).** Si el proyecto no tiene stack que detectar, la fase Design
> NO asume tecnología: `rmv-architect` propone un stack coherente por capa (UI, estado, persistencia,
> testing, empaquetado) con un ADR por decisión y lo CONFIRMA con el humano en un único gate antes
> del design doc. Sigue siendo gate obligatorio en modo automático.
> EN: **Stack gate (greenfield).** If the project has no stack to detect, Design does NOT assume
> technology: `rmv-architect` proposes a coherent per-layer stack with one ADR per decision and
> CONFIRMS it with the human in a single gate before the design doc. Mandatory even in automatic mode.

> ES: **Registro de hallazgos de seguridad.** El threat model de cada cambio es un artefacto propio
> (`{change}/threat-model`; en hybrid, su propio `.md`) con un registro de hallazgos abiertos: severidad,
> estado, criterio de cierre y fase límite. Los gates de **Apply** y **Verify** leen ese registro; un
> hallazgo abierto **crítico o alto** bloquea el avance hasta su cierre o aceptación formal documentada.
> EN: **Security findings register.** Each change's threat model is its own artifact
> (`{change}/threat-model`; its own `.md` in hybrid) with an open-findings register: severity, status,
> closure criterion and deadline phase. **Apply** and **Verify** gates read it; an open **critical or
> high** finding blocks progress until closed or formally accepted.

> ES: **Prueba de usuario en vivo (UAT / smoke).** Dentro del gate de Verify, `rmv-uat` (ejecutada
> por Claude) levanta el PRODUCTO ENSAMBLADO en un entorno efímero, corre un flujo happy-path
> estándar derivado de los criterios de aceptación, y verifica el comportamiento observable. Una
> smoke que **falla bloquea Release**; si el runtime no está disponible reporta `not-executable`
> (nunca finge un pase). Complementa, no reemplaza, los tests unitarios/integración.
> EN: **Live user test (UAT / smoke).** Within the Verify gate, `rmv-uat` (Claude-executed) launches
> the ASSEMBLED PRODUCT in an ephemeral environment, runs a standard happy-path flow from the
> acceptance criteria and asserts observable behavior. A failing smoke blocks Release; if the runtime
> is unavailable it reports `not-executable` (never fakes a pass).

## Memoria por rebanadas / Sliced memory

Backend: engram, namespaced. El orquestador es el **memory broker**: inyecta a cada agente
SOLO su rebanada y persiste su delta SOLO en su scope (ver `rmv.config/rmv.memory-map.yaml`).

```
rmv/{project}/charter            # objetivo + DoD (viaja SIEMPRE / always travels)
rmv/{project}/backlog            # items priorizados (rmv-backlog)
rmv/{project}/ledger             # bitácora de avance / progress ledger
rmv/{project}/{change}/{phase}   # artefactos por fase / per-phase artifacts
rmv/{project}/role/{role}        # conocimiento por rol / per-role knowledge
```

## Almacén de artefactos / Artifact store

ES: El modo de almacén de artefactos del harness es **hybrid** por defecto y de forma
**fundamental**: cada artefacto de fase se persiste en **engram** (recuperación entre
sesiones y rebanada por rol) Y se materializa como **archivo `.md` versionable** bajo
`{project}/docs/sdd/`. / EN: The harness artifact-store mode is **hybrid** by default and
**fundamentally**: every phase artifact is persisted to **engram** (cross-session recovery
and per-role slice) AND materialized as a versionable **`.md` file** under `{project}/docs/sdd/`.

- ES: engram da continuidad y la rebanada por rol; los archivos dan traza revisable en git/PR.
  EN: engram provides continuity and per-role slices; files provide a reviewable git/PR trace.
- ES: Ningún artefacto vive solo en engram. EN: No artifact lives in engram only.
- ES: El orquestador (broker) escribe ambos destinos al hacer fan-in de cada fase.
  EN: The orchestrator (broker) writes both targets on each phase fan-in.

## Contrato de resultado / Result contract

Cada agente devuelve / Each agent returns:
`status, summary, artifacts, risks, next, memory_delta`.

## Configuración / Setup

1. `cp .env.example .env` y completá las claves. / fill the keys.
2. `cd rmv.router && npm install`.
3. El router se registra vía `.mcp.json` (servidor `rmv-model-router`). / Router registered via `.mcp.json`.
4. Verificá / verify: `rmv_health`, `rmv_list_models`, y `node --test` en `rmv.router`.

## Fase 2 / Phase 2

- MCP de Git/GitHub e instalación de `gh` para operaciones remotas (PR/issue). / Git/GitHub MCP + `gh` for remote ops.
