# Meta-Prompt — Recrear el IA Develop Harness (RMV) desde cero

> ES: Pega este prompt completo a cualquier LLM con capacidad agéntica (acceso a sistema de
> archivos y terminal: Claude Code, Cursor, Codex, Gemini CLI, etc.). Reconstruye el harness RMV
> v0.2.0 entero, funcional y verificable.
> EN: Paste this whole prompt into any agentic LLM with filesystem + terminal access. It rebuilds
> the entire RMV harness v0.2.0, functional and verifiable.

---

## ROL / MISSION

Vas a construir un **Agent Harness** standalone llamado **"IA Develop Harness"** (prefijo de skills
`RMV-*`, por "RMV"). Es un sistema multi-agente que guía el desarrollo de software de calidad con
**DevSecOps** como columna vertebral y **Spec-Driven Development (SDD)** como framework. La idea que
define todo: **cada agente apunta a su propio LLM/proveedor**, y como el `Agent` tool nativo de
Claude Code solo lanza subagentes Claude, el harness incorpora una **capa propia de ruteo de modelos**
(servidor MCP + adaptadores reales por proveedor).

Construye TODO lo descrito abajo, en el orden indicado, y al final corre la verificación. No inventes
piezas que no estén aquí; si algo es ambiguo, sigue el patrón ya establecido en el resto del harness.

## RESTRICCIONES DURAS / HARD CONSTRAINTS

1. **Comentarios bilingües obligatorios.** Todo comentario en skills, config y código va en español
   e inglés con este formato exacto:
   ```
   # ES: explicación en español
   # EN: english explanation
   ```
2. **Sin secretos en el repo.** La config solo referencia NOMBRES de variables de entorno
   (`api_key_env`), nunca valores. Las claves viven en `.env` (gitignored); se documentan en `.env.example`.
3. **Commits:** conventional commits, **sin atribución de IA** (nada de "Co-Authored-By"). Nunca push
   directo a `main`. El gate pre-commit corre secret-scan + SAST.
4. **Agentes no-Claude son LLM puros:** NO ejecutan herramientas. Toda ejecución real (git, tests,
   archivos, levantar apps) la hace Claude (orquestador o subagente Claude). Por eso `RMV-vcs` y
   `RMV-uat` son ejecutados por Claude.
5. **Ningún gate DevSecOps se saltea.** Un hallazgo de seguridad abierto **crítico o alto** BLOQUEA
   el avance de fase.
6. **Almacén de artefactos `hybrid` por defecto:** cada artefacto de fase se persiste en memoria
   (engram) Y se materializa como `.md` versionable bajo `{project}/docs/sdd/`. Ningún artefacto vive
   solo en memoria.

## STACK Y PRERREQUISITOS / STACK & PREREQUISITES

- **Node.js ≥ 18** (ESM, `"type": "module"`). El router usa el runner nativo `node --test`.
- Dependencias del router: `@modelcontextprotocol/sdk ^1.0.0`, `yaml ^2.5.0`, `zod ^3.23.0`.
- Proveedores soportados: **Claude** (Anthropic Messages API), **Ollama** (local), **DeepSeek /
  OpenAI-compatible**.
- Opcional para el conversor de Word: Python con `python-docx`.

## LAYOUT DE DIRECTORIOS A PRODUCIR / DIRECTORY LAYOUT

```
.claude/skills/RMV-<rol>/SKILL.md     # 15 skills
.claude/settings.json                 # settings del proyecto
RMV.config/RMV.models.yaml            # bindings rol -> proveedor/modelo
RMV.config/RMV.memory-map.yaml        # rol -> reads/writes (topic-keys permitidas)
RMV.router/config.mjs                 # loader + resolveBinding + listBindings
RMV.router/server.mjs                 # servidor MCP (RMV_invoke, RMV_list_models, RMV_health)
RMV.router/adapters/index.mjs         # registry + dispatch(kind)
RMV.router/adapters/anthropic.mjs     # Claude (Messages API)
RMV.router/adapters/ollama.mjs        # Ollama local (/api/chat) con timeout configurable
RMV.router/adapters/openai-compatible.mjs  # DeepSeek y genéricos (Bearer token)
RMV.router/test/adapters.test.mjs     # tests con fetch mockeado (node --test)
RMV.router/package.json               # ESM, deps, scripts start/test
.mcp.json                             # registra el servidor RMV-model-router
.env.example                          # nombres de variables de entorno (sin valores)
.gitignore                            # node_modules, .env, *.db, *.docx derivados
CLAUDE.md                             # instrucciones del harness para el agente
docs/HARNESS.md                       # ciclo SDD + matriz fase->agente + gates (bilingüe)
VERSION                               # SemVer, contenido: 0.2.0
CHANGELOG.md                          # Keep a Changelog
tools/md_to_docx.py                   # conversor Markdown -> Word (opcional)
tools/validate-skills.mjs             # valida frontmatter de las skills
```

