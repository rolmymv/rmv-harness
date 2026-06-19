# HRN-12 — Spec: Automatización de aprobaciones (Portal Notion)

> Fecha: 2026-06-19 · SDD completo · Fase: Spec · Depende de: HRN-07, HRN-08

---

## Criterios de aceptación funcionales

**F1** — Dado un documento del Approval Pack (`solution.md`) con su versión, el orquestador PUBLICA
una página Notion hija del card del slice, con el contenido renderizado y una propiedad "Versión"
igual a la del `.md`.

**F2** — El diagrama Mermaid agnóstico del documento se publica como **bloque de imagen** en la
página Notion (no como texto crudo ni código).

**F3** — El orquestador LEE el estado del review del PR (Tech Lead) vía `gh`/API y lo mapea:
`APPROVED` → `approved`; `CHANGES_REQUESTED` → `changes-requested`; cualquier otro → `pending`.

**F4** — El orquestador LEE el estado del dropdown de la página Notion (Cliente) y lo mapea a
`approved` / `changes-requested` / `pending`.

**F5** — El orquestador ESCRIBE `approvals.md` en git reflejando el estado leído de ambas
superficies, con autor, fecha y versión por cada firma.

**F6** — El gate del ciclo SDD abre (permite avanzar) **SOLO si ambas firmas = `approved` sobre la
versión vigente**; en cualquier otro caso permanece bloqueado.

**F7** — `changes-requested` en cualquiera de las dos superficies escribe ese estado en
`approvals.md` y DETIENE el avance, devolviendo el slice a la fase que produjo el documento.

**F8** — Al cambiar la versión del documento, las firmas de la versión anterior se INVALIDAN
(vuelven a `pending`) y la página Notion se re-publica con la nueva versión.

**F9** — La operación de sincronización es **idempotente**: ejecutarla dos veces seguidas sobre el
mismo estado produce el mismo resultado, sin páginas duplicadas ni firmas dobles.

## Criterios de seguridad

**S1** [CRÍTICO] — **Fail-closed.** Ante error de API, timeout, respuesta ausente/ambigua, o estado
desconocido de CUALQUIER superficie, el gate se trata como **NO aprobado** y permanece bloqueado.
NUNCA se infiere `approved`. Hay un test por cada modo de fallo (Notion caído, `gh` no autenticado,
review inexistente, respuesta malformada) que afirma `gate = bloqueado`.

**S2** [CRÍTICO] — **Validación de identidad del firmante.** El orquestador valida que el actor del
cambio a `approved` en Notion (`last_edited_by`) coincida con la identidad esperada del cliente
declarada en `notion-refs`. Si no coincide, la firma se RECHAZA (fail-closed). Test: firma de un
actor no esperado → no se acepta.

**S3** [ALTO] — **Tokens nunca expuestos.** `NOTION_TOKEN` y la auth de `gh` se leen del entorno;
no aparecen en git, en `approvals.md`, en logs (ni truncados), ni en mensajes de error. Test:
secret-scan del output y de los artefactos generados → sin tokens.

**S4** [ALTO] — **Sanitización antes de publicar.** El contenido del documento se sanitiza antes de
convertirlo a bloques Notion; no se interpola ni ejecuta contenido activo. Test: documento con
payload de inyección → se publica como texto inerte, no se ejecuta.

**S5** [MEDIO] — La página Notion del documento se crea con acceso restringido al cliente esperado;
el orquestador no la deja con permisos abiertos del workspace por defecto.

## Criterios de calidad

**Q1** — Tests unitarios del mapeo de estados (F3, F4) con mocks de `gh` y `mcp__notion__*`.

**Q2** — Tests de seguridad: los cuatro modos de fallo de S1, la validación de identidad de S2, el
secret-scan de S3, la inyección de S4.

**Q3** — Test de idempotencia (F9): doble ejecución → mismo estado, sin duplicados.

**Q4** — Test de invalidación por versión (F8): cambio de versión → firmas a `pending`.

**Q5** — Cobertura: happy path (ambas approved → gate abre) + al menos un error path por superficie.

**Q6** — La suite pasa con `node --test` sin flags adicionales.

## Criterios de documentación

**D1** — `docs/HARNESS.md`: la sección "Superficies de firma" se actualiza de "proceso manual del
orquestador" a "sincronización automática vía HRN-12", con nota de degradación best-effort.

**D2** — Instrucción breve para el cliente DENTRO de la página Notion: "cómo aprobar" (cambiar el
dropdown), en su idioma.

**D3** — `docs/sdd/backlog.md`: HRN-12 marcado `[DONE]`.

## Definition of Done

- [ ] F1–F9 verificados
- [ ] S1–S2 confirmados por test (CRÍTICOS — bloquean avance si fallan)
- [ ] S3–S5 verificados por test o code review
- [ ] Q1–Q6: `node --test` verde, 0 skip
- [ ] Registro de hallazgos (RE-1..RE-7) cerrado en Verify
- [ ] Secret-scan pre-commit PASS
- [ ] D1–D3 completos
- [ ] PR (branch propia) sin findings críticos/altos abiertos

## Out of scope

- Polling automático del estado de las superficies
- Mini-app de aprobación propia (Notion cubre el caso hoy)
- Notificaciones (email/Slack) al cliente cuando hay algo que firmar
- Multi-cliente simultáneo sobre el mismo slice
- Onboarding del cliente a Notion (cómo se le da acceso al workspace)
