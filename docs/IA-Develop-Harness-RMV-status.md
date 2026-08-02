# IA Develop Harness (RMV) — Estado actual

> **Qué es este documento.** Refleja el harness **como es hoy**, no como se planeó.
> Para el diseño original, ver [IA-Develop-Harness-Plan.md](IA-Develop-Harness-Plan.md)
> (documento histórico, congelado).
>
> **Fuente de verdad:** este `.md`. El `.docx` es un export derivado — nunca se edita a mano.

| | |
|---|---|
| **Versión del harness** | v0.3.0 |
| **Fecha de corte** | 2026-08-02 |
| **Skills instaladas** | 22 versionadas + 1 huérfana |
| **Roles con binding** | 20 |
| **Proveedores activos** | Claude, Ollama, Kimi |

---

## 1. Arquitectura

Tres capas:

1. **Orquestación** — `rmv-orchestrator` (Claude Opus). Coordina, **no** ejecuta trabajo pesado.
   Actúa como *memory broker*: los subagentes nunca leen el store.
2. **Agentes especialistas** — 20 roles, cada uno con su skill y su binding de modelo.
3. **Ruteo de modelos** — `rmv.config/rmv.models.yaml` + servidor MCP `rmv-model-router`
   + adaptadores por proveedor.

### 1.1 Despacho por `execution_mode` (no por `provider`)

Este es el cambio más importante frente al plan original.

| `execution_mode` | Cómo se despacha | Tiene herramientas |
|---|---|---|
| `executor` | `Agent` tool nativo de Claude Code | Sí (FS, Bash, MCP) |
| `llm-pure` | MCP `rmv_invoke` del router | No — texto→texto |

**El `provider` NO determina el despacho.** Un rol puede ser `provider: claude` y
`execution_mode: llm-pure` (razona fuerte, no necesita tocar disco). Despachar por
provider mandaría roles que necesitan herramientas a LLMs pelados que no pueden actuar.

> ⚠️ **Divergencia conocida:** el `CLAUDE.md` del proyecto todavía describe el despacho
> por `provider`. Ver §6, hallazgo H-02.

---

## 2. Roster de roles y bindings

Estado real de `~/.claude/rmv/rmv.config/rmv.models.yaml` (la copia que **corre**).

### 2.1 Ciclo SDD

| Rol | Provider | Modelo | Modo | Nota de binding |
|---|---|---|---|---|
| `rmv-orchestrator` | claude | `claude-opus-4-8` | executor | Coordina y decide |
| `rmv-backlog` | ollama | `qwen2.5-coder:7b` | llm-pure | ⚠️ *fronterizo a probar* |
| `rmv-requirements` | ollama | `qwen2.5-coder:7b` | llm-pure | ⚠️ *fronterizo a probar* |
| `rmv-architect` | claude | `claude-opus-4-8` | executor | Decisiones arquitectónicas |
| `rmv-cloud-architect` | claude | `claude-opus-4-8` | executor | AWS / IaC |
| `rmv-security` | kimi | `kimi-k2.7-code` | llm-pure | Gatekeeper DevSecOps |
| `rmv-developer` | ollama | `qwen2.5-coder:7b` | llm-pure | Cabe en 8 GB, 40 tok/s medido |
| `rmv-debugging` | claude | `claude-sonnet-5` | executor | Causa raíz exige razonamiento |
| `rmv-testing` | ollama | `qwen2.5-coder:7b` | llm-pure | ⚠️ *fronterizo a probar* |
| `rmv-qa` | ollama | `qwen2.5-coder:7b` | llm-pure | El 14b desbordaba 8 GB |
| `rmv-devops` | claude | `claude-sonnet-5` | executor | CI/CD |
| `rmv-vcs` | claude | `claude-sonnet-5` | executor | Git por Bash — **debe** ser Claude |
| `rmv-code-review` | kimi | `kimi-k2.7-code` | llm-pure | Independiente de Claude |
| `rmv-judgment-day` | claude | `claude-opus-4-8` | executor | Síntesis de veredictos |
| `rmv-documentation` | ollama | `qwen2.5-coder:7b` | llm-pure | Tolera latencia local |
| `rmv-release` | claude | `claude-haiku-4-5-20251001` | llm-pure | |
| `rmv-uat` | claude | `claude-sonnet-5` | executor | Levanta la app — **debe** ser Claude |
| `rmv-uxui` | claude | `claude-sonnet-5` | executor | Puntos críticos UI/UX |
| `rmv-wireframe` | claude | `claude-sonnet-5` | executor | Escribe HTML vía FS |
| `rmv-data` | ollama | `qwen2.5-coder:7b` | llm-pure | ⚠️ *fronterizo a probar* |

