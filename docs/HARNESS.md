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

Cada rol declara `execution_mode` en `rmv.config/rmv.models.yaml`. El orquestador despacha por ese campo, **no** por `provider`. / Each role declares `execution_mode` in `rmv.models.yaml`. The orchestrator dispatches by that field, **not** by `provider`.

| `execution_mode` | Despacho / Dispatch | Entornos / Environments |
|------------------|---------------------|-------------------------|
| `llm-pure` | `rmv_invoke` vía router MCP | Todos: Claude Code, Copilot, Hermes, Antigravity |
| `executor` | `Agent tool` nativo | Solo Claude Code |

**Roles `llm-pure` (14):** rmv-backlog, rmv-requirements, rmv-architect, rmv-cloud-architect, rmv-security, rmv-developer, rmv-testing, rmv-qa, rmv-devops, rmv-code-review, rmv-documentation, rmv-release, rmv-uxui, rmv-data.

**Roles `executor` (4):** rmv-orchestrator, rmv-vcs, rmv-uat, rmv-wireframe.

> ES: Los roles `executor` necesitan herramientas reales (Bash, FS). En entornos sin
> `Agent tool`, el orquestador debe devolver un error claro indicando qué rol está bloqueado.
> La portabilidad completa de ejecutores es objetivo de HRN-06.
> EN: `executor` roles need real tools (Bash, FS). In environments without `Agent tool`,
> the orchestrator must return a clear error indicating which role is blocked.
> Full executor portability is the goal of HRN-06.

Herramientas del router / Router tools: `rmv_invoke`, `rmv_list_models`, `rmv_health`.

> `rmv_invoke` rechaza roles `executor` con código `EXECUTOR_ROLE` — falla rápido y limpio.
> / `rmv_invoke` rejects `executor` roles with `EXECUTOR_ROLE` code — fails fast and clean.

## Ejecución paralela / Parallel execution

El orquestador lanza roles independientes en una sola tanda: varios `Agent` (Claude) y/o
varias `rmv_invoke` (no-Claude) en el mismo mensaje. Lotes mixtos permitidos. Secuencial solo
cuando una salida alimenta a otra. / Independent roles fan out in one batch; sequential only on data dependency.

## Roster (18 skills)

<!-- ES: Fuente de verdad de bindings = rmv.config/rmv.models.yaml. Esta tabla es un resumen legible del mix real (HRN-15). EN: Source of truth = rmv.models.yaml; this table mirrors the real mix. -->

| Skill | Rol | Modelo real (config) |
|-------|-----|----------------------|
| rmv-orchestrator | Orquestador / broker de memoria | claude-opus-4-8 |
| rmv-architect | Arquitectura de aplicación | claude-opus-4-8 |
| rmv-cloud-architect | Arquitectura cloud (AWS) | claude-opus-4-8 |
| rmv-security | Seguridad / DevSecOps | claude-opus-4-8 |
| rmv-judgment-day | Revisión dual-blind adversarial | claude-opus-4-8 |
| rmv-debugging | Depuración por causa raíz | claude-sonnet-5 |
| rmv-code-review | Code review | claude-sonnet-5 |
| rmv-devops | DevOps / CI-CD | claude-sonnet-5 |
| rmv-vcs | Control de versiones / Git | claude-sonnet-5 (ejecutor) |
| rmv-uat | Prueba de usuario en vivo / Live smoke | claude-sonnet-5 (ejecutor) |
| rmv-uxui | Puntos críticos de UI/UX | claude-sonnet-5 |
| rmv-wireframe | Wireframes HTML self-contained / validación cliente | claude-sonnet-5 (ejecutor) |
| rmv-release | Release / Compliance | claude-haiku-4-5 |
| rmv-developer | Implementación / código | qwen2.5-coder:7b (ollama) |
| rmv-qa | QA | qwen2.5-coder:7b (ollama) |
| rmv-documentation | Documentación | qwen2.5-coder:7b (ollama) |
| rmv-backlog | Backlog / Product Owner | qwen2.5-coder:7b (ollama, fronterizo) |
| rmv-requirements | Análisis de requerimientos | qwen2.5-coder:7b (ollama, fronterizo) |
| rmv-testing | Testing | qwen2.5-coder:7b (ollama, fronterizo) |
| rmv-data | Diseño de datos y reportes / Data design | qwen2.5-coder:7b (ollama, fronterizo) |

