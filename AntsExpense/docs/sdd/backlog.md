<!--
topic-key: rmv/antsexpenses/backlog
ES: Backlog priorizado de AntsExpenses (MVP). Fuente canónica versionable; Notion solo proyecta.
EN: Prioritized backlog for AntsExpenses (MVP). Canonical versionable source; Notion only mirrors.
Rol/Role: rmv-backlog (Product Owner). Derivado SOLO del alcance IN del Charter.
-->

# Backlog — AntsExpenses (MVP)

## Charter (resumen / summary)

- **Objetivo / Goal:** registrar gastos hormiga en segundos, ver consumo vs presupuesto en tiempo real y entender en qué categorías se gasta más, sin fricción, desde el celular.
- **Usuario / User:** persona del común, sin conocimiento financiero; flujo más frecuente = capturar un gasto en <10s.
- **DoD clave:** captura en ≤3 toques; % consumido al instante al guardar; ≥5 categorías con distribución; datos sobreviven cierre/reapertura; sin onboarding bloqueante; lógica de negocio ≥80% cobertura unitaria; 0 crashes en 5 happy-paths.

## Método de priorización / Prioritization method

Orden = **(valor × riesgo) / esfuerzo**, respetando dependencias técnicas mínimas.
ES: La persistencia local se de-riesga primero porque el DoD entero depende de "% al instante" y "datos sobreviven".
EN: Local persistence is de-risked first because the whole DoD depends on instant % and data survival.

## Slices priorizados / Prioritized slices

| Orden | id | Título | Valor | Riesgo | Tamaño | Criterio de aceptación de negocio (1 línea) | Depende de |
|:-:|---|---|:-:|:-:|:-:|---|---|
| 1 | `ant-01-budget-persistence` | Configurar presupuesto mensual + persistencia local base | Alto | Alto | M | El usuario fija monto + moneda local; el valor sobrevive cerrar y reabrir la app. | — |
| 2 | `ant-02-categories-crud` | Gestionar categorías personalizadas (crear/renombrar/archivar) | Alto | Medio | M | El usuario crea, renombra y archiva categorías; las archivadas no aparecen al registrar. | ant-01 |
| 3 | `ant-03-quick-expense-capture` | Registrar gasto hormiga en ≤3 toques (monto, categoría, nota opcional) | Alto | Alto | M | El usuario guarda un gasto en ≤3 toques y el gasto queda persistido. | ant-02 |
| 4 | `ant-04-budget-consumption` | Consumo vs presupuesto en tiempo real (barra + % consumido) | Alto | Medio | S | Al guardar un gasto, la barra y el % consumido se actualizan al instante. | ant-03 |
| 5 | `ant-05-category-distribution` | Distribución de gasto por categoría (gráfico simple) | Medio | Medio | S | El dashboard muestra cuánto se gastó por categoría con ≥5 categorías reflejadas. | ant-03 |
| 6 | `ant-06-recent-list` | Listado de gastos recientes en el dashboard | Medio | Bajo | S | El usuario ve los últimos gastos registrados, más recientes primero. | ant-03 |

### Notas de descomposición / Decomposition notes
- ES: `ant-01` incluye el motor de persistencia local (sin cuenta, sin backend) reutilizado por todos los slices siguientes; por eso absorbe el riesgo técnico mayor.
- EN: `ant-01` ships the local persistence engine reused by every later slice; it absorbs the main technical risk.
- ES: El dashboard del Charter se parte en tres slices (`ant-04`/`ant-05`/`ant-06`) para mantener cada uno chico y entregable de forma independiente.
- EN: The Charter dashboard is split into three independently shippable slices.

## Próximo slice / Next ready slice

**`ant-01-budget-persistence` — Configurar presupuesto mensual + persistencia local base**
- **Criterio de aceptación de negocio:** el usuario fija monto + moneda local; el valor sobrevive cerrar y reabrir la app.
- **Por qué primero / Why first:** ES: de-riesga la persistencia y habilita el "% consumido" que es el corazón del DoD. EN: de-risks persistence and unlocks the consumption % at the heart of the DoD.