### 2.2 Jueces de `rmv-judgment-day`

Revisión dual a ciegas con dos LLM **distintos**:

| Juez | Provider | Modelo | Temp | max_tokens |
|---|---|---|---|---|
| `judge_a` | kimi | `kimi-k2.7-code` | 1 | 16000 |
| `judge_b` | ollama | `qwen3:8b` | 0.2 | 16000 |

`judge_b` migró de `qwen2.5-coder:7b` a `qwen3:8b`: el 7b fallaba casos de control básicos
(división por cero, falso positivo ignorando contrato explícito); el 8b acertó **4/4** en la
misma evaluación. Es modelo de razonamiento — `max_tokens` generoso para no truncar el
`content` a mitad del pensamiento. Más lento (~15-20 min en la eval de 4 casos), aceptable
para un rol de Verify, no de hot path.

### 2.3 Skills sin binding de modelo

| Skill | Por qué |
|---|---|
| `rmv-comment-style` | Guía de estilo, no rol ejecutable |
| `rmv-skill-registry` | Corre fuera del ciclo SDD |

### 2.4 Defaults

```yaml
defaults:
  provider: claude
  model: claude-sonnet-5
  params: { temperature: 0.2, max_tokens: 4096 }
```

---

## 3. Proveedores y estado de salud

Verificado con `rmv_health` el 2026-08-02:

| Proveedor | Tipo | API key | Alcanzable |
|---|---|---|---|
| `ollama` | ollama (local) | ✅ | ✅ |
| `kimi` | openai-compatible | ✅ | ✅ |
| `claude` | anthropic | ❌ | — |
| `deepseek` | openai-compatible | ❌ | — |
| `openai-compatible` | genérico | ❌ | — |

Los roles `provider: claude` con `execution_mode: executor` **no** usan la API key: corren
por el `Agent` tool nativo. La key solo haría falta para un rol Claude en `llm-pure`.

> ⚠️ **"Alcanzable" no es "funciona".** `rmv_health` solo confirma que el endpoint responde:
> **no** valida los parámetros del binding ni los tiempos de generación reales. En esta misma
> sesión reportó `kimi` como alcanzable mientras **toda** invocación larga moría a los 303s por
> el bug del adaptador (H-09). Un smoke test corto tampoco sirve para validar un fix de timeout:
> termina muy por debajo del umbral y pasa siempre. La única verificación que cuenta es invocar
> el **adaptador real** con el **binding real** y una generación representativa del caso de uso.

### 3.1 Hardware local (límite real de los modelos Ollama)

| | |
|---|---|
| GPU | NVIDIA RTX 4060 Laptop — **8 GB VRAM** |
| RAM | 63 GB |
| CPU | AMD Ryzen 9 7940HX — 16C / 32T |

**La VRAM es el único cuello de botella.** Los 63 GB de RAM no compensan: lo que no cabe en
VRAM cae a CPU y el throughput se desploma. Presupuesto práctico de peso de modelo:
**≤ 6.5 GB** (el resto lo consume el KV cache del contexto).

Modelos Ollama instalados que **caben**: `qwen3:8b` (5.2 GB), `qwen2.5-coder:7b` (4.7 GB),
`qwen3:4b` (2.5 GB). `gemma4:12b` (7.6 GB) queda al filo. Todo lo demás del catálogo
(`qwen2.5:14b-q4` 9 GB, `gemma4:latest` 9.6 GB, `gemma4:26b` 17 GB, `qwen3.6` 23 GB) desborda.

