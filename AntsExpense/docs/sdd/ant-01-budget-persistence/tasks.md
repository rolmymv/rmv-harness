<!--
ES: Desglose de tareas de ant-01-budget-persistence (fase Tasks). TDD: tests primero.
EN: Task breakdown for ant-01-budget-persistence (Tasks phase). TDD: tests first.
Topic-key engram: rmv/antsexpenses/ant-01-budget-persistence/tasks
Espejo Notion: cada tarea = un card en la DB "AntsExpenses — Kanban" (Status=To Do, Slice=ant-01-budget-persistence).
-->

# Tasks — ant-01-budget-persistence

> ES: Alcance = **core TS ejecutable en Node** (UI React Native diferida). Cada tarea es una unidad
> reviewable bajo TDD (test rojo → implementación → verde → refactor). Orden por dependencia.
> EN: Scope = Node-runnable TS core (RN UI deferred). Each task is a TDD reviewable unit.

| # | Tarea / Task | Capa | AC cubiertos | Depende de |
|---|--------------|------|--------------|------------|
| T1 | Scaffold TS: `package.json`, `tsconfig` strict, Vitest + coverage v8, ESLint boundaries, Prettier | tooling | — | — |
| T2 | `domain/Money` VO: `fromMinor`, `fromInput` (parseo locale-aware `Intl.formatToParts`, sin float), validación >0/tope/2 decimales | domain | AC-08..AC-12 | T1 |
| T3 | `domain/Currency` VO: whitelist ISO 4217, selección cerrada | domain | AC-13 | T1 |
| T4 | `domain/Budget` + `Result` + `DomainError`: `set`/`edit`/`relabelCurrency`, `BudgetState` (no-budget/with-budget) | domain | AC-01..AC-07 | T2, T3 |
| T5 | `application`: casos `SetBudget`/`EditBudget`/`GetBudget`/`ClearBudget`, puerto `BudgetRepository`, fake `InMemoryBudgetRepository` | application | AC-01..AC-07, AC-14/15 (vía fake) | T4 |
| T6 | `infrastructure/SqliteBudgetRepository` + `BudgetRecord` + `recordToState` defensivo + `schemaVersion` (contract tests) | infra | AC-14, AC-15, AC-16 | T5 |
| T7 | Composition root + `cli/smoke.ts` (UAT ejecutable: set → reabrir → get → edit/clear) | infra/cli | persistencia entre sesiones | T6 |
| T8 | Gate de calidad: cobertura ≥80% (domain+application), lint + typecheck, script CI | tooling | DoD cobertura | T2..T7 |

## Trazabilidad / Traceability
- 16/16 AC cubiertos entre T2–T7 (ver [test-plan.md](test-plan.md) §3).
- Controles de seguridad: C1→T2, C2→T3, C3→T6, C4→T6/T7.

## Tareas de seguridad inyectadas / Injected security tasks
- En T2: aserción de que un monto inválido **nunca** produce un `Money` válido (BR-A5).
- En T6: consultas SQLite **parametrizadas** (verificar en code-review); `recordToState` nunca lanza.
- En T6/T7: storage privado; el monto **no** aparece en logs/telemetría (BR-P5).

## Espejo Notion / Notion mirror
Cada tarea T1–T8 se materializa como un card en la DB Kanban (`data_source_id 24921ff8-1e05-4cfe-a548-b25018c0bc4c`), Status inicial `To Do`, Slice `ant-01-budget-persistence`.
