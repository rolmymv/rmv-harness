# Plan de Implementación — IA Develop Harness (RMV)

## Context / Contexto

Vamos a construir un **Agent Harness** nuevo y propio ("IA Develop Harness", prefijo de skills **RMV**) que guíe a una compañía de desarrollo a producir software de calidad, con **DevSecOps** como columna vertebral del proceso y **Spec Driven Development (SDD)** como framework de trabajo.

Por qué este cambio: el harness SDD actualmente instalado (`sdd-*`) fue una prueba de concepto / laboratorio. Ahora se quiere un harness **standalone**, robusto y personalizado, que **reemplace** al actual y se use en una compañía nueva. Tras aprobar este plan se construye completo y luego se prueba sobre desarrollos piloto para medir calidad y efectividad.

Decisión de diseño que define todo: **cada agente apunta a su propio LLM/proveedor** (orquestador en Claude Opus, documentador en Ollama+Gemma, desarrollador en DeepSeek, etc.). Como el `Agent` tool nativo de Claude Code solo lanza subagentes Claude, el harness incorpora una **capa propia de ruteo de modelos** con adaptadores reales (Opción A).

### Decisiones confirmadas

- **Cloud:** AWS (Well-Architected, IaC con Terraform/CDK, ECS/EKS/Lambda).
- **Stack:** Agnóstico — las skills definen principios; la detección de stack se delega en tiempo de uso. En proyectos greenfield, `rmv-architect` propone el stack por capa y lo confirma con el humano (gate de stack).
- **Roster:** completo y robusto (definido abajo).
- **Relación con SDD actual:** **RMV standalone** — ciclo propio, no depende de los `sdd-*` existentes.
- **Entregable:** construir el harness completo tras aprobación; luego pilotos de prueba.
- **Multi-LLM:** Opción A — router declarativo + adaptadores ejecutables reales por proveedor.

## Estado del harness / Harness status (v0.2.0)

El harness ya fue **construido** y **probado sobre un piloto real**: **AntsExpenses** (CLI en Node/TS, arquitectura hexagonal, persistencia en SQLite cifrada con AES-256-GCM). La prueba validó el ciclo completo (Explore → Verify), el ruteo multi-LLM (Claude nativo + Ollama vía MCP), el broker de memoria y los gates DevSecOps, e hizo madurar el harness con varias capacidades **horneadas** como fundamentales.

Versionado del harness: **SemVer** (`VERSION` + `CHANGELOG.md`). Versión actual: **v0.2.0**.

### Cambios horneados durante el piloto (v0.2.0) / Baked-in changes

- **Almacén de artefactos `hybrid` (fundamental):** cada artefacto de fase se persiste en **engram** Y se materializa como **`.md` versionable** bajo `{project}/docs/sdd/`. Ningún artefacto vive solo en engram.
- **Gate de confirmación de stack (greenfield):** si el proyecto no tiene stack que detectar, `rmv-architect` propone un stack coherente por capa (con un ADR por decisión) y lo **confirma con el humano** en un único gate antes del design doc.
- **Registro de hallazgos de seguridad:** el threat model de cada cambio es un artefacto propio con hallazgos abiertos (severidad, estado, criterio de cierre, fase límite). Los gates de **Apply** y **Verify** lo leen; un hallazgo abierto **crítico o alto** bloquea el avance. (Umbral elevado de «solo crítico» a «crítico o alto».)
- **Prueba de usuario en vivo (UAT / smoke):** nueva skill `rmv-uat` (ejecutada por Claude) que levanta el producto ensamblado en un entorno efímero, corre un flujo happy-path estándar y verifica comportamiento observable. Una smoke que **falla bloquea Release**; si el runtime no está disponible reporta `not-executable` (nunca finge un pase).
- **Fix del router (Ollama):** el adaptador usa **timeout explícito y configurable** (`AbortSignal.timeout`, default 10 min, override `binding.params.timeout_ms`): evita `fetch failed` en generaciones largas de modelos locales.
- **Roster: 14 → 15 skills** (se agrega `rmv-uat`).