### 3.2 Evaluación de modelos candidatos — 2026-08-01

> **Evaluador:** Claude (Opus 5), actuando como `rmv-orchestrator` en esta sesión.
> Evaluación diseñada, ejecutada y analizada por mí a pedido explícito del usuario.
> **Propuesta, no aplicada** — el ajuste de binding es decisión del humano.

**Caso de prueba.** Real, no sintético: el Spec del slice S01 de HRN-15 (esquema del log JSONL),
el mismo que `qwen2.5-coder:7b` reprobó en el gate. Tres puntos de diseño con respuesta
objetivamente correcta o incorrecta, más una restricción de privacidad.

**Condiciones.** VRAM libre 7.9 GB, sin modelos residentes, prompt idéntico para los tres.

| Criterio | `unsloth/gemma-4-12B-it-qat` UD-Q4_K_XL (6.9 GB) | `yuxinlu1/gemma-4-12B-coder-fable5` Q4_K_M (7.4 GB) | `qwen2.5-coder:7b` (4.7 GB, binding actual) |
|---|---|---|---|
| Completó | ❌ timeout >10 min | ✅ 4m 16s | ✅ ~2 min |
| Punto A (`attempt`) | ✅ `attempt_number` + justificación de por qué la clave compuesta falla | ❌ propuso `slice_id + fase`, que es **el problema, no la solución**; su esquema no tiene campo de intento | ❌ diluido a "¿qué campos adicionales?" |
| Punto B (filtrado) | ✅ `is_sdd` booleano, evita comparar nombres de skills | ⚠️ `fase: 'external'` **o** nulo — dos valores para lo mismo, ambiguo como filtro | ❌ `fase: "audit"` para `rmv-audit` y `rmv-improve`: la etiqueta colisiona con la skill que filtra |
| Punto C (tokens) | ✅ `null` en executor, justificado por integridad de tipo | ⚠️ `-1` como centinela; funciona pero mezcla dominio con valor | ❌ criterios contradictorios |
| Privacidad | ✅ campo sanitizado en el esquema | ✅ criterio con patrones API_KEY/PASSWORD/SECRET | ❌ ausente |
| Contradicciones internas | 0 | 0 | **Sí** — cruzó `Agent tool` con `llm-pure`, combinación inexistente |

**Medición de huella real (corrección al método).** La primera pasada evaluó calidad y peso en
disco, pero **no** la huella del modelo cargado ni el reparto CPU/GPU. Ese dato cambia el
veredicto y es el que hay que medir:

| Modelo | Disco | **Cargado** | CPU/GPU | Resultado en el caso real |
|---|---|---|---|---|
| `qwen2.5-coder:7b` (actual) | 4.7 GB | **~5.5 GB** | **0% / 100%** | Completa; calidad insuficiente |
| `unsloth/gemma-4-12B-it-qat` UD-Q4_K_XL | 6.9 GB | **8.0 GB** | 25% / 75% | Calidad ✅, cortado a 10 min |
| `yuxinlu1/gemma-4-12B-coder` Q4_K_M | 7.4 GB | ~8 GB | — | 4m16s; falló punto A |
| `bartowski/codegemma-7b` Q5_K_M | 6.1 GB | **10.0 GB** | 43% / 57% | **0 bytes en 10 min** |

**El peso en disco NO predice la huella.** `codegemma-7b` es el más liviano en disco (6.1 GB) y
el más pesado cargado (10.0 GB): Q5 engorda los tensores y su KV cache no baja de `num_ctx`
8192. En esta GPU, **ningún modelo por encima de ~5.5 GB cargado corre enteramente en VRAM**.

**Conclusión.**

- **`unsloth/gemma-4-12B-it-qat` (UD-Q4_K_XL) — mejor calidad, viable con castigo.** Único que
  resolvió los tres puntos sin contradicciones. Pero corre con **25% en CPU** de forma
  estructural: la lentitud no es circunstancial, es que no cabe. Requiere `timeout_ms` alto y
  `num_ctx` acotado en el binding (sin `num_ctx` explícito, Ollama toma 262144 por defecto y la
  huella sube a 9.0 GB con 56% en CPU, provocando `fetch failed` al cargar).
