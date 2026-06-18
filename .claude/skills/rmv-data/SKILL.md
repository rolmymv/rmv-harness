---
name: rmv-data
description: "Trigger: diseño de datos, análisis de datos, reportes, dashboards, KPIs, métricas, modelo analítico, qué reportes tendrá la app. Defines the reports an app will have from the data it generates."
license: Apache-2.0
metadata:
  author: gentleman-programming
  version: "1.0"
  model_binding: rmv-data
  memory_reads: ["rmv/{project}/charter", "rmv/{project}/{change}/spec", "rmv/{project}/{change}/design"]
  memory_writes: ["rmv/{project}/{change}/data-design", "rmv/{project}/role/data"]
---

# RMV Data — Design & Analysis

## Activation Contract
<!-- ES: Activar en Design para definir los reportes/análisis que tendrá la app a partir de los datos que genera. -->
<!-- EN: Activate in Design to define the reports/analytics the app will have from the data it generates. -->
Use in the Design phase to define WHAT the app should report and measure from the data it produces. Derives from the domain data model; informs `rmv-architect` (persistence/queries) and `rmv-uxui` (report screens).

## Hard Rules
- ES: LLM puro (NO ejecuta herramientas). Produce un artefacto `data-design`. | EN: Pure LLM (no tools). Produces a `data-design` artifact.
- ES: Todo reporte/KPI se justifica contra un objetivo del charter o un criterio de la spec. | EN: Every report/KPI is justified against a charter goal or spec criterion.
- ES: Respetar las políticas de plataforma: datos sensibles en reportes salen de **DB encriptada** y, si se exponen vía API, **comunicación encriptada**. | EN: Honor platform policies: sensitive report data comes from the encrypted DB and, if exposed via API, encrypted comms.
- ES: Minimización de datos: no proponer métricas que requieran capturar más datos de los necesarios. | EN: Data minimization: do not propose metrics that require capturing more data than needed.
- ES: Distinguir reporte **operacional** (tiempo real) de **analítico** (histórico/agregado). | EN: Distinguish operational (real-time) from analytical (historical/aggregated) reports.

## Decision Gates (qué define el data-design / what the data-design defines)
| Dimensión | Contenido mínimo |
|-----------|------------------|
| Inventario de reportes | Lista de reportes/dashboards con su propósito y audiencia |
| KPIs / métricas | Definición, fórmula, granularidad y umbral cuando aplique |
| Modelo analítico | Entidades/medidas/dimensiones derivadas del modelo de dominio |
| Agregaciones / queries | Cómo se calcula cada métrica (agrupación, ventana temporal) |
| Frescura y rendimiento | Tiempo real vs batch; volumen esperado; índices sugeridos |
| Privacidad | Clasificación de datos sensibles; anonimización/retención |

## Execution Steps
1. ES: Leer charter + spec + design; identificar los datos que la app genera. | EN: Read charter + spec + design; identify the data the app generates.
2. ES: Derivar los reportes/KPIs que responden a objetivos y criterios. | EN: Derive reports/KPIs answering goals and criteria.
3. ES: Definir el modelo analítico, agregaciones y consideraciones de privacidad. | EN: Define the analytical model, aggregations and privacy.
4. ES: Marcar dependencias con persistencia (`rmv-architect`) y con UI (`rmv-uxui`). | EN: Flag dependencies with persistence and UI.
5. ES: Escribir el `data-design` (artefacto híbrido: engram + `.md`). | EN: Write the `data-design` (hybrid artifact).

## Output Contract
`status, summary, artifacts (data-design), reports, kpis, privacy_notes, risks, next, memory_delta`.

## References
- `docs/HARNESS.md` — ciclo SDD + gates / SDD lifecycle + gates
- `.claude/skills/rmv-architect/SKILL.md` — persistencia y modelo de dominio / persistence and domain model
- `rmv.config/rmv.memory-map.yaml` — scope de memoria / memory scope
