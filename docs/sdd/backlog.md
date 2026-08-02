# Backlog — IA Develop Harness v0.5.x

> Fecha: 2026-06-18
> Priorización: valor × riesgo / esfuerzo

## HRN-01 — Script de onboarding `[DONE]` ★★★

**Prioridad**: 1 — Mayor barrera de adopción; esfuerzo medio, riesgo bajo.

Script cross-platform (PowerShell + Bash/sh) que instala el harness en un comando.

**Criterios de aceptación**:
- El equipo instala con un comando: `gh release download --repo rolmymv/rmv-harness --pattern "*.tar.gz" --pattern "SHA256SUMS" && sha256sum --check SHA256SUMS && bash install.sh` (Unix) o el equivalente PowerShell con `Get-FileHash`
- El script verifica el hash SHA256 del tarball antes de ejecutar nada — pipe-to-shell sin verificación está prohibido (R5)
- Valida prerequisitos: Node >= 22, gh CLI autenticado con acceso al repo, engram (warning si falta, no error)
- Muestra resumen de qué instaló y qué falta configurar (env vars pendientes)
- Idempotente: re-ejecutar detecta versión instalada y actualiza o salta sin romper nada
- El release publica `SHA256SUMS` junto al tarball (R3 — integridad mínima: sha256sum verificable por el script)

---

## HRN-02 — Skill discovery automático `[DONE]` ★★★

**Prioridad**: 2 — Mejora UX en cada sesión; esfuerzo medio, riesgo bajo.

Hook o mecanismo que detecta las skills disponibles en `~/.claude/skills/` al inicio de sesión.

**Criterios de aceptación**:
- Al iniciar Claude Code, las skills `rmv-*` están disponibles sin comando manual
- Nuevas skills agregadas al directorio se detectan en la próxima sesión
- No añade latencia perceptible al arranque

---

## HRN-03 — README público estructurado `[DONE]` ★★

**Prioridad**: 3 — Comunica arquitectura y valor diferencial; esfuerzo bajo, riesgo nulo.

README.md que describe el harness: arquitectura, roles, ciclo SDD, DevSecOps y cómo arrancarlo.

**Criterios de aceptación**:
- Explica los 18 roles y el ciclo SDD en < 2 pantallas
- Tiene tabla de proveedores y cómo configurar cada uno
- Incluye diagrama de arquitectura (ASCII)
- Referencia el script de onboarding (depende de HRN-01)

---

## HRN-04 — Portabilidad del router (transport dual stdio/HTTP-SSE) `[DONE]` ★★★

**Prioridad**: 4 — Amplia alcance del harness a 4 entornos agénticos; esfuerzo alto, riesgo alto.

Transport dual stdio/HTTP-SSE para operar `rmv-model-router` en Claude Code, VS Code Copilot,
Hermes Agent y Google Antigravity sin cambios de API ni config existente.

**Criterios de aceptación**:
- Transport dual activado por `RMV_TRANSPORT=http`; stdio por defecto — ✅
- Bind HTTP-SSE exclusivo a loopback (`127.0.0.1`) — ✅
- Validación de `RMV_MODELS_PATH` al startup con `exit(1)` y mensaje accionable — ✅
- Registros de config para VS Code (`.vscode/mcp.json`), Hermes y Antigravity — ✅
- 15/15 tests pass; secret-scan PASS; security gate PASS; backward compat confirmada — ✅

---

## HRN-05 — Orquestación multi-agente sin Agent tool `[DONE]` ★★

**Prioridad**: 5 — Desacopla el harness de la herramienta nativa `Agent` de Claude Code,
habilitando coordinación de 14 roles `llm-pure` desde cualquier entorno agéntico.

Implementación del campo `execution_mode` (llm-pure | executor) en `rmv.models.yaml`. Los 14
roles LLM-puros son invocables vía `rmv_invoke` desde cualquier entorno. Los 4 roles `executor`
(rmv-orchestrator, rmv-vcs, rmv-uat, rmv-figma) siguen requiriendo `Agent tool` → HRN-06.

**Criterios de aceptación**:
- `execution_mode` en los 18 roles del YAML — ✅
- `resolveBinding` expone `executionMode` — ✅
- `rmv_list_models` incluye `execution_mode` — ✅
- `rmv_invoke` rechaza roles executor con `EXECUTOR_ROLE` — ✅
- 19/19 tests pass; secret-scan PASS; backward compat confirmada — ✅

---