- **`yuxinlu1/...coder-fable5` — no apto para `rmv-requirements`.** Falló el punto A: repitió el
  problema (`slice_id + fase`) como si fuera la solución. Candidato a evaluar para
  `rmv-developer` con un caso de implementación — no probado para ese rol.
- **`bartowski/codegemma-7b` Q5_K_M — descartado.** No produjo salida en 10 minutos sobre el caso
  real. Huella de 10 GB, la peor de los cuatro.
- **Hallazgo transversal:** el modelo *instruct* superó al *coder* en trabajo de especificación.
  Los roles de razonamiento (requirements, backlog, testing, data) no quieren modelos afinados a
  código. Refuerza H-04.
- **Criterio de selección corregido:** filtrar por **huella cargado ≤ ~5.5 GB** (medida con
  `ollama ps`, no estimada), no por peso en disco. Para 8 GB de VRAM eso significa, en la
  práctica, modelos de 7–8B en Q4.

---

## 4. Servidores MCP

| MCP | Estado | Uso |
|---|---|---|
| `rmv-model-router` | ✅ activo (local) | Despacho de roles `llm-pure` |
| `n8n` | Externo | Automatizaciones (`rmv-devops`) |

**Retirados:** `figma` (HRN-13), `notion` (HRN-14).

Los conectores de la cuenta Claude (`mcp__claude_ai_*`) **no** son parte del harness y no se
gestionan en `.mcp.json`.

---

## 5. Reglas duras vigentes

### 5.1 Orquestación

- **MUST:** El orquestador coordina, no ejecuta. Un contexto de orquestador inflado degrada
  cada delegación posterior.
- **MUST:** Resolver el binding por rol y despachar por `execution_mode`.
- **MUST:** Memory broker — los subagentes **nunca** leen el store. Inyectar solo su rebanada
  (`reads`) y persistir su `memory_delta` solo en sus `writes`.
- **ALWAYS:** El Charter viaja con **toda** delegación.
- **MUST:** `project.language` se fija **una vez** al inicio en el Charter. Default: español
  colombiano (nunca voceo rioplatense).

### 5.2 Prohibición de auto-verificación

- **NEVER:** Asumir en silencio que una fase no usa el harness. Antes de ejecutar, autoverificar:
  ¿esta fase tiene rol RMV asignado? ¿Estoy por ejecutarla yo en vez de delegar? Si sí →
  **PARAR**, informar el desvío y **PREGUNTAR**. Aplica retroactivamente.
- **NEVER:** Verificar o revisar código escrito por uno mismo. Si un revisor delegado levanta un
  hallazgo sobre tu código, confirmarlo o descartarlo **no** te corresponde: sos parte interesada.
- **NEVER:** Un modelo chico detrás de un rol **no** es permiso para saltarse el rol. Es
  configuración del usuario.
- **NEVER:** Diferir gates de revisión "para el final" si eso deja trabajo propio sin revisar
  mientras se sigue construyendo encima.

> **Por qué.** El razonamiento *"esto ya está claro, solo hay que escribirlo"* es exactamente
> el que el harness existe para bloquear — siempre parece claro desde adentro.

### 5.3 Gates DevSecOps

- **NEVER:** Saltar un gate. Un hallazgo abierto **crítico o alto** bloquea el avance.
- **MUST:** Gate fail-closed — ante duda o error, el gate **no** pasa.
- **MUST:** `changes-requested` detiene el avance y **devuelve el slice** a la fase que produjo
  el documento. Consecuencia: un slice puede pasar por la misma fase más de una vez.
- Aprobación colapsada a **una firma**: Tech Lead vía review del PR de GitHub (HRN-14). La
  aprobación del cliente salió del harness — es un acto de negocio que el PM gestiona fuera.

### 5.4 Artefactos y memoria

- **MUST:** Almacén **hybrid** — cada artefacto de fase se persiste en engram **Y** como `.md`
  versionable bajo `{project}/docs/sdd/`. Un artefacto que vive solo en engram no tiene traza
  revisable en git.