---

## 1) CAPA DE RUTEO DE MODELOS / MODEL ROUTER

### 1.1 `RMV.config/RMV.models.yaml`

Estructura: `defaults` (provider/model/params), `providers` (catálogo) y `roles` (binding por rol).
Sin secretos: solo `api_key_env`.

- `defaults`: `provider: claude`, `model: claude-sonnet-4-6`, `params: { temperature: 0.2, max_tokens: 4096 }`.
- `providers`:
  - `claude`: endpoint `https://api.anthropic.com/v1/messages`, `api_key_env: ANTHROPIC_API_KEY`, `kind: anthropic`.
  - `ollama`: endpoint `http://localhost:11434/api/chat`, `api_key_env: null`, `kind: ollama`.
  - `deepseek`: endpoint `https://api.deepseek.com/v1/chat/completions`, `api_key_env: DEEPSEEK_API_KEY`, `kind: openai-compatible`.
  - `openai-compatible`: endpoint `${OPENAI_COMPAT_ENDPOINT}`, `api_key_env: OPENAI_COMPAT_API_KEY`, `kind: openai-compatible`.
- `roles` (15): mapea cada rol a `provider` + `model`. Bindings sugeridos:

  | Rol | provider | model |
  |---|---|---|
  | RMV-orchestrator | claude | claude-opus-4-7 |
  | RMV-backlog | claude | claude-sonnet-4-6 |
  | RMV-requirements | claude | claude-sonnet-4-6 |
  | RMV-architect | claude | claude-opus-4-7 |
  | RMV-cloud-architect | claude | claude-opus-4-7 |
  | RMV-security | claude | claude-opus-4-7 |
  | RMV-developer | ollama | gemma4:26b-a4b-it-q4_K_M |
  | RMV-testing | claude | claude-sonnet-4-6 |
  | RMV-qa | ollama | qwen2.5:14b-instruct-q4_K_M |
  | RMV-devops | claude | claude-sonnet-4-6 |
  | RMV-vcs | claude | claude-sonnet-4-6 |
  | RMV-code-review | claude | claude-sonnet-4-6 |
  | RMV-documentation | ollama | gemma4:latest |
  | RMV-release | claude | claude-haiku-4-5-20251001 |
  | RMV-uat | claude | claude-sonnet-4-6 |

### 1.2 `RMV.router/config.mjs`

Exporta tres funciones puras (sin secretos en disco):
- `loadModelsConfig(path?)` — lee y parsea el YAML; default `../RMV.config/RMV.models.yaml`, override por `RMV_MODELS_PATH`. Usa `yaml.parse`.
- `resolveBinding(role, config?)` — mezcla `defaults + provider + role` y devuelve
  `{ role, provider, kind, model, endpoint, apiKeyEnv, params }`. `params` = `{...defaults.params, ...role.params}`.
  Lanza error claro si el rol o el proveedor no existen. Expande `${VAR}` del endpoint con `process.env`.
- `listBindings(config?)` — resuelve el binding de todos los roles.

### 1.3 `RMV.router/adapters/`

Cada adaptador exporta `async function invoke(binding, { system, prompt }, deps = {})` y devuelve
`{ text, raw }`. **`deps.fetch` debe ser inyectable** (default `globalThis.fetch`) para testear con mock.

- **`anthropic.mjs`** — POST a `binding.endpoint` con headers `x-api-key`, `anthropic-version: 2023-06-01`.
  Body: `{ model, max_tokens, temperature, system, messages: [{role:'user', content: prompt}] }`. Lanza
  si falta la API key. Extrae texto de `content[].text` (bloques `type==='text'`).
- **`ollama.mjs`** — POST a `/api/chat`. Body: `{ model, messages:[{system?},{user}], stream:false,
  options:{temperature} }`. **CRÍTICO:** usa `signal: AbortSignal.timeout(ms)` donde
  `ms = binding.params?.timeout_ms ?? 600_000` (10 min). Captura `AbortError`/`TimeoutError` y relanza
  como `RMV/ollama: timeout tras {ms}ms`. Texto en `data.message.content`. (Sin este timeout, las
  generaciones largas de modelos locales fallan con `fetch failed`.)