## Ciclo SDD + gates DevSecOps / SDD lifecycle + gates

Fases: Explore → Propose → Spec → Design → Tasks → Apply → Verify → Release/Archive.
Seguridad shift-left: participa en cada fase. / Security shift-left in every phase.

| Fase | Líder | Colaboradores (paralelo) | Gate DevSecOps |
|------|-------|--------------------------|----------------|
| Explore | rmv-requirements | rmv-architect, rmv-security | superficie de riesgo |
| Propose | rmv-orchestrator | rmv-architect, rmv-cloud-architect | — |
| Spec | rmv-requirements | rmv-qa | seguridad como criterios de aceptación + **gate de Alcance** (doble aprobación Tech Lead + Cliente sobre `scope.md`) |
| Design | rmv-architect + rmv-cloud-architect | rmv-security, rmv-devops, rmv-uxui, rmv-wireframe, rmv-data | threat model (STRIDE) + pipeline + confirmación de stack (greenfield) + **gate de Solución** (doble aprobación Tech Lead + Cliente sobre `solution.md`; absorbe la validación de wireframe, apps con UI) + cumplimiento de políticas de plataforma (o waiver ADR) |
| Tasks | rmv-orchestrator | rmv-testing | tareas de seguridad inyectadas |
| Apply | rmv-developer | rmv-testing, rmv-documentation, rmv-vcs | secret-scan + SAST pre-commit + registro de hallazgos (sin crítico/alto abierto) |
| Verify | rmv-qa + rmv-code-review + rmv-security | rmv-testing, rmv-uat | SAST/DAST/SCA · smoke/UAT en vivo · registro de hallazgos cerrado · no push a main |
| Release/Archive | rmv-devops + rmv-release | rmv-documentation, rmv-vcs | supply-chain + sign-off · tag/changelog |