### 5.5 Git

- **MUST:** Toda operación git la ejecuta `rmv-vcs`.
- **MUST:** Conventional commits, **sin** atribución AI.
- **MUST:** Gate secret-scan / SAST pre-commit.
- **NEVER:** Push directo a `main`.
- Cambios > ~400 líneas → PRs encadenados.

### 5.6 Convención de código y skills

- **MUST:** Comentarios de código **bilingües** (español + inglés).
- **MUST:** Skills del harness con prefijo `rmv-` y `metadata.author: RMV`. Excepción:
  `pyramid-brand`.
- **MUST:** `SKILL.md` en **inglés**, cuerpo 180–450 tokens (máximo duro 1000). Lo voluminoso
  va a `references/`.
- **MUST:** Reglas duras en formato parseable: `- **MUST:** <regla> — <por qué en una frase>.`
  (también `**NEVER:**`, `**ALWAYS:**`). El extractor las recoge **textuales** — nunca
  parafrasear un MUST al destilar.
- Idioma de humanos ≠ idioma de skills: la interacción y los docs exportados siguen
  `project.language`; las skills son inglés; los comentarios de código son bilingües.

---

## 6. Hallazgos abiertos

| ID | Severidad | Hallazgo | Detalle |
|---|---|---|---|
| **H-01** | ✅ **Cerrado** | **Divergencia entre las dos copias de `rmv.models.yaml` y `HARNESS.md`** | Resuelto por merge bidireccional el 2026-08-01. El global aportó los bindings correctos (`rmv-security`→kimi con `temperature: 1` y `max_tokens: 16000`; `executor` en architect, cloud-architect, debugging, devops, uxui). El repo aportó `HARNESS.md` con HRN-13 aplicado (Figma retirado, `rmv-wireframe` en su lugar) — **el global todavía tenía Figma y habría revertido HRN-13**. `rmv-release` se fijó en `claude-haiku-4-5-20251001` por decisión del usuario. Verificado: los tres archivos (`rmv.models.yaml`, `rmv.memory-map.yaml`, `HARNESS.md`) idénticos en ambas copias, y `rmv_list_models` confirma el estado en vivo. |
| **H-02** | 🔴 Alta | **`CLAUDE.md` documenta el despacho por `provider`** | Contradice a `rmv.models.yaml` y a la skill `rmv-orchestrator`, que despachan por `execution_mode`. |
| **H-03** | 🟠 Media | **`rmv-harness-audit` no está versionada** | Existe y corre desde `~/.claude/skills/`, pero nunca entró al repo. Si se pierde `~/.claude`, se pierde la skill. Trae `assets/run-audit-headless.ps1` y `register-task.ps1`. |
| **H-04** | 🔴 Alta | **`qwen2.5-coder:7b` es binding de 8 roles, varios marcados *"fronterizo a probar"*** | Severidad elevada de Media a Alta el 2026-08-02 por evidencia acumulada. (1) Como **autor**: reprobó el gate de Spec en HRN-15 (criterios de aceptación contradictorios, cruce de dimensiones acopladas). (2) Como **revisor**: ver H-07. (3) Había fallado casos de control en `judge_b`. Afecta a `rmv-backlog`, `rmv-requirements`, `rmv-testing`, `rmv-data`, `rmv-documentation`, `rmv-release`, `rmv-qa`, `rmv-developer`. Nota: `rmv-requirements` ya migró a `gemma-4-12B` y su intento 3 resolvió 3 de 4 puntos abiertos — precedente de que el binding, no el rol, era el techo. |
| **H-07** | 🔴 Alta | **Un rol de gate corriendo en modelo insuficiente produce un gate incoherente, que es peor que no tener gate** | Detectado el 2026-08-02 en el gate de Spec de HRN-15 S01, con `rmv-qa` en `qwen2.5-coder:7b`. La revisión emitió `REJECTED` pero con razonamiento no confiable: (a) su único hallazgo "bloqueante" (CA-6 sin RF que lo respalde) es **falso** — CA-6 sí mapea a RNF-1; (b) usó la sección "no bloqueantes" para listar cuatro criterios que en realidad **aprobaba**, invirtiendo el significado de la sección; (c) **se autocontradice**: la tabla de cobertura afirma "PUNTO A → CA-4" y dos líneas después declara que el punto A no tiene criterio asociado. Acertó en el fondo (C y D sin cobertura de CA) por camino equivocado. **Por qué es estructural y no un caso de H-04:** un gate es el mecanismo que autoriza el avance; si su veredicto no es auditable, el harness pierde justamente la garantía que los gates existen para dar, y un `REJECTED` correcto por azar no es distinguible de uno incorrecto. Contraste en la misma corrida: `rmv-security` (kimi-k2.7-code) sobre el mismo Spec produjo hallazgos trazables y encontró lo que nadie más vio — que el campo `resultado` persiste la salida cruda del modelo y puede regurgitar los mismos secretos que el punto D decidió excluir del `prompt`. Mitigación propuesta: los roles que actúan como gate (`rmv-qa`, `rmv-code-review`, `rmv-security`, jueces de `rmv-judgment-day`) exigen binding con capacidad de revisión demostrada; `rmv-qa` es el candidato inmediato a re-binding. |
| **H-05** | 🟡 Baja | **`IA-Develop-Harness-Plan.docx` desactualizado** | Export de junio, dos versiones menores atrás. Queda como documento histórico. |
| **H-06** | 🔴 Alta | **No existe mecanismo de sincronización entre las dos copias del harness** | El harness vive en `~/.claude/rmv/` (la que **ejecuta**) y en el repo (la **versionada**), sin symlink, script de deploy ni verificación automática. El drift es silencioso y bidireccional: H-01 mostró que **cada copia tenía cambios que la otra no**, y que copiar en un solo sentido habría destruido trabajo (HRN-13). No hay regla escrita que exija la sincronización — solo un registro de memoria que documenta el problema. **Estado al 2026-08-02: las dos copias están idénticas** en `rmv.config/`, `rmv.router/` (excluyendo `node_modules`) y `tools/`, tras una sincronización **manual** con diff previo archivo por archivo. Lo que se movió: `rmv.router/package.json` (el global no tenía `engines: node >=22.0.0`, se llevó del repo al global); `tools/validate-skills.mjs` (faltaba en el global, se copió del repo); `rmv.config/rmv.ports.yaml` (registro central de puertos por proyecto que existía **solo** en el global y sin versionar — se llevó al repo y se versionó en el commit `f512c02`, por decisión explícita del usuario). Además se borraron dos residuos: `rmv.router/test-out.txt` en el global (salida de una corrida de tests) y la carpeta vacía `docs/sdd/HRN-15-observability` en el repo (resto de un intento previo, sin trackear — no confundir con `hrn-15-observabilidad`, que es la real y sí está versionada). **El hallazgo sigue ABIERTO:** sincronizar una vez a mano no es un mecanismo; sin symlink, script ni verificación automática el drift vuelve a ser posible desde el próximo cambio. Mitigación propuesta: script de sync con diff previo obligatorio, o symlink. Candidato natural a hallazgo de `rmv-improve`. |
| **H-09** | ✅ **Cerrado** | **El adaptador `openai-compatible` moría a los 303s en toda generación larga** | Detectado y resuelto el 2026-08-02. Síntoma: `TypeError: fetch failed` opaco, sin status HTTP, siempre a los ~303 segundos, con cualquier rol ruteado a Kimi. **Causa raíz:** `UND_ERR_HEADERS_TIMEOUT` de undici — un límite de 300s sobre el tiempo hasta el **primer byte de cabeceras**, independiente del `AbortSignal.timeout` que el adaptador ya usaba y que **no puede subirlo**. `kimi-k2.7-code` razona en `reasoning_content` sin emitir nada, así que toda generación de más de 5 minutos se cortaba. **Fix:** cambiar la petición a `stream: true` y consumir el stream SSE; con streaming el servidor manda cabeceras de inmediato (2.2s medido) y el límite deja de aplicar. No requirió dependencias nuevas. **Verificación de extremo a extremo** contra el endpoint real, con adaptador y binding reales: completó en **311.2s con 27.067 caracteres** y `finish_reason: stop`, superando el umbral donde antes moría siempre. Suite del router **53 → 67 tests**. Commit `ef6b473`. **Lección de método:** el diagnóstico costó tres reinicios de Claude Code por hipótesis afirmadas sin reproducir — se atribuyó el fallo al proceso MCP con código viejo, al `temperature` del YAML y al tamaño del prompt; las tres eran falsas. La causa real apareció al primer intento en cuanto se reprodujo invocando el adaptador real con el binding real, en vez de razonar sobre el código. **Reproducir antes de diagnosticar.** |
| **H-08** | ✅ **Mitigado** | **Los artefactos SDD no se estaban persistiendo, y se perdió trabajo real** | Los cinco primeros intentos del Spec de S01 vivieron solo en el contexto de la conversación y se perdieron: no existía `docs/sdd/hrn-15-*/` ni entrada de HRN-15 en el backlog. Viola la regla hybrid del harness, que exige cada artefacto de fase en engram **Y** como `.md` versionable en `docs/sdd/`. Es especialmente grave porque es exactamente la pérdida que HRN-15 existe para prevenir. **Mitigado el 2026-08-02**: el Spec y el threat model quedaron persistidos y versionados, y HRN-15 quedó registrado en el backlog. Queda como recordatorio de que el artefacto se escribe a disco **antes** de considerarse producido. |