- **`openai-compatible.mjs`** — POST con `Authorization: Bearer <key>` (si hay key). Body OpenAI:
  `{ model, messages, temperature, max_tokens, stream:false }`. Texto en `choices[0].message.content`.
- **`index.mjs`** — `REGISTRY = { anthropic, ollama, 'openai-compatible' }` mapeando `kind -> invoke`;
  `dispatch(binding, message, deps)` elige por `binding.kind` y lanza si no hay adaptador.

### 1.4 `RMV.router/server.mjs`

Servidor MCP por stdio (`McpServer` + `StdioServerTransport` del `@modelcontextprotocol/sdk`).
Nombre `RMV-model-router`. Expone 3 tools con esquemas `zod`:
- `RMV_invoke({ role, prompt, system?, context? })` — resuelve binding, antepone el contexto al prompt
  como `# CONTEXT\n{context}\n\n# TASK\n{prompt}`, despacha al adaptador, devuelve el texto. En error,
  devuelve `isError: true` con mensaje.
- `RMV_list_models({})` — lista bindings resueltos (role, provider, model, endpoint, api_key_env). Sin secretos.
- `RMV_health({})` — por cada proveedor reporta `{ provider, kind, key_present, reachable }`. Para
  `ollama` hace ping liviano a `/api/tags` con timeout 1500ms; otros `reachable: null` (no probado).

### 1.5 `.mcp.json` y `package.json`

- `.mcp.json`: registra `mcpServers["RMV-model-router"] = { command: "node", args: ["RMV.router/server.mjs"] }`.
- `RMV.router/package.json`: `"type":"module"`, deps arriba, scripts `start: node server.mjs`, `test: node --test`.

### 1.6 Tests (`RMV.router/test/adapters.test.mjs`)

Con `node:test` + `node:assert`. Mockea `deps.fetch`. Cubre: cada adaptador construye el request
correcto y parsea la respuesta; el router resuelve bindings (incluido `RMV-developer -> ollama`); y el
**timeout de Ollama** (cuando el fetch lanza `TimeoutError`, `invoke` relanza el mensaje de timeout).

---

## 2) MODELO DE MEMORIA POR REBANADAS / SLICED MEMORY

Backend: memoria persistente con topic-keys por proyecto (engram o equivalente). El orquestador es el
**memory broker**: los subagentes NUNCA leen el store; el orquestador inyecta SOLO la rebanada de cada
rol y persiste su `memory_delta` SOLO en su scope.

### `RMV.config/RMV.memory-map.yaml`

- `always_inject: [ RMV/{project}/charter ]` — el Charter viaja SIEMPRE.
- `roles:` define `reads` y `writes` (topic-keys con placeholders `{project}`, `{change}`) por rol.
  Namespacing: `RMV/{project}/charter|backlog|ledger`, `RMV/{project}/{change}/{phase}`,
  `RMV/{project}/role/{role}`. Reglas clave:
  - `RMV-orchestrator`: reads/writes `RMV/{project}/**` (broker, acceso total).
  - `RMV-backlog`: reads/writes charter, backlog, ledger.
  - `RMV-requirements`: writes `{change}/explore`, `{change}/spec`.
  - `RMV-architect`: writes `{change}/design`, `role/architect`.
  - `RMV-security`: reads `{change}/**` (gatekeeper transversal); writes `{change}/threat-model`, `role/security`.
  - `RMV-developer`: writes `{change}/apply-progress`.
  - `RMV-testing`: writes `{change}/test-plan`, `{change}/apply-progress`.
  - `RMV-qa`: writes `{change}/verify-report`.
  - `RMV-devops`: writes `{change}/pipeline`, `role/devops`.
  - `RMV-vcs`: writes `{change}/vcs-log`, `ledger`.
  - `RMV-code-review`: writes `{change}/review`.
  - `RMV-documentation`: writes `{change}/docs`, `role/documentation`.
  - `RMV-release`: writes `{change}/archive-report`, `ledger`.
  - `RMV-uat`: reads charter, spec, design, apply-progress; writes `{change}/uat-report`.

---

## 3) LAS 15 SKILLS / THE 15 SKILLS

Cada skill es un `.claude/skills/RMV-<rol>/SKILL.md` con este **frontmatter** y estas **secciones**:

```markdown
---
name: RMV-<rol>
description: "Trigger: <disparadores en español>. <One-line English summary>."
license: Apache-2.0
metadata:
  author: gentleman-programming
  version: "1.0"
  model_binding: RMV-<rol>
  memory_reads: [ ...topic-keys del memory-map... ]
  memory_writes: [ ...topic-keys del memory-map... ]
---

# RMV <Rol>

## Activation Contract     <!-- cuándo activar (comentario ES/EN) -->
## Hard Rules              <!-- reglas no negociables, bullets bilingües ES|EN -->
## Decision Gates          <!-- tabla Situación -> Acción -->
## Execution Steps         <!-- pasos numerados bilingües -->
## Output Contract         <!-- `status, summary, artifacts, risks, next, memory_delta` -->
## References              <!-- RMV.config/*, docs/HARNESS.md -->
```

Responsabilidad de cada rol:

| Skill | Qué hace |
|---|---|
| RMV-orchestrator | COORDINADOR: resuelve bindings, fan-out/fan-in paralelo (Agent + RMV_invoke), broker de memoria, aplica gates. NO ejecuta trabajo pesado. |
| RMV-backlog | Dueño del Charter (objetivo + DoD) y el Ledger; prioriza por (valor × riesgo)/esfuerzo; entrega el próximo slice listo. |
| RMV-requirements | Traduce negocio → specs con criterios de aceptación verificables; seguridad como criterios. |
| RMV-architect | Clean/Hexagonal/Screaming + ADRs. **Gate greenfield:** propone stack por capa con un ADR por decisión y lo CONFIRMA con el humano antes del design doc. |
| RMV-cloud-architect | AWS Well-Architected, IaC (Terraform/CDK), 6 pilares. |
| RMV-security | Gatekeeper transversal: threat model (STRIDE) + **registro de hallazgos abiertos** (severidad/estado/criterio de cierre/fase límite). Un abierto crítico/alto bloquea. |
| RMV-developer | Implementa por tareas siguiendo spec+design en TDD (red→green→refactor). |
| RMV-testing | Estrategia y suite unit/integration/e2e; hace cumplir TDD; mide cobertura. |
| RMV-qa | Valida criterios de aceptación, regresión; reporta defectos. |
| RMV-devops | Pipelines con escaneos de seguridad como gates; IaC de despliegue. |
| RMV-vcs | Autoridad Git (ejecutada por Claude): work-unit commits, conventional commits sin atribución AI, PRs encadenados (>400 líneas), gate secret-scan/SAST pre-commit, nunca push a main. |
| RMV-code-review | Calidad, estándares y seguridad pre-merge contra el diff. |
| RMV-documentation | Docs técnicos, ADRs, runbooks desde los artefactos del ciclo. |
| RMV-release | Versionado SemVer, changelog, archivado, sign-off de compliance, supply-chain. |
| RMV-uat | **Prueba de usuario en vivo (ejecutada por Claude):** levanta el producto ensamblado en entorno efímero, corre un flujo happy-path de los criterios de aceptación, verifica comportamiento OBSERVABLE. Smoke que falla BLOQUEA Release; si no hay runtime reporta `not-executable` (nunca finge un pase). Adapta el arranque por tipo de app: CLI=spawn, API=HTTP en puerto efímero, Web=navegador headless, Móvil=emulador o `not-executable`. |

---

## 4) DOCUMENTO DE PROCESO / `docs/HARNESS.md`

Documenta (bilingüe): arquitectura de 3 capas; ruteo multi-LLM (claude→Agent tool, no-claude→`RMV_invoke`);
ejecución paralela (lotes mixtos en una sola tanda); el **roster de 15 skills**; el **ciclo SDD + matriz
fase→agente con gates**; el modelo de memoria por rebanadas; el almacén `hybrid`; y el contrato de
resultado `status, summary, artifacts, risks, next, memory_delta`.

**Matriz del ciclo SDD (fases → líder / colaboradores / gate):**

| Fase | Líder | Colaboradores | Gate DevSecOps |
|---|---|---|---|
| Explore | RMV-requirements | RMV-architect, RMV-security | superficie de riesgo identificada |
| Propose | RMV-orchestrator | RMV-architect, RMV-cloud-architect | — |
| Spec | RMV-requirements | RMV-qa | seguridad como criterios de aceptación |
| Design | RMV-architect + RMV-cloud-architect | RMV-security, RMV-devops | threat model (STRIDE) + pipeline + confirmación de stack (greenfield) |
| Tasks | RMV-orchestrator | RMV-testing | tareas de seguridad inyectadas |
| Apply | RMV-developer | RMV-testing, RMV-documentation, RMV-vcs | secret-scan + SAST pre-commit + registro de hallazgos (sin crítico/alto abierto) |
| Verify | RMV-qa + RMV-code-review + RMV-security | RMV-testing, RMV-uat | SAST/DAST/SCA · smoke/UAT en vivo · registro de hallazgos cerrado · no push a main |
| Release/Archive | RMV-devops + RMV-release | RMV-documentation, RMV-vcs | supply-chain + sign-off · tag/changelog |

