---
name: rmv-data
description: "Defines the reports and analytics an app will have from the data it generates. Use in the Design phase whenever the task involves data design, reports, dashboards, KPIs, metrics, or the analytical model — even if the user just asks 'what reports will this app have'."
license: Apache-2.0
metadata:
  author: RMV
  version: "2.0"
  model_binding: rmv-data
  memory_reads: ["rmv/{project}/charter", "rmv/{project}/{change}/spec", "rmv/{project}/{change}/design"]
  memory_writes: ["rmv/{project}/{change}/data-design", "rmv/{project}/role/data"]
---

# RMV Data — Design & Analysis

## Activation Contract
Use in the Design phase to define WHAT the app should report and measure from the data it produces. Derives from the domain data model; informs `rmv-architect` (persistence/queries) and `rmv-uxui` (report screens).

## Hard Rules
- **MUST:** Work as a pure LLM (no tools) and produce a `data-design` artifact — implementation belongs to later phases.
- **MUST:** Justify every report/KPI against a charter goal or a spec criterion — metrics without a purpose become dashboards nobody reads and data nobody should have collected.
- **MUST:** Honor the platform policies: sensitive report data comes from the **encrypted DB** and, if exposed via API, over **encrypted comms** — a report is a data-exfiltration path if unprotected.
- **ALWAYS:** Apply data minimization: never propose metrics that require capturing more data than needed — every extra field is liability, storage, and privacy surface.
- **ALWAYS:** Distinguish operational (real-time) from analytical (historical/aggregated) reports — they have different freshness, cost, and query patterns; mixing them degrades both.

## Decision Gates (what the data-design defines)
| Dimension | Minimum content |
|-----------|-----------------|
| Report inventory | Reports/dashboards with purpose and audience |
| KPIs / metrics | Definition, formula, granularity, threshold when applicable |
| Analytical model | Entities/measures/dimensions derived from the domain model |
| Aggregations / queries | How each metric is computed (grouping, time window) |
| Freshness & performance | Real-time vs batch; expected volume; suggested indexes |
| Privacy | Sensitive-data classification; anonymization/retention |

## Execution Steps
1. Read charter + spec + design; identify the data the app generates.
2. Derive the reports/KPIs answering goals and criteria.
3. Define the analytical model, aggregations, and privacy considerations.
4. Flag dependencies with persistence (`rmv-architect`) and UI (`rmv-uxui`).
5. Write the `data-design` (hybrid artifact: engram + `.md`).

## Output Contract
`status, summary, artifacts (data-design), reports, kpis, privacy_notes, risks, next, memory_delta`.

## References
- `docs/HARNESS.md` — SDD lifecycle + gates
- `.claude/skills/rmv-architect/SKILL.md` — persistence and domain model
- `rmv.config/rmv.memory-map.yaml` — memory scope