---

## 7. Ciclo SDD

```
Explore → Propose → Spec → Design → Tasks → Apply → Verify → Release/Archive
```

Cada fase aplica su gate DevSecOps. Un `changes-requested` devuelve el slice a la fase que
produjo el documento.

**Unidad de trabajo: el slice.** `rmv-backlog` registra los slices; el orquestador crea una
card por slice; los artefactos se persisten por slice bajo `docs/sdd/`.

---

## 8. Trabajo en curso

**HRN-15 — Observabilidad y auto-mejora del harness.** Charter aprobado, partición validada
(S01 = log + instrumentación; S02 = `rmv-audit` + `rmv-improve`, depende de S01).

**El Spec de S01 está APROBADO** por el gate de `rmv-security`, tras tres rondas de rework en
la misma sesión. Artefactos persistidos en `docs/sdd/hrn-15-observabilidad/`: `s01-spec.md` y
`threat-model.md` (artefacto propio, extraído del Spec por exigencia de las reglas duras).

Contenido: 9 RF, 7 RNF, 28 CA, 19 amenazas STRIDE (3 CRITICAL, 6 HIGH, 9 MEDIUM, 1 LOW; 18 OPEN
+ 1 ACCEPTED). Ningún CRITICAL ni HIGH con fase límite Spec — por eso el gate aprobó.