> ES: **Gate de auto-verificación (Verify).** Todo hallazgo de `rmv-code-review` que el
> orquestador no acepte tal cual (lo cree falso positivo, dude, o quiera descartarlo) escala
> OBLIGATORIAMENTE a `rmv-judgment-day` — el orquestador NUNCA "verifica contra el código real"
> por su cuenta y lo retira. Es juez y parte de su propia coordinación/código, y ese sesgo de
> confirmación es exactamente lo que el dual-blind existe para bloquear. El contexto que ve
> `rmv-code-review`/`rmv-judgment-day` se arma con `tools/rmv-build-review-context.mjs`
> (charter + spec + design + apply-verify + diff real de git), nunca a mano — así el
> orquestador tampoco controla qué ve el revisor.
> EN: **Self-verification gate (Verify).** Any `rmv-code-review` finding the orchestrator does
> not accept as-is (believes it's a false positive, is unsure, wants to dismiss it) escalates
> MANDATORILY to `rmv-judgment-day` — the orchestrator NEVER "checks it against the real code"
> on its own and withdraws it. It is judge and party over its own coordination/code, and that
> confirmation bias is exactly what dual-blind exists to block. The context `rmv-code-review`/
> `rmv-judgment-day` see is built with `tools/rmv-build-review-context.mjs` (charter + spec +
> design + apply-verify + real git diff), never by hand — so the orchestrator doesn't control
> what the reviewer sees either.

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

> ES: **Diseño de UI/UX y validación de wireframe.** En apps CON interfaz, `rmv-uxui` define los
> puntos críticos de UI/UX (artefacto `ux-spec`) y `rmv-wireframe` (ejecutada por Claude) materializa
> wireframes/pantallas iniciales como **HTML self-contained** (en `docs/sdd/{change}/wireframes/`) para
> validación del cliente/usuario; el dev los abre en un navegador. La aprobación del wireframe es un
> **gate bloqueante**: no se pasa de Design a Tasks sin ella. En apps SIN UI (CLI, librería, batch) la
> fase UI/UX se OMITE vía waiver documentado. En paralelo, `rmv-data` define los reportes/analítica de
> la app (artefacto `data-design`).
> EN: **UI/UX design and wireframe validation.** In apps WITH a UI, `rmv-uxui` defines the critical
> UI/UX points (`ux-spec` artifact) and `rmv-wireframe` (Claude-executed) builds wireframes/initial
> screens as **self-contained HTML** (under `docs/sdd/{change}/wireframes/`) for client/user validation;
> the dev opens them in a browser. Wireframe approval is a **blocking gate**: no move from Design to
> Tasks without it. Apps with NO UI skip the UI/UX phase via a documented waiver. In parallel,
> `rmv-data` defines the app's reports/analytics (`data-design` artifact).

## Client Approval Pack — entregables para el cliente / client deliverables

ES: De fases clave del ciclo se DERIVAN documentos que un cliente NO-técnico entiende y firma.
No duplican los artefactos SDD técnicos: los traducen al idioma del cliente, SIN jerga (STRIDE,
SAST, DAST, threat model). Fuente de verdad: el `.md` técnico en git; el pack es una proyección
humana. Si el artefacto técnico cambia, el pack se regenera.
EN: Key phases DERIVE documents a NON-technical client understands and signs. They do not duplicate
the technical SDD artifacts: they translate them to the client's language, jargon-free. Source of
truth stays the technical `.md` in git; the pack is a human projection. If the technical artifact
changes, the pack is regenerated.

| Documento / Document | Se deriva de / Derived from | Se emite tras / Issued after | Plantilla / Template |
|----------------------|------------------------------|------------------------------|----------------------|
| `scope.md` — Alcance | `explore.md` + `spec.md` | Spec | `templates/client-pack/scope.template.md` |
| `solution.md` — Solución y diseño | `design.md` + wireframes HTML | Design | `templates/client-pack/solution.template.md` |
| `delivery.md` — Acta de entrega | `verify` + criterios de aceptación | Verify | `templates/client-pack/delivery.template.md` |

ES: Genera el contenido `rmv-documentation` (rol llm-pure); lo materializa el orquestador como
`.md` bajo `{project}/docs/client-pack/{change}/`. Reglas duras del pack:
EN: `rmv-documentation` (llm-pure role) generates the content; the orchestrator materializes it as
`.md` under `{project}/docs/client-pack/{change}/`. Pack hard rules:

- ES: **Sin jerga.** La seguridad se comunica como beneficio ("tus datos viajan encriptados"), no
  como acrónimo. | EN: **No jargon.** Security is communicated as a benefit, not an acronym.
- ES: **Idioma del cliente** (default español), NO bilingüe — el cliente lee un solo idioma limpio.
  | EN: **Client's language** (default Spanish), NOT bilingual.
- ES: **Diagramas agnósticos de proveedor** (DD-6 HRN-08): el diagrama de `solution.md` es Mermaid
  conceptual (cajas + notas de beneficio), NUNCA iconos ni nombres de servicio AWS/GCP. La topología
  real con servicios vive en el `design.md` técnico. | EN: **Provider-agnostic diagrams**: the
  `solution.md` diagram is conceptual Mermaid, never AWS/GCP icons or service names. The real
  topology lives in the technical `design.md`.
- ES: **Bloque de aprobación** al pie de cada documento (Tech Lead + Cliente). Es la proyección
  legible del **gate de doble aprobación** (ver abajo); la fuente de verdad es `approvals.md`.
  | EN: **Approval block** at the foot of each doc (Tech Lead + Client). It is the readable
  projection of the **double-approval gate** (see below); the source of truth is `approvals.md`.

## Gate de doble aprobación humana / Human double-approval gate

ES: Requerimiento #3 del producto: cada fase de cliente avanza SOLO tras la aprobación del
**Tech Lead** (¿técnicamente correcto?) Y del **Cliente** (¿es lo que pedí?). Es un gate de
primera clase del ciclo SDD: el orquestador PAUSA y no avanza hasta tener ambas firmas en
`approved`. La firma la pone un HUMANO; el harness NUNCA auto-aprueba.
EN: Product requirement #3: each client-facing phase advances ONLY after **Tech Lead** (is it
technically correct?) AND **Client** (is it what I asked for?) approve. A first-class SDD gate:
the orchestrator PAUSES until both signatures are `approved`. A HUMAN signs; the harness never
auto-approves.

| Gate | Tras fase / After phase | Documento firmado / Signed doc | Bloquea / Blocks |
|------|-------------------------|--------------------------------|------------------|
| **Alcance / Scope** | Spec | `scope.md` | paso a Design / move to Design |
| **Solución / Solution** | Design | `solution.md` | paso a Tasks / move to Tasks |
| Acta de entrega / Delivery (NO bloquea) | Verify | `delivery.md` | — (registro de aceptación) |

