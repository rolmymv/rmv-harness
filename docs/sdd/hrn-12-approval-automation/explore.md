# HRN-12 — Explore: Automatización de aprobaciones (Portal Notion)

> Fecha: 2026-06-19 · SDD completo · Fase: Explore

---

## Objetivo del slice

Convertir el gate de doble aprobación (HRN-07, hoy proceso manual del orquestador) en
**sincronización automática** entre tres sistemas, y CENTRALIZAR la experiencia del cliente en
Notion: el cliente lee Y firma el documento en un solo lugar.

## Mapa de los tres sistemas

```mermaid
flowchart LR
    GIT[(git / .md canónico)] -->|publica documento| NOTION[Notion · portal cliente]
    PR[GitHub PR · review Tech Lead] -->|estado review| ORCH{rmv-orchestrator}
    NOTION -->|estado dropdown| ORCH
    ORCH -->|escribe| APR[(approvals.md en git)]
    GIT -->|fuente canónica| ORCH
```

- **git** — fuente de verdad del documento (`solution.md`, etc.) y de `approvals.md`. No cambia.
- **GitHub PR** — superficie de firma del Tech Lead (review `Approve` / `changes-requested`).
- **Notion** — superficie del Cliente: proyección renderizada del documento + dropdown de firma.
- **rmv-orchestrator** — el sincronizador: publica a Notion, lee ambas superficies, escribe `approvals.md`.

## Superficie de riesgo (DevSecOps shift-left)

| ID | Riesgo | Severidad inicial | Nota |
|----|--------|-------------------|------|
| RE-1 | **Manejo de `NOTION_TOKEN`** — token con permiso de escritura en el workspace del cliente | ALTO | Nunca en git, nunca en logs; leer de env; scope mínimo |
| RE-2 | **Auth de `gh`** para leer estado del PR | MEDIO | Usa la sesión `gh` del entorno; no persistir credenciales |
| RE-3 | **Suplantación de firma** — ¿quién garantiza que el "approved" en Notion lo puso el cliente y no otro? | ALTO | La identidad la da el control de acceso de Notion (quién puede editar la página); registrar el actor del cambio |
| RE-4 | **Desincronía git ↔ Notion** — el documento cambia en git pero Notion muestra la versión vieja que el cliente firmó | ALTO | Firma por versión (DD-5): cambio de doc invalida firma; la publicación debe versionar |
| RE-5 | **Falso `approved` por error de lectura** — el orquestador lee mal una superficie y abre el gate sin firma real | CRÍTICO | Regla dura: ausencia/error de superficie NUNCA = approved; fail-closed |
| RE-6 | **Inyección vía contenido del documento** al publicar a Notion (markdown → bloques Notion) | MEDIO | Sanitizar/validar el contenido antes de crear bloques; no ejecutar contenido |
| RE-7 | **Rate limits / fallos del API de Notion** dejan el gate en estado inconsistente | MEDIO | Operación idempotente; best-effort; estado por defecto = bloqueado |

> RE-5 es **CRÍTICO**: el principio fail-closed (sin firma confirmada, gate bloqueado) es
> innegociable. Un bug que abra un gate sin aprobación real rompe la promesa central del producto.

## Preguntas abiertas — RESUELTAS (2026-06-19)

1. **Publicación: misma página + propiedad "Versión"** (no página nueva por versión). El historial
   de versiones lo da git; Notion muestra la versión vigente. Más simple para el cliente. → RE-4 se
   ata con firma-por-versión: al cambiar la versión, las firmas se invalidan a `pending`.

2. **Diagrama Mermaid → IMAGEN.** El orquestador renderiza el Mermaid agnóstico (DD-6) a imagen
   (PNG/SVG) y la sube como bloque de imagen en Notion. Preserva el diseño exacto aprobado, respeta
   derivar-no-duplicar (la fuente sigue siendo el Mermaid en git). Requiere paso de render
   (mermaid-cli o equivalente) — se detalla en Design. Punto de atención: RE-6 (sanitizar contenido
   antes de crear bloques) aplica también al render.

3. **Identidad del firmante: control de acceso + `last_edited_by` (defensa en capas).** El control
   de acceso de Notion limita QUIÉN puede editar la página de aprobación (solo el cliente invitado);
   el `last_edited_by` registra QUIÉN firmó como evidencia. El orquestador VALIDA que el actor del
   cambio sea el esperado. → mitiga RE-3 (suplantación) en dos capas, no una.

4. **Disparo manual** ("revisá las aprobaciones ahora"), no polling. El flujo es humano-en-el-medio;
   no necesita tiempo real. Evita la complejidad y los rate limits de RE-7. → polling queda como
   posible evolución futura si el volumen lo amerita.

5. **Reusar el espejo Notion existente.** El documento se publica como página HIJA del card del
   slice en el Kanban (`notion-refs.database_id`) que ya existe. Todo conectado, cero infraestructura
   nueva. Los punteros a las páginas de documento se guardan en `notion-refs`.

## Restricciones heredadas (no negociables)

- Notion espeja, NO sustituye: git sigue siendo canónico.
- Usar SOLO el MCP de proyecto (`mcp__notion__*`), NUNCA el conector de cuenta (`mcp__claude_ai_Notion__*`).
- Best-effort no bloqueante para la PUBLICACIÓN; pero la LECTURA de firma es fail-closed (RE-5).
- Sin secretos en git; gate secret-scan pre-commit.
- El orquestador es quien opera (ya es gate-applier + memory broker); no rol nuevo.

## Salida del Explore

Superficie de riesgo mapeada con un hallazgo CRÍTICO (RE-5, fail-closed) y dos ALTOS (RE-1
token, RE-3 suplantación, RE-4 desincronía). Listo para Propose: definir arquitectura de
sincronización, modelo de publicación y manejo de identidad/versión.