Recorrido de los tres reworks (útil como registro):

- **Ronda 1** cerró: modelo de amenazas STRIDE con registro de hallazgos, secret-scan en
  pre-commit que **rechaza** el commit, purga de supuestos Unix (la plataforma es
  Windows/NTFS), contador `attempt` persistente, rotación determinista, redacción de 6
  categorías, definición formal de "Instrucción de Tarea", append-only con CA que lo verifica.
- **Ronda 2** cerró: H-005 (el lock se auto-saboteaba: era un archivo vacío cuyo `mtime` no se
  refresca mientras el propietario trabaja, y la sección crítica leía 50 MiB; un propietario
  vivo pero lento perdía su lock y se rompía la unicidad de `attempt`), H-004 (contradicción
  entre retención de 30 días y rotación solo por tamaño), H-003 (clave `role_kind` redundante
  con el `execution_mode` que el YAML ya declara), H-002 (vocabulario de estados).
- **Ronda 3** cerró: H-007 (RF-8.4 afirmaba una cobertura que RF-8.6 no daba — un sidecar
  atrasado no disparaba reconstrucción y producía `attempt` duplicado), H-008 (la poda del
  sidecar borraba la corrida en curso), H-006 (la guarda de 300s contra PID reciclado no tenía
  CA que la verificara).