ES: **Fuente de verdad: `approvals.md`** (`{project}/docs/sdd/{change}/approvals.md`, espejo
engram `rmv/{project}/{change}/approvals`; plantilla `templates/client-pack/approvals.template.md`).
El bloque de aprobación dentro de cada documento del pack es su proyección legible. Reglas duras:
EN: **Source of truth: `approvals.md`** (template `templates/client-pack/approvals.template.md`).
The approval block inside each pack document is its readable projection. Hard rules:

- ES: El **gate de Solución ABSORBE** la validación de wireframe por cliente que ya existía (el
  wireframe es parte de `solution.md`); no se duplica. | EN: The **Solution gate ABSORBS** the
  existing client wireframe validation (the wireframe is part of `solution.md`); not duplicated.
- ES: **Firma por versión.** Cada firma aprueba una versión específica; si el documento cambia,
  las firmas se INVALIDAN → `pending`. Nadie aprueba a ciegas. | EN: **Sign per version.** Each
  signature approves a specific version; if the doc changes, signatures INVALIDATE → `pending`.
- ES: **`changes-requested`** de cualquiera de los dos DETIENE el avance y devuelve el slice a la
  fase que produjo el documento. | EN: **`changes-requested`** from either role STOPS progress and
  returns the slice to the phase that produced the document.
- ES: **Modo automático/CI:** un gate con firmas pendientes reporta `awaiting-approval` y NO finge
  un pase (mismo principio que `rmv-uat` con `not-executable`). | EN: **Automatic/CI mode:** a gate
  with pending signatures reports `awaiting-approval` and never fakes a pass.
- ES: Lo opera **`rmv-orchestrator`** (ya es aplicador de gates + memory broker); no hay rol nuevo.
  | EN: Operated by **`rmv-orchestrator`** (already the gate-applier + memory broker); no new role.

### Superficie de firma — dónde hace click el humano / Signing surface

ES: `approvals.md` NO es donde se firma; es el ESPEJO versionado de la superficie real. El Tech
Lead firma donde YA trabaja (el PR); el orquestador la lee y escribe `approvals.md`.
EN: `approvals.md` is NOT where signing happens; it's the versioned MIRROR of the real surface.
The Tech Lead signs where they already work (the PR); the orchestrator reads it and writes `approvals.md`.

| Rol / Role | Superficie / Surface | El click / The click | Lectura del orquestador / Orchestrator read |
|------------|----------------------|----------------------|----------------------------------------------|
| **Tech Lead** | Pull Request de GitHub | Botón **"Approve"** del review | Estado del review (`gh`/API); `changes-requested` → gate `changes-requested` |

> ES: **Nota (HRN-14):** el gate es de UNA firma (Tech Lead). La aprobación del CLIENTE se gestiona
> FUERA del harness —el PM la maneja con los documentos del Client Approval Pack como insumo (p. ej.
> Word por email)—; el harness nunca está expuesto al cliente y NO captura su firma.
> EN: **Note (HRN-14):** single-signature gate (Tech Lead). Client approval is handled OUTSIDE the
> harness —the PM manages it with the Client Approval Pack docs as input (e.g. Word by email)—; the
> harness is never exposed to the client and does NOT capture its signature.

ES: **Reglas duras de la superficie:** (1) el humano NUNCA edita `approvals.md` a mano —el
orquestador lo escribe leyendo la superficie; (2) la ausencia de la superficie NUNCA equivale a
`approved` —sin `gh` la firma del Tech Lead se registra manual con traza; el gate NO se aprueba solo;
(3) gate abierto solo si la firma = `approved` sobre la versión vigente (fail-closed).
EN: **Surface hard rules:** (1) the human NEVER hand-edits `approvals.md` —the orchestrator writes
it from the surface; (2) a missing surface NEVER equals `approved` —no `gh` → Tech Lead signs
manually with trace; the gate is NOT auto-approved; (3) gate opens only if the signature =
`approved` on the current version (fail-closed).

