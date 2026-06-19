# HRN-12 — Propose: Automatización de aprobaciones (Portal Notion)

> Fecha: 2026-06-19 · SDD completo · Fase: Propose · Depende de: HRN-07, HRN-08

---

## Resumen

El orquestador automatiza el gate de doble aprobación (HRN-07): publica el documento del Approval
Pack como página Notion legible para el cliente, lee las dos superficies de firma (PR de GitHub
para el Tech Lead, dropdown de Notion para el Cliente) y escribe `approvals.md` en git como espejo
versionado. **Fail-closed**: sin firma confirmada, el gate permanece bloqueado.

## Arquitectura de sincronización

```mermaid
flowchart TB
    subgraph FUENTE[Fuente canónica · git]
        DOC[solution.md / scope.md]
        APR[(approvals.md)]
    end
    subgraph SUP[Superficies de firma]
        PR[GitHub PR review · Tech Lead]
        NP[Notion · página del documento + dropdown · Cliente]
    end
    ORCH{rmv-orchestrator}
    DOC -->|1. publica render| NP
    PR -->|3a. lee estado review| ORCH
    NP -->|3b. lee estado + last_edited_by| ORCH
    ORCH -->|2. sincroniza| NP
    ORCH -->|4. escribe espejo| APR
    ORCH -.->|5. gate abre SOLO si ambas approved| GATE[Gate del ciclo SDD]
```

## Decisiones de diseño

### DD-1: Fail-closed es el invariante central (mitiga RE-5 CRÍTICO)
El estado por defecto de cualquier gate es **bloqueado**. El orquestador solo abre un gate si LEE
explícitamente `approved` en AMBAS superficies sobre la versión vigente. Cualquier otra cosa —error
de API, respuesta ambigua, superficie ausente, timeout, estado desconocido— se trata como
**NO aprobado**. Nunca se infiere un `approved`; se confirma o se bloquea. Este invariante se
testea explícitamente (un test por cada modo de fallo → gate bloqueado).

### DD-2: Publicación a Notion — página hija, misma página por versión (Q1, Q5)
El documento se publica como **página hija del card del slice** en el Kanban existente
(`notion-refs.database_id`). Una sola página por documento; una **propiedad "Versión"** refleja la
versión vigente. Al cambiar la versión del `.md`, el orquestador re-publica el contenido y resetea
las firmas a `pending` (DD-5 de HRN-07). El historial vive en git, no en Notion.

### DD-3: Render del diagrama agnóstico a imagen (Q2, mitiga DD-6 en Notion)
El Mermaid agnóstico de `solution.md` se renderiza a imagen (PNG/SVG) y se sube como bloque de
imagen en Notion. La fuente sigue siendo el Mermaid en git (derivar-no-duplicar). El contenido se
**sanitiza antes de publicar** (RE-6): el markdown→bloques Notion no ejecuta ni interpola nada
activo. El render se detalla en Design (herramienta, dónde corre).

### DD-4: Identidad del firmante en dos capas (Q3, mitiga RE-3 ALTO)
- **Capa 1 — control de acceso:** la página de aprobación solo es editable por el cliente invitado
  (permisos de Notion). Limita QUIÉN puede firmar.
- **Capa 2 — evidencia:** el orquestador lee `last_edited_by` y VALIDA que el actor del cambio a
  `approved` sea el firmante esperado. Si no coincide → la firma NO se acepta (fail-closed).
La identidad esperada (email/ID del cliente) se declara en `notion-refs` por slice.

### DD-5: Disparo manual, no polling (Q4, mitiga RE-7)
La sincronización se dispara explícitamente ("revisá las aprobaciones de {slice}"), no por polling.
La operación es **idempotente**: re-ejecutarla converge al mismo estado sin efectos dobles. Evita
rate limits y estados inconsistentes por reintentos.

### DD-6: Manejo de tokens (mitiga RE-1, RE-2)
- `NOTION_TOKEN` se lee de env; nunca en git, nunca en logs (ni siquiera truncado). Scope mínimo:
  solo el workspace/teamspace del cliente.
- Auth de `gh`: usa la sesión existente del entorno; no se persiste ni se imprime.
- Gate secret-scan pre-commit cubre el código del slice.

### DD-7: Degradación best-effort, pero la LECTURA es fail-closed
- **Publicación** (escribir a Notion): best-effort no bloqueante. Sin `NOTION_TOKEN`/MCP →
  `notion: skipped`; el documento sigue disponible en git para revisión manual.
- **Lectura de firma** (abrir el gate): fail-closed. Sin Notion → la firma del Cliente queda
  `awaiting-approval`. Sin `gh` → la del Tech Lead se registra manual con traza. La ausencia de una
  superficie **NUNCA** equivale a `approved`.

### DD-8: Quién opera — rmv-orchestrator, sin rol nuevo
Coherente con HRN-07 DD-6. El orquestador ya es gate-applier + memory broker, ya tiene
`writes: rmv/{project}/**`, y ya hace el espejo Notion. HRN-12 extiende esa responsabilidad a
publicar documentos y leer firmas. La lógica reusable (render, lectura de superficies, escritura
de `approvals.md`) puede vivir como utilidades en `rmv.router/` o un módulo propio — se decide en Design.

## Registro de hallazgos (del Explore)

| ID | Severidad | Estado | Mitigación | Cierre en |
|----|-----------|--------|------------|-----------|
| RE-5 | CRÍTICO | mitigado | DD-1 fail-closed + tests por modo de fallo | Verify |
| RE-1 | ALTO | mitigado | DD-6 manejo de token | Verify |
| RE-3 | ALTO | mitigado | DD-4 identidad en dos capas | Verify |
| RE-4 | ALTO | mitigado | DD-2 firma por versión | Verify |
| RE-2 | MEDIO | mitigado | DD-6 auth gh efímera | Verify |
| RE-6 | MEDIO | mitigado | DD-3 sanitizar antes de publicar | Verify |
| RE-7 | MEDIO | mitigado | DD-5 manual + idempotente | Verify |

> Ningún hallazgo CRÍTICO/ALTO queda abierto sin mitigación asignada. El gate de Apply/Verify
> validará que cada uno esté cerrado o formalmente aceptado.

## Alcance

**Incluye**: publicación del documento a Notion (página hija + render de diagrama), lectura de las
dos superficies, validación de identidad (DD-4), escritura de `approvals.md`, invalidación por
versión, fail-closed, manejo de tokens, tests.

**NO incluye**: polling automático, mini-app de aprobación propia, multi-cliente simultáneo,
notificaciones (email/Slack) al cliente cuando hay algo que firmar.

## Riesgos residuales

| ID | Riesgo | Mitigación |
|----|--------|------------|
| R-1 | El render de Mermaid agrega una dependencia de build | Aislar en módulo propio; degradar a "diagrama no disponible" antes que romper la publicación |
| R-2 | Cambio en el API de Notion rompe la publicación | Operación best-effort; la publicación no bloquea el ciclo (DD-7) |
| R-3 | El cliente no entiende cómo firmar en Notion | Instrucción breve en la propia página + en `delivery.md`; out-of-scope onboarding del cliente |