- **Ronda 4** cerró: H-009 (si el proceso moría dentro de la rotación, la reconstrucción
  partía de un activo vacío y reiniciaba `attempt` en 1).

Decisiones de diseño que quedaron fijadas:

- Sidecar de contadores (`rmv-execution.counters.json`) que saca la lectura del log de 50 MiB
  de la sección crítica. El log sigue siendo la única fuente de verdad; el sidecar es índice
  derivado y reconstruible, anclado por `log_size` para detectar desincronización.
- El lock lleva `{pid, acquired_at, host}` dentro y valida liveness con
  `Get-Process`/`tasklist`, nunca con señales POSIX. Regla dura: proceso vivo → lock válido sin
  importar su antigüedad.
- Rotación con dos disparadores obligatorios (tamaño ≥50 MiB, antigüedad >30 días de la
  primera línea), siempre por movimiento del archivo completo.

**Hallazgo abierto no bloqueante:** H-010 (LOW, fase límite Design) — el identificador
`RNF-4.5` designa dos operaciones distintas. Defecto de rotulación, no de contenido normativo.

**Próximo paso:** fase Design de S01.

| Slice | Contenido | Estado |
|---|---|---|
| S01 | Log de ejecución JSONL + instrumentación de las 22 skills | Spec aprobado |
| S02 | Skills `rmv-audit` (audita el ciclo SDD) + `rmv-improve` (audita el harness, absorbe `rmv-harness-audit`) | Bloqueado por S01 |

Decisiones abiertas: binding de `rmv-requirements` y de `rmv-documentation` (ambas dependen
de la evaluación de modelos nuevos en curso).

### 8.1 Bug del router — Kimi moría a los 303s en respuestas largas

**Resuelto en el commit `ef6b473`** (detalle completo y lección de método en §6, hallazgo
H-09). Causa raíz: `UND_ERR_HEADERS_TIMEOUT` de undici — un límite de 300s sobre el tiempo
hasta el primer byte de **cabeceras**, independiente del `AbortSignal.timeout` y que este no
puede subir. Se arregló cambiando el adaptador a `stream: true` y consumiendo el stream SSE.

Verificado de extremo a extremo contra el endpoint real: completó en 311.2s con 27.067
caracteres y `finish_reason: stop`, superando los 303s donde antes moría siempre. Suite del
router 53 → 67 tests.

**Nota para no repetir el error de validación:** `rmv_health` reporta "reachable" y eso **no**
prueba que una invocación real funcione — no valida parámetros ni tiempos de generación. Y un
smoke test corto tampoco prueba un fix de timeout, porque termina muy por debajo del umbral.
Ver la advertencia de §3.

### 8.2 Estado operativo del harness

**Copias sincronizadas.** Al 2026-08-02 las dos copias del harness (`~/.claude/rmv/` y el
repo) están **idénticas** en `rmv.config/`, `rmv.router/` (excluyendo `node_modules`) y
`tools/`, tras una sincronización manual con diff previo. El mecanismo automático sigue sin
existir — ver H-06, que permanece abierto.

> ⏳ **Pendiente operativo: hay que reiniciar Claude Code.** El proceso MCP del router carga el
> código una sola vez, al arrancar. Hasta que se reinicie, `rmv_invoke` **sigue ejecutando el
> adaptador viejo en memoria** y las generaciones largas por Kimi siguen muriendo a los 303s,
> aunque el fix ya esté en disco, commiteado y verificado.
>
> Contexto útil para no confundirse: la **configuración** (`rmv.models.yaml`) se relee en cada
> invocación, así que un cambio de binding aplica al instante. El **código** del router
> (`adapters/`, `config.mjs`) **no** — ese exige reinicio.

---

## 9. Mantenimiento de este documento

1. Este `.md` es la fuente. El `.docx` se **genera** desde aquí.
2. Actualizar tras: cambio de binding, alta/baja de skill, cambio de regla dura, cierre de
   hallazgo, bump de versión.
3. Los hallazgos de §6 se cierran con evidencia, no por antigüedad.