## HRN-06 — Executor bridge: portabilidad de roles executor `[FROZEN]` ★

**Estado**: CONGELADO el 2026-06-19. Design completo (`docs/sdd/hrn-06-executor-bridge/`).
Sirve al requerimiento accidental #9 (IDE/agentes libres del dev). La empresa puede FORZAR
IDE/agentes aprobados, así que la portabilidad de executors no es prioridad de negocio.
Se descongela solo si un cliente real exige correr el harness fuera de Claude Code.

Los roles `executor` necesitan herramientas reales (Bash, FS, MCP figma-console). Para operar
desde Copilot/Hermes/Antigravity se necesita un "executor bridge": un proceso local accesible
vía MCP-over-SSE que ejecute herramientas en el entorno del desarrollador.

---

# Reorientación a producto de negocio (2026-06-19)

> Visión: marco de desarrollo asistido por IA, metodología eficaz, costo de tokens minimizado,
> resultados de calidad con modelos pagos/locales. Cliente: empresa NO experta en desarrollo,
> con un Tech Developer Lead que supervisa developers remotos asistidos por IA. Cloud: AWS-first,
> GCP cuando el cliente lo pide. Meta final (#10): el harness como producto vendible.

> Stack canónico adoptado: **Serverless TS full-stack** — Next.js/React+TS (frontend),
> AWS Lambda + API Gateway (backend), DynamoDB / Aurora Serverless v2 (datos), AWS CDK en TS (IaC).
> Escala a cero en costo inicial, crece con la demanda.

## HRN-08 — Client Approval Pack: entregables para el cliente `[DONE]` ★★★

**Prioridad**: 1 (Fase A) — Requerimiento #2. Valor visible inmediato y base de lo vendible (#10).

De cada fase clave del ciclo SDD se DERIVA un documento que un cliente NO-técnico entiende y
firma — traducción de los artefactos SDD técnicos al lenguaje del cliente, sin jerga (STRIDE,
SAST, etc.). No duplica los `.md` técnicos: los transforma.

**Criterios de aceptación**:
- De *Requirements* → "Alcance del proyecto" (qué se construye, qué no)
- De *Design* → "Wireframes + arquitectura en lenguaje claro"
- De *Verify* → "Acta de entrega"
- Cada documento incluye un bloque de estado de aprobación (interfaz para HRN-07, vacío por ahora)
- En el idioma del cliente, sin jerga técnica; un humano no-técnico lo aprueba

---

## HRN-07 — Gate de doble aprobación humana (Tech Lead + Cliente) `[DONE]` ★★★

**Prioridad**: 2 (Fase A) — Requerimiento #3. El corazón del modelo operativo.

Gate de primera clase donde el flujo SE DETIENE hasta dos firmas: Tech Lead (¿técnicamente
correcto?) y Cliente (¿es lo que pedí?). Estados `pending`/`approved`/`changes-requested`,
con trazabilidad de quién aprobó qué y cuándo. Rellena el bloque de aprobación de HRN-08.

**Criterios de aceptación**:
- Gate bloqueante con doble firma (Tech Lead + Cliente) en fases de aprobación
- Estados y trazabilidad (autor, fecha, versión aprobada)
- Integra con los documentos de HRN-08

---

## HRN-09 — Stack canónico Serverless TS + escalado incremental `[DONE]` ★★★

**Prioridad**: 3 (Fase A) — Requerimientos #4 y #5. Consistencia para developers distribuidos.

EL stack por defecto como artefacto vivo: ADRs base + plantilla IaC (AWS CDK en TS) que arranca
serverless (costo ~$0) y escala con la demanda. AWS-first; GCP como variante documentada.

**Criterios de aceptación**:
- Stack canónico definido (front, back, datos, IaC) con un ADR por capa
- Patrón "start small → scale": serverless que escala a cero y crece con la demanda
- Variante GCP documentada para cuando el cliente lo pide
- `rmv-architect` usa el stack canónico por defecto en greenfield

---

## HRN-10 — Onboarding de proyecto-cliente `[BACKLOG]` ★★

**Prioridad**: 4 (Fase B) — Habilita multi-cliente para el producto (#10).

Comando que arranca un nuevo proyecto-cliente con su Charter, su stack y su tablero limpio.

---

## HRN-11 — Packaging del harness como producto `[BACKLOG]` ★★

**Prioridad**: 5 (Fase B) — Requerimiento #10. El harness como producto vendible.

Licenciamiento, versionado del propio harness, docs de venta, separación producto vs. config privada.

---

## HRN-12 — Automatización de aprobaciones: Portal Notion `[SUPERSEDED por HRN-14]` ★★★

> **SUPERSEDED (2026-07-17):** HRN-14 retiró Notion del harness. La superficie Notion del
> gate (publicación de página + firma del cliente vía dropdown) se eliminó; el gate quedó de
> UNA firma (Tech Lead vía PR de GitHub). La aprobación del cliente ya no vive en el harness
> (la gestiona el PM afuera). El módulo `rmv.approvals/` sobrevive con solo la superficie
> GitHub. El registro histórico de HRN-12 se conserva abajo como trazabilidad.


**Prioridad**: complemento directo de HRN-07/08 (Fase A). Convierte el gate de doble aprobación
(hoy proceso manual del orquestador) en sincronización automática entre git, GitHub y Notion.

Implementa las superficies de firma definidas en HRN-07 DD-7, y CENTRALIZA la experiencia del
cliente en Notion: el cliente lee Y firma el documento en un solo lugar (Notion como portal del
cliente). El `.md` en git sigue siendo la fuente canónica; Notion espeja el documento + captura
la firma. Esto reduce la necesidad de una mini-app de aprobación propia (la cubre Notion hoy) y
refuerza el #10 (Notion como portal de cliente listo para vender).

**Criterios de aceptación**:
- El orquestador PUBLICA el documento del Approval Pack (`solution.md`, etc.) como página Notion
  renderizada y legible para el cliente — derivada del `.md` canónico, no sustituta
- El cliente LEE y FIRMA en Notion (dropdown de estado `pending → approved`) — una sola superficie
- El orquestador LEE el estado del review del PR (Tech Lead, vía `gh`/API) y el dropdown de Notion
  (Cliente, vía `mcp__notion__*`) y ESCRIBE `approvals.md` automáticamente (espejo versionado)
- `changes-requested` en cualquiera de las dos superficies mapea al gate y detiene el avance
- Firma por versión: si el documento cambia, las firmas se invalidan (DD-5 de HRN-07)
- Degradación best-effort: ausencia de superficie NUNCA equivale a `approved`; sin Notion →
  `awaiting-approval` + `notion: skipped`; sin `gh` → firma del Tech Lead manual con traza
- Manejo seguro de tokens (`NOTION_TOKEN`, auth de `gh`): sin secretos en git, sin logs de tokens
- 100% tests pass; security gate PASS (es código que toca API externa + escribe git)

> SDD completo (Explore→Propose→Spec→Design→Tasks→Apply→Verify). Es código de orquestación real
> con superficie de error y seguridad (3 sistemas, tokens, permisos), NO solo plantillas.

---

## HRN-13 — Retirar Figma → wireframes HTML `[IN PROGRESS]` ★★

**Prioridad**: retiro de dependencia externa. Simplifica el harness y elimina la cuenta Figma
+ `FIGMA_API_KEY` como prerequisito, sin perder el gate de validación de cliente.

Retiro total de Figma (MCP + skill `rmv-figma` + env + menciones). Nueva skill `rmv-wireframe`
(executor) que lee el `ux-spec`, aplica `frontend-design` y produce wireframes como **HTML
self-contained** en `docs/sdd/{change}/wireframes/`, enlazados desde `solution.md`. El dev los
abre en un navegador o los carga manualmente en una herramienta de diseño (fuera del harness).

**Criterios de aceptación**:
- Ninguna referencia viva a Figma en config/skills/docs operativos (históricos conservados)
- Skill `rmv-wireframe` (author RMV, inglés, reglas MUST/NEVER) que lee `ux-spec` y produce `.html`
- HTML self-contained (CSS/JS inline, sin CDNs), abre offline en browser
- `.html` en `docs/sdd/{change}/wireframes/`, enlazado desde `solution.md` (Approval Pack intacto)
- Gate de validación de cliente sigue **bloqueante** (Design → Tasks)
- `.mcp.json` sin server `figma`; el harness arranca sin `FIGMA_API_KEY`

---

## HRN-14 — Retirar Notion → gate de una firma `[IN PROGRESS]` ★★★

**Prioridad**: retiro de dependencia externa + corrección de modelo. Simplifica el gate de
aprobación y elimina la cuenta Notion + `NOTION_TOKEN` como prerequisito.

Retiro total de Notion (MCP + superficie `notion-doc.mjs` + render + reference `rmv-notion-mirror.md`
+ env). El gate de doble aprobación se colapsa a **una firma: el Tech Lead vía review del PR de
GitHub**, preservando la invariante fail-closed. La aprobación del CLIENTE se elimina del harness:
el harness nunca está expuesto al cliente; su aprobación es un acto de negocio que el PM gestiona
FUERA, con los documentos del Client Approval Pack como insumo.

**Criterios de aceptación**:
- Gate `evaluateGate` abre solo con la firma del Tech Lead `approved` sobre la versión vigente (fail-closed)
- Sin superficie ni lógica de firma de cliente en `rmv.approvals/`
- Notion retirado por completo (MCP, `notion-doc.mjs`, render, reference, `NOTION_TOKEN`)
- Tests fail-closed conservados (baseline 33 → 25 sin regresión de cobertura de seguridad); suite verde
- Approval Pack sigue como insumo del PM; su bloque de aprobación refleja UNA firma
- Ninguna referencia viva a Notion en config/skills/código/docs operativos (históricos conservados)
- Gate `rmv-security` sobre `state.mjs` aprobado

---

## HRN-15 — Observabilidad y auto-mejora del harness `[IN PROGRESS]` ★★★

**Prioridad**: cierra el punto ciego de trazabilidad del harness. En cuatro ocasiones, agentes
delegados reportaron causas raíz FALSAS con alta confianza (ej. atribuir tests rojos a un commit
no relacionado); las cuatro se detectaron verificando, no confiando, y hoy no queda rastro de esos
episodios en ningún artefacto.

Tres piezas, particionadas en dos slices:

### S01 — Log de ejecución JSONL append-only `[IN PROGRESS]`

Log único que escriben TODAS las skills, más la instrumentación que lo alimenta. Es el artefacto
que captura los episodios de causa raíz falsa para que dejen de perderse.

**Criterios de aceptación**:
- Campos mínimos no negociables por línea: `timestamp`, `tokens`, `prompt`, `resultado`, `fase`, `slice_id`
- Registros cortos y específicos, sin palabras innecesarias
- Contador `attempt` resuelto con read-then-append bajo lock exclusivo, apoyado en sidecar de
  contadores (`rmv-execution.counters.json`) que saca la lectura del log de 50 MiB de la sección
  crítica; el log sigue siendo la única fuente de verdad, el sidecar es índice derivado y reconstruible
- Lock con `{pid, acquired_at, host}`, liveness validado con `Get-Process`/`tasklist` (Windows,
  nunca señales POSIX); proceso vivo → lock válido sin importar su antigüedad
- Rotación determinista por tamaño (≥50 MiB) o antigüedad (>30 días de la primera línea), siempre
  por movimiento del archivo completo; el archivo activo nunca se poda línea a línea
- ACL vía `icacls` (Windows/NTFS), nunca `chmod` ni modos POSIX
- Reutiliza la clave `execution_mode` ya declarada en `rmv.models.yaml`; ninguna clave nueva

### S02 — Skills de auditoría y mejora `[BACKLOG]` — depende de S01

Dos skills fuera del ciclo SDD que consumen el log de S01:
- `rmv-audit`: audita el ciclo SDD ejecutado, corre post-Release.
- `rmv-improve`: audita y mejora el HARNESS mismo, cadencia semanal, PROPONE pero NUNCA APLICA;
  absorbe la actual `rmv-harness-audit`.

---

## Ledger

| Fecha | Evento |
|-------|--------|
| 2026-06-17 | Charter creado. Backlog inicial con 4 slices post-análisis comparativo. |
| 2026-06-17 | HRN-01, HRN-02, HRN-03: READY. HRN-04: BACKLOG. |
| 2026-06-17 | HRN-01, HRN-02, HRN-03: ciclo SDD completo. Released as v0.3.1. HRN-04: remains BACKLOG. |
| 2026-06-18 | HRN-04 promovido a READY e iniciado. Transport dual stdio/HTTP-SSE, 4 entornos. |
| 2026-06-18 | HRN-04: ciclo SDD completo — 15/15 tests, todos los gates pasados. Released as v0.4.0. HRN-05 añadido al backlog. |
| 2026-06-18 | HRN-05 promovido a READY e iniciado. execution_mode field, 14 roles llm-pure portables. |
| 2026-06-18 | HRN-05: ciclo SDD completo — 19/19 tests, todos los gates pasados. Released as v0.5.0. HRN-06 añadido al backlog. |
| 2026-06-19 | Pivote estratégico: harness → producto de negocio. HRN-06 CONGELADO (sirve a req #9 accidental). Stack canónico = Serverless TS. Backlog reordenado: Fase A (HRN-08 Approval Pack, HRN-07 doble gate, HRN-09 stack), Fase B (HRN-10 onboarding, HRN-11 packaging). HRN-08 iniciado. |
| 2026-06-19 | HRN-08 DONE (SDD liviano): 3 plantillas en templates/client-pack/ (scope, solution, delivery) + regla de generación en docs/HARNESS.md. DD-6 diagramas agnósticos. Bloque de aprobación como interfaz para HRN-07. |
| 2026-06-19 | HRN-07 DONE (SDD liviano): gate de doble aprobación. approvals.template.md (fuente de verdad de firmas), regla en docs/HARNESS.md + tabla del ciclo (Spec→gate Alcance, Design→gate Solución que absorbe wireframe). Firma humana por versión, changes-requested, awaiting-approval en CI. HRN-07+08 van en un mismo PR. |
| 2026-06-19 | HRN-07 DD-7 (superficies de firma): Tech Lead firma con botón Approve del PR de GitHub; Cliente firma con dropdown en página Notion. approvals.md = espejo que el orquestador escribe leyendo ambas superficies (el humano nunca lo edita a mano). Ausencia de superficie ≠ approved. Mini-app de aprobación = evolución futura (#10). |
| 2026-06-19 | HRN-12 DONE (SDD completo): módulo rmv.approvals/ automatiza el gate. state.mjs fail-closed, security.mjs (sanitize tokens + identidad), surfaces/{github-pr,notion-doc}, render/{mermaid,md-to-blocks}, approvals-file, index (syncApprovals idempotente). 33/33 tests verde, secret-scan PASS. Hexagonal: puertos inyectables. Pendiente: commit en branch propia feat/hrn-12-approval-automation + PR. |
| 2026-07-17 | HRN-13 iniciado: retiro total de Figma (MCP + skill `rmv-figma` + `FIGMA_API_KEY`). Nueva skill `rmv-wireframe` (executor) genera wireframes HTML self-contained desde el `ux-spec` + `frontend-design`, enlazados desde `solution.md`. Gate de validación de cliente sigue bloqueante; cambia solo el medio (Figma → HTML). SDD: Explore + diseño consolidado (Propose+Spec+Design+Tasks) en `docs/sdd/hrn-13-wireframe-html/`. |
| 2026-07-17 | HRN-13 DONE: mergeado en PR #15. Figma fuera del harness; wireframes = HTML self-contained. |
| 2026-07-18 | HRN-14 iniciado: retiro total de Notion (MCP + superficie `notion-doc.mjs` + render + reference + `NOTION_TOKEN`). Gate de doble aprobación colapsado a UNA firma (Tech Lead vía PR de GitHub), fail-closed preservado. Aprobación del cliente eliminada del harness (la gestiona el PM afuera). HRN-12 marcado SUPERSEDED. Tests 33→25 sin regresión de seguridad. SDD: Explore + diseño consolidado en `docs/sdd/hrn-14-retire-notion/`. Gate rmv-security sobre `state.mjs`. |
| 2026-08-02 | HRN-15 iniciado: observabilidad y auto-mejora del harness. Motivación: cuatro episodios documentados de causa raíz falsa reportada con alta confianza por agentes delegados, sin rastro en ningún artefacto. Particionado en S01 (log de ejecución JSONL append-only que escriben todas las skills) y S02 (skills `rmv-audit` y `rmv-improve`, fuera del ciclo SDD, dependientes de S01). SDD en `docs/sdd/hrn-15-observabilidad/`. |
| 2026-08-02 | HRN-15 S01: Spec APROBADO por el gate de `rmv-security` tras tres rondas de rework. Contenido: 9 RF, 7 RNF, 28 CA, 19 amenazas STRIDE (3 CRITICAL, 6 HIGH, 9 MEDIUM, 1 LOW; 18 OPEN + 1 ACCEPTED); ningún CRITICAL/HIGH con fase límite Spec. Hallazgo abierto no bloqueante H-010 (LOW, fase límite Design): `RNF-4.5` designa dos operaciones distintas, defecto de rotulación a corregir en Design. Artefactos: `s01-spec.md`, `threat-model.md`. Próximo paso: fase Design de S01. |