## Arquitectura del harness / Harness architecture

Tres capas:

- **Capa de orquestación** — `RMV-Orchestrator` (Claude Opus). Coordina, NO ejecuta trabajo pesado; delega a especialistas y sintetiza resultados.
- **Capa de agentes especialistas** — 14 subagentes, cada uno con su skill RMV y su binding de modelo.
- **Capa de ruteo de modelos** — config central + servidor MCP `rmv-model-router` + adaptadores por proveedor. Es lo que habilita "un LLM distinto por agente".

### Capa de ruteo de modelos (Opción A) / Model Router layer

Archivos clave:

- `rmv.config/rmv.models.yaml` — mapea `rol → { provider, model, endpoint, api_key_env, params }`. Sin secretos: solo nombres de variables de entorno.
- `rmv.router/server.mjs` — servidor MCP (stdio) que expone:
  - `rmv_invoke(role, system, prompt, context_refs)` → resuelve binding y ejecuta en el proveedor.
  - `rmv_list_models()` y `rmv_health()` → diagnóstico de proveedores configurados.
- `rmv.router/adapters/` — un adaptador por proveedor: `claude.mjs` (Anthropic API), `ollama.mjs` (http://localhost:11434), `deepseek.mjs` (OpenAI-compatible), `openai-compatible.mjs` (genérico para futuros).
- `.mcp.json` — registra el servidor `rmv-model-router`.
- `.env.example` — documenta las claves (`ANTHROPIC_API_KEY`, `DEEPSEEK_API_KEY`, etc.).

**Ruteo en el orquestador:** para cada rol delegado, resuelve su binding:

- `provider: claude` → ejecuta nativo con el `Agent` tool (subagente Claude, soporta paralelo real).
- `provider: ollama | deepseek | openai-compatible` → llama al MCP `rmv_invoke` (también paralelizable).

Esto permite **lotes mixtos**: en una sola tanda el orquestador puede lanzar subagentes Claude (Agent) y agentes no-Claude (MCP) en paralelo.

## Roster de agentes / Agent roster

Cada uno = una skill creada con **skill-creator**. Nombre de skill `rmv-<rol>` (honra el prefijo RMV; los nombres de skill en Claude Code son kebab-case, por eso `rmv-security` en vez de `RMV+Security.md` literal — el identificador y el `SKILL.md` interno llevan el branding RMV). Modelo por defecto sugerido; todo reconfigurable en `rmv.models.yaml`.

| Skill | Rol / Fase | Qué hace | Cómo lo logra | Modelo sugerido |
|---|---|---|---|---|
| rmv-orchestrator | Orquestador | Coordina el ciclo, delega, sintetiza, aplica gates; broker de memoria | Resuelve bindings, lanza paralelo (Agent + MCP), fan-in, inyecta slices de contexto | Claude Opus |
| rmv-backlog | Backlog / Product Owner | Mantiene y prioriza el backlog; custodia Charter y cura el Ledger | Ordena items por valor/riesgo, define el próximo slice listo, dueño de memoria de proyecto | Claude Sonnet |
| rmv-requirements | Análisis de Requerimientos | Traduce negocio → intención y specs | Entrevista/lee contexto, redacta specs con criterios de aceptación | Claude Sonnet |
| rmv-architect | Arquitectura de Aplicación | Diseño Clean/Hexagonal/Screaming, ADRs, confirmación de stack greenfield | Define límites, capas, patrones; produce design doc + ADRs; confirma stack con el humano | Claude Opus |
| rmv-cloud-architect | Arquitectura Cloud (AWS) | IaC y diseño Well-Architected | Terraform/CDK, 6 pilares WAF, costos/seguridad/resiliencia | Claude Opus |
| rmv-security | Seguridad / DevSecOps | Gatekeeper transversal: threat model, registro de hallazgos, SAST/DAST/SCA, secretos, compliance | STRIDE, OWASP, escaneos automatizados, shift-left en cada fase | Claude Opus |
| rmv-developer | Implementación / Código | Escribe el código siguiendo spec+design (TDD) | Lee artefactos, implementa por tareas, respeta tests primero | Ollama (config) |
| rmv-testing | Testing | Estrategia y suite unit/integration/e2e, cobertura | Define plan de pruebas, hace cumplir TDD, mide cobertura | Claude Sonnet |
| rmv-qa | QA | Valida criterios de aceptación, regresión, UAT | Verifica spec vs implementación, reporta defectos | Ollama (config) |
| rmv-devops | DevOps / CI-CD | Pipelines con gates de seguridad, IaC de despliegue | Diseña/genera pipeline, integra escaneos como gates | Claude Sonnet |
| rmv-vcs | Control de versiones / Git | Autoridad Git del harness: commits, branching, PRs encadenados | git por Bash; work-unit commits, conventional commits, gate secret-scan/SAST pre-commit | Claude Sonnet (ejecutor) |
| rmv-code-review | Code Review | Calidad, estándares y seguridad pre-merge | Revisa diff contra estándares, correctness y vulnerabilidades | Claude Sonnet |
| rmv-documentation | Documentación | Docs técnicos, ADRs, runbooks, guías humanas | Genera/actualiza docs desde artefactos del ciclo | Ollama + Gemma (config) |
| rmv-release | Release / Compliance | Versionado, changelog, archivado, sign-off | Cierra el ciclo, valida supply-chain, sella compliance | Claude Haiku |
| rmv-uat | Prueba de usuario en vivo / Live smoke | Levanta el producto ensamblado y corre un flujo real end-to-end | Spawn/HTTP/headless según tipo de app; verifica comportamiento observable; `not-executable` si no hay runtime | Claude (ejecutor) |

Total: **15 skills** (orquestador + 14 especialistas).

> **Nota técnica (Git):** los agentes no-Claude (ruteados por `rmv_invoke`) son LLM puros y NO pueden ejecutar comandos. Por eso `rmv-vcs` es **ejecutado por Claude** (orquestador o subagente Claude con Bash): un agente no-Claude puede *decidir* "commit de esto", pero la ejecución real de `git` la hace Claude. Lo mismo aplica a `rmv-uat`, que necesita herramientas para levantar la app. `git` ya está disponible (2.54); `gh` NO está instalado → operaciones remotas de PR/issue quedan para fase 2 (instalar `gh` o un MCP de GitHub).

## Ciclo SDD standalone + gates DevSecOps / SDD lifecycle + security gates

Fases: **Explore → Propose → Spec → Design → Tasks → Apply → Verify → Release/Archive**. La seguridad es *shift-left*: participa en cada fase, no solo al final.

| Fase | Líder | Colaboradores en paralelo | Gate DevSecOps |
|---|---|---|---|
| Explore | rmv-requirements | rmv-architect, rmv-security | superficie de riesgo identificada |
| Propose | rmv-orchestrator (síntesis) | rmv-architect, rmv-cloud-architect | — |
| Spec | rmv-requirements | rmv-qa | requisitos de seguridad como criterios de aceptación |
| Design | rmv-architect + rmv-cloud-architect | rmv-security, rmv-devops | threat model (STRIDE) + pipeline + confirmación de stack (greenfield) |
| Tasks | rmv-orchestrator | rmv-testing | tareas de seguridad inyectadas |
| Apply | rmv-developer | rmv-testing (TDD), rmv-documentation, rmv-vcs | secret scan + SAST pre-commit + registro de hallazgos (sin crítico/alto abierto) |
| Verify | rmv-qa + rmv-code-review + rmv-security | rmv-testing (cobertura), rmv-uat | SAST/DAST/SCA · smoke/UAT en vivo · registro de hallazgos cerrado · no push directo a main (rmv-vcs) |
| Release/Archive | rmv-devops + rmv-release | rmv-documentation, rmv-vcs | supply-chain + sign-off de compliance · tag/changelog (rmv-vcs) |

Las celdas con varios líderes (Design, Verify, Release) son los puntos donde el orquestador hace **fan-out paralelo** y luego **fan-in**.

## Estructura de cada skill RMV / Per-skill structure

Cada `SKILL.md` (generado con skill-creator) incluye:

- Frontmatter válido: `name`, `description` (con triggers para autodetección).
- **Binding de modelo**: campo que referencia su clave en `rmv.models.yaml` (p. ej. `model_binding: rmv-developer`).
- **Rol y responsabilidad** (qué hace).
- **Procedimiento** (cómo lo hace, paso a paso).
- **Scope de memoria**: `reads:` y `writes:` — las topic-keys exactas que ese rol puede leer/escribir. Es lo que permite al orquestador inyectar SOLO la rebanada que el agente necesita.
- **Entradas/Salidas** (qué artefactos lee y produce, y dónde).
- **Gates DevSecOps** que debe cumplir antes de devolver.
- **Contrato de resultado** estandarizado (`status, summary, artifacts, risks, next, memory_delta`).

**Convención bilingüe (obligatoria):** todo comentario en skills, config y código de adaptadores va en español e inglés, formato:

```
# ES: explicación en español
# EN: english explanation
```

## Memoria persistente y acceso por rebanadas / Memory model

Backend: **engram** (topic-keyed, scope por proyecto). Acceso **mediado por el orquestador** (patrón *memory broker*): los subagentes NO consultan el store completo — el orquestador les inyecta solo su rebanada. Esto evita fugas de contexto y mantiene a cada agente liviano.

**Namespacing por topic-key:**

```
rmv/<proyecto>/charter            # objetivo real, restricciones, Definition of Done (pequeño, inmutable)
rmv/<proyecto>/backlog            # items priorizados (dueño: rmv-backlog)
rmv/<proyecto>/ledger             # bitácora append-only de avance y decisiones
rmv/<proyecto>/<change>/<fase>    # artefactos por cambio y fase (spec, design, tasks, apply, verify)
rmv/<proyecto>/role/<rol>         # conocimiento específico de rol (p. ej. decisiones de seguridad)
```

**Cómo cada agente obtiene solo lo suyo:**

- Cada skill declara su `reads:`/`writes:` (topic-keys permitidas) en frontmatter.
- El orquestador arma un *context bundle* mínimo = Charter (siempre) + las claves declaradas por ese rol+fase, y lo inyecta (Claude vía `Agent`, no-Claude vía `rmv_invoke` `context_refs`).
- El subagente devuelve `memory_delta`; el orquestador lo persiste **solo** en el scope que ese rol puede escribir.

## Almacén de artefactos / Artifact store

El modo de almacén de artefactos del harness es **hybrid** por defecto y de forma **fundamental**: cada artefacto de fase se persiste en **engram** (recuperación entre sesiones y rebanada por rol) Y se materializa como **archivo `.md` versionable** bajo `{project}/docs/sdd/`.

- engram da continuidad y la rebanada por rol; los archivos dan traza revisable en git/PR.
- Ningún artefacto vive solo en engram.
- El orquestador (broker) escribe ambos destinos al hacer fan-in de cada fase.

## Optimización de tareas y contexto / Context optimization

Objetivo: contexto lo más liviano posible **sin** perder el objetivo real ni el avance.

- **Charter (viaja SIEMPRE, pesa poco):** ancla el objetivo y el Definition of Done en cada delegación.
- **Ledger (viaja resumido):** el orquestador mantiene continuidad leyéndolo; a los subagentes solo les pasa el resumen relevante.
- **Work units:** el SDD corta las tareas en slices verticales chicos, dimensionados para que cada uno entre en un subagente con contexto mínimo.
- **Retornos estructurados y concisos:** los subagentes devuelven el contrato de resultado, no volcados crudos → el hilo del orquestador no se infla.
- `rmv-backlog` es el guardián de Charter + Ledger y decide el próximo slice listo.

## Ejecución paralela / Parallel execution

El `rmv-orchestrator` lanza roles independientes en una sola tanda:

- Varios `Agent` (roles Claude) en un mismo mensaje → subagentes nativos en paralelo.
- Varias llamadas MCP `rmv_invoke` (roles no-Claude) en el mismo mensaje → en paralelo.
- Lotes mixtos Claude + no-Claude simultáneos.

Regla: paralelizar solo cuando no hay dependencia de datos; si una salida alimenta a otra, secuencial.

## Estructura de directorios / Directory layout

```
.claude/skills/rmv-<rol>/SKILL.md     # 15 skills (skill-creator)
rmv.config/rmv.models.yaml            # bindings rol → proveedor/modelo
rmv.config/rmv.memory-map.yaml        # rol → reads/writes (topic-keys permitidas)
rmv.router/server.mjs                 # servidor MCP del router
rmv.router/adapters/*.mjs             # claude, ollama, deepseek, openai-compatible
rmv.router/test/*                     # tests de adaptadores (mock)
.mcp.json                             # registro del router
.env.example                          # claves por variable de entorno
CLAUDE.md                             # instrucciones del harness (reemplaza orquestación previa)
docs/HARNESS.md                       # ciclo SDD + matriz fase→agente + gates (bilingüe)
VERSION + CHANGELOG.md                # versionado SemVer del harness
```

## Plan de construcción / Build order

- **Router + memoria primero** (el cimiento): `rmv.models.yaml`, `rmv.memory-map.yaml`, `rmv.router/` (server + 4 adaptadores), `.mcp.json`, `.env.example`. Tests de adaptadores con mock.
- **`rmv-orchestrator`** con skill-creator: resolución de bindings, fan-out/fan-in, broker de memoria (inyección de slices), ciclo SDD y aplicación de gates.
- **14 skills especialistas** con skill-creator, en orden del ciclo (backlog → requirements → architect → cloud-architect → security → developer → testing → qa → devops → vcs → code-review → documentation → release → uat).
- **`CLAUDE.md` + `docs/HARNESS.md`** del harness (proceso, matriz, gates, convención bilingüe).
- **Limpieza**: documentar el reemplazo del harness `sdd-*` previo (no se borra nada sin tu OK explícito).

Reutilización: se usa **skill-creator** para todas las skills (estructura y frontmatter válidos) y se respetan los patrones de delegación paralela ya probados en el harness actual, reescritos para RMV standalone.

## Verificación / Verification

- **Router:** `rmv_health()` contra los proveedores configurados (Claude vía API, Ollama local, DeepSeek). Tests unitarios de cada adaptador con respuestas mockeadas.
- **Skills:** validar frontmatter y triggers de cada skill (eval de skill-creator + `tools/validate-skills.mjs`).
- **End-to-end (piloto):** el orquestador corrió la feature **ANT-01 (captura de gasto)** de AntsExpenses por todo el ciclo SDD, delegando a roles no-Claude (`rmv-developer`/`rmv-qa` en Ollama) para probar el ruteo real y la paralelización mixta.
- **Gate DevSecOps:** confirmado — la fase Verify bloquea ante un hallazgo de seguridad abierto crítico/alto (R1/CA-SEC-1, cifrado en reposo, se cerró con tests antes de avanzar).
- **Gate VCS (`rmv-vcs`):** confirmado — pre-commit con secret-scan/SAST, work-unit commits con conventional commits (sin atribución AI), sin push directo a main.
- **Gate UAT (`rmv-uat`):** confirmado — smoke en vivo levantando el binario real de la CLI; PASS con evidencia observable real.

Al cerrar la construcción se guardan en engram las decisiones de arquitectura (router, roster, bindings).