Incluye tres notas destacadas: **gate de stack greenfield**, **registro de hallazgos de seguridad**
(crítico/alto bloquea) y **prueba de usuario en vivo (UAT/smoke)**.

## 5) `CLAUDE.md` (instrucciones del harness)

Define el rol principal `RMV-orchestrator` (coordina, NO ejecuta). Reglas: standalone (skills `RMV-*`,
no los `sdd-*` legacy); ruteo desde `RMV.models.yaml` (claude→Agent, no-claude→`RMV_invoke`); paralelo en
una sola tanda; memory broker (inyectar solo la rebanada, persistir solo en `writes`); shift-left con gate
por fase; toda operación git por `RMV-vcs`. Convención de comentarios bilingüe. Bootstrap:
`cp .env.example .env`, `cd RMV.router && npm install`, verificar `RMV_health`/`RMV_list_models`/`node --test`.

## 6) VERSIONADO / VERSIONING

- `VERSION`: contenido `0.2.0`.
- `CHANGELOG.md` (Keep a Changelog + SemVer). `[0.1.0]` = scaffold (router + 14 skills + config + docs).
  `[0.2.0]` Added: almacén hybrid, gate de stack greenfield, registro de hallazgos (umbral crítico/alto),
  skill `RMV-uat` (roster 14→15); Fixed: timeout configurable del adaptador Ollama.

## 7) TOOLS (opcionales)

- `tools/validate-skills.mjs`: valida que cada `SKILL.md` tenga frontmatter con `name`, `description`,
  `metadata.model_binding`, `memory_reads`, `memory_writes`, y que `name` coincida con la carpeta.
- `tools/md_to_docx.py`: conversor liviano Markdown→Word (headings, listas, tablas, `**negrita**`,
  `` `código` ``, bloques ```) usando `python-docx`.

---

## ORDEN DE CONSTRUCCIÓN / BUILD ORDER

1. **Router + memoria primero** (el cimiento): `RMV.models.yaml`, `RMV.memory-map.yaml`,
   `RMV.router/` (config + server + 3 adaptadores + index), `.mcp.json`, `.env.example`, `package.json`.
   Escribe los **tests de adaptadores** y hazlos pasar (`node --test`).
2. **`RMV-orchestrator`** (la skill broker), luego las **14 skills especialistas** en orden del ciclo
   (backlog → requirements → architect → cloud-architect → security → developer → testing → qa → devops
   → vcs → code-review → documentation → release → uat).
3. **`CLAUDE.md` + `docs/HARNESS.md`** (proceso, matriz, gates, convención bilingüe).
4. **`VERSION` + `CHANGELOG.md`**, `.gitignore`, `tools/`.

## CRITERIOS DE ACEPTACIÓN / DONE WHEN

- [ ] `cd RMV.router && npm install && node --test` → todos los tests verdes (incluido el de timeout de Ollama).
- [ ] `RMV_health` reporta cada proveedor (`key_present`, y `reachable` para Ollama si está local).
- [ ] `RMV_list_models` lista los 15 roles con su binding, **sin exponer secretos**.
- [ ] Existen las 15 skills con frontmatter válido (`tools/validate-skills.mjs` pasa) y nombre = carpeta.
- [ ] El memory-map cubre los 15 roles con `reads`/`writes` coherentes con el namespacing.
- [ ] `docs/HARNESS.md` contiene la matriz de 8 fases con sus gates y las 3 notas (stack/hallazgos/UAT).
- [ ] No hay secretos en el repo; `.env` está en `.gitignore`; los commits son conventional y sin atribución AI.

## NOTAS DE DISEÑO QUE NO DEBES PERDER / DESIGN INVARIANTS

- El orquestador **delega**; mantiene su hilo liviano (context bundle mínimo = Charter + slices declarados).
- Paralelizar solo cuando NO hay dependencia de datos; si una salida alimenta otra, secuencial.
- Los agentes no-Claude no tienen herramientas: solo razonan; Claude ejecuta.
- Honestidad de entorno (UAT): si el runtime no está, `not-executable`; jamás un `pass` fingido.
- Almacén hybrid: ningún artefacto vive solo en memoria; siempre hay traza `.md` en git/PR.
