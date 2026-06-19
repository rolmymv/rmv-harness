# HRN-08 — Propose (liviano): Client Approval Pack

> Fecha: 2026-06-19 · SDD liviano (Propose → Apply directo)

---

## Problema

El harness genera artefactos SDD **técnicos y bilingües** (`explore`, `proposal`, `spec`,
`design`) llenos de jerga (STRIDE, SAST, DAST, threat model). Un cliente NO-técnico no puede
aprobar eso. Pero los requerimientos #2 y #3 del producto exigen que el cliente APRUEBE el
alcance, los wireframes/arquitectura y la entrega — en su idioma, sin jerga.

## Solución

Un **Client Approval Pack**: tres documentos derivados (no duplicados) de artefactos SDD
existentes, traducidos al lenguaje del cliente. Cada uno nace con un **bloque de aprobación**
vacío que HRN-07 (doble gate Tech Lead + Cliente) llenará después — se diseña la interfaz hoy
para evitar retrabajo.

| Documento | Se deriva de | Fase de emisión | Pregunta que responde al cliente |
|---|---|---|---|
| `scope.md` — Alcance del proyecto | `explore.md` + `spec.md` | tras Spec | "¿Qué se construye y qué NO?" |
| `solution.md` — Solución y diseño | `design.md` + wireframes | tras Design | "¿Cómo se verá y cómo escala?" (incluye diagrama agnóstico, DD-6) |
| `delivery.md` — Acta de entrega | `verify` + criterios de aceptación | tras Verify | "¿Qué recibo y cumple lo pactado?" |

## Decisiones de diseño

### DD-1: Derivar, no duplicar
Los documentos del pack se GENERAN desde los artefactos SDD canónicos. La fuente de verdad
sigue siendo el `.md` técnico en git; el pack es una proyección humana para el cliente —
mismo principio que el espejo Notion. Si el artefacto técnico cambia, el pack se regenera.

### DD-2: Sin jerga técnica
Prohibido en el pack: STRIDE, SAST, DAST, SCA, threat model, CRÍTICO/ALTO sin explicar.
La seguridad se comunica como beneficio ("tus datos viajan encriptados"), no como acrónimo.

### DD-3: Bloque de aprobación como interfaz para HRN-07
Cada documento termina con un bloque estándar de estado de aprobación (ver plantilla). Hoy
queda vacío (`pending`). HRN-07 lo rellenará con las firmas Tech Lead + Cliente. Esto evita
rehacer los documentos cuando llegue el gate.

### DD-4: Idioma del cliente
El pack se emite en el idioma del cliente (default español). NO bilingüe — el cliente lee
un solo idioma limpio. Los `.md` técnicos del harness siguen bilingües; el pack no.

### DD-5: Quién lo produce
`rmv-documentation` (rol llm-pure, ya existe) genera el contenido desde los artefactos. El
orquestador lo materializa como `.md` bajo `{project}/docs/client-pack/`. Es un nuevo destino
de salida del rol, no un rol nuevo.

### DD-6: Diagramas agnósticos de proveedor (sin iconos AWS/GCP)
`solution.md` incluye un diagrama de arquitectura para que el cliente APRUEBE el diseño. El
diagrama es **Mermaid agnóstico de proveedor**: cajas conceptuales ("Usuario → App Web → API →
Base de datos") con notas de BENEFICIO ("escala solo", "datos encriptados"), NO con iconos ni
nombres de servicio de AWS/GCP. Razones:

- **Producto**: el cliente aprueba el VALOR, no la marca. Si migra de AWS a GCP (req del negocio),
  el diagrama del cliente NO cambia — solo cambia el técnico en `design.md`.
- **Legal**: los iconos de marca de AWS/GCP tienen guías de uso restrictivas; riesgoso en
  documentos comerciales y en un producto vendible (#10).
- **Técnico**: Mermaid es texto, vive en el `.md` versionable y se renderiza en GitHub/Notion;
  no rompe el principio de "ningún artefacto fuera de git".

Dos capas de diagrama, mismo sistema:

| Documento | Diagrama | Audiencia |
|---|---|---|
| `solution.md` (Client Pack) | Mermaid agnóstico — cajas conceptuales + notas de beneficio | Cliente no-técnico |
| `design.md` (SDD técnico) | Topología real con servicios AWS/GCP (Lambda, API Gateway, DynamoDB) | Tech Lead / developers |

## Plantilla del bloque de aprobación (interfaz HRN-07)

```markdown
---
## Aprobación

| Rol | Estado | Aprobado por | Fecha | Versión |
|-----|--------|--------------|-------|---------|
| Tech Lead | pending | — | — | — |
| Cliente   | pending | — | — | — |

> Este documento avanza el proyecto solo cuando AMBAS aprobaciones están en `approved`.
> Estados: `pending` · `approved` · `changes-requested`.
```

## Alcance de este slice

**Incluye**: las tres plantillas del pack, la regla de generación en `docs/HARNESS.md`,
el destino `docs/client-pack/`, y el bloque de aprobación como interfaz.

**NO incluye** (es HRN-07): la lógica del gate bloqueante, la trazabilidad de firmas, los
estados que cambian. Acá solo dejamos el "hueco" donde HRN-07 se enchufa.

## Riesgos

| ID | Riesgo | Mitigación |
|---|---|---|
| R-1 | El pack se desincroniza del artefacto técnico | DD-1: se regenera desde la fuente; no se edita a mano |
| R-2 | Se filtra jerga técnica al cliente | DD-2: lista negra de términos; revisión del Tech Lead antes de enviar |
| R-3 | Retrabajo cuando llegue HRN-07 | DD-3: bloque de aprobación diseñado como interfaz desde ya |