ES: **Automatización (módulo `rmv.approvals/`).** El orquestador no opera el gate a mano: invoca
`syncApprovals(slice, ctx)`, que lee la firma del Tech Lead (PR de GitHub), evalúa el gate
**fail-closed** y escribe `approvals.md`. Disparo manual, idempotente.
EN: **Automation (`rmv.approvals/` module).** The orchestrator doesn't operate the gate by hand: it
calls `syncApprovals(slice, ctx)`, which reads the Tech Lead signature (GitHub PR), evaluates the
gate **fail-closed** and writes `approvals.md`. Manual, idempotent.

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

## Políticas de plataforma por defecto / Default platform policies

ES: Toda app desarrollada con el harness aplica estas políticas **por defecto**. Cada exención
requiere un **ADR justificado** que el gate de seguridad valida en **Design** y **Verify** (se apoya
en el registro de hallazgos/ADR existente). No son un mandato universal duro: una app que no las
amerita puede eximirlas con justificación documentada.
EN: Every app built with the harness applies these policies **by default**. Each exemption requires
a **justified ADR** validated by the security gate at **Design** and **Verify**. Not a hard universal
mandate: an app that does not warrant a policy may waive it with documented justification.

| # | Política / Policy | Default | Waiver típico / Typical waiver |
|---|-------------------|---------|--------------------------------|
| a | API + MCP para interoperar con otros sistemas / API + MCP for interop | Activa | CLI/librería/batch local-first monousuario |
| b | DB encriptada en reposo / Encrypted DB at rest | Activa | Sin persistencia sensible (justificar) |
| c | Comunicación API/MCP encriptada (TLS) / Encrypted API/MCP comms | Activa cuando hay API | N/A si no hay API |
| d | Usuarios/contraseñas/roles/perfiles / Users/passwords/roles/profiles | Activa | App monousuario sin acceso remoto |

## Stack canónico / Canonical stack (HRN-09)

ES: El harness define UN stack por defecto para consistencia entre developers distribuidos (req #4)
y escalado incremental (req #5). Vive en `templates/stack/`. **Cada proyecto elige UN cloud** (AWS
default; GCP cuando el cliente lo pide), nunca ambos. El **frontend (React+TS) es común**; solo
difiere el backend+infra. Es el DEFAULT del gate de stack greenfield: `rmv-architect`/
`rmv-cloud-architect` lo proponen, el cliente puede pedir otro vía waiver/ADR.
EN: The harness defines ONE default stack for consistency across distributed developers (req #4) and
incremental scaling (req #5). It lives in `templates/stack/`. **Each project picks ONE cloud** (AWS
by default; GCP when the client asks), never both. The **frontend (React+TS) is shared**; only
backend+infra differ. It is the DEFAULT of the greenfield stack gate.

| Capa / Layer | AWS (default) | GCP (variante / variant) |
|--------------|---------------|--------------------------|
| Frontend | Next.js/React + TS | (común / shared) |
| Cómputo / Compute | Lambda + API Gateway | Cloud Functions 2nd gen |
| Datos / Data | DynamoDB (TableV2, cifrada) | Firestore (cifrado) |
| Secretos / Secrets | Secrets Manager | Secret Manager |
| IaC | AWS CDK (TS) | Terraform (HCL) |

ES: **Patrón de escalado (3 niveles):** N0 serverless escala-a-cero → N1 provisioned concurrency /
min instances → N2 contenedores (Fargate / Cloud Run). **Plantillas ejemplares por diseño:** secretos
por referencia (nunca literal), least-privilege, cifrado en reposo. Validación sin gasto cloud:
`cdk synth` / `terraform validate` (sin `deploy`/`apply`). Ver `templates/stack/README.md` y los ADRs
por plantilla. / EN: **Scaling pattern (3 levels)** and **exemplary-by-design templates**; cloud-cost-free
validation via `cdk synth` / `terraform validate`. See `templates/stack/README.md` and per-template ADRs.

## MCP externos / External MCP integrations

ES: El harness cablea tres MCP externos en `.mcp.json` (claves por nombre de env en `.env.example`,
**sin secretos**). Quedan **no-verificados** hasta cargar credenciales y correr `rmv_health`.
EN: The harness wires three external MCPs in `.mcp.json` (env-name keys in `.env.example`, **no
secrets**). They stay **unverified** until credentials are loaded and `rmv_health` is run.

| MCP | Env | Lo usa / Used by |
|-----|-----|------------------|
| n8n | `N8N_API_URL`, `N8N_API_KEY` | rmv-devops (automatizaciones) |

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
