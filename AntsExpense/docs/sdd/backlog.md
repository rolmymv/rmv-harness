<!--
ES: Backlog priorizado del MVP de AntsExpenses. Artefacto de la fase 0 (Backlog).
EN: Prioritized MVP backlog for AntsExpenses. Phase 0 (Backlog) artifact.
Topic-key engram / engram topic-key: rmv/antsexpenses/backlog
-->

# Backlog priorizado — AntsExpenses (MVP)

Orden por **valor para el usuario × riesgo / esfuerzo** y dependencias.

| ID | Título | Valor | Deps | Tamaño | Estado |
|---|---|---|---|---|---|
| **ANT-01** | Captura de gasto hormiga | ★★★ | — | M | **next_ready** |
| ANT-02 | Persistencia local de datos | ★★★ | ANT-01 | S | blocked |
| ANT-03 | Gestión de categorías | ★★★ | ANT-01 | S | blocked |
| ANT-04 | Configuración de presupuesto mensual | ★★★ | — | S | ready |
| ANT-05 | Dashboard: consumo vs. presupuesto | ★★★ | ANT-01, ANT-02, ANT-04 | M | blocked |
| ANT-06 | Dashboard: distribución por categoría | ★★ | ANT-03, ANT-05 | M | blocked |
| ANT-07 | Listado reciente de gastos | ★★ | ANT-01, ANT-02 | S | blocked |
| ANT-08 | Flujo de primer uso (onboarding) | ★★ | ANT-03, ANT-04 | S | blocked |
| ANT-09 | Edición y eliminación de gastos | ★ | ANT-01, ANT-02, ANT-07 | S | blocked |

**Tamaños:** S ≤ 1 día (~100-200 LOC) · M 1-3 días (~200-400 LOC) · L > 3 días (ninguno).

## Próximo slice listo / Next ready slice

**ANT-01 — Captura de gasto hormiga**

Sin dependencias; es el gesto central del producto; desbloquea 6 de los 8 slices
restantes y concentra el mayor riesgo de UX del MVP. Rol siguiente: `rmv-requirements`.

### Criterios de aceptación de negocio (ANT-01)

- Registro de un gasto (monto + categoría) en ≤ 3 toques desde la pantalla principal.
- Campo de monto con teclado numérico nativo.
- Si no hay categorías configuradas, se usa una categoría por defecto ("General").
- La nota es opcional y no bloquea el registro.
- El gasto aparece en el listado inmediatamente tras guardarlo.
- El flujo funciona offline sin degradación.

## Riesgos abiertos / Open risks

| Riesgo | Nivel | Mitigación |
|---|---|---|
| UX de captura puede requerir iteraciones para lograr los "3 toques" | Alto | Wireframe/prototipo antes de implementar; validar con usuario real |
| Elegir la persistencia local tarde bloquea ANT-02 | Medio | Decidir la solución de persistencia en la fase de diseño antes de ANT-01 |
| Estado vacío sin categorías genera fricción en el primer uso | Medio | ANT-01 maneja categoría por defecto; ANT-08 lo pule |
| Scope creep (peticiones de nube/sync) | Bajo | Charter con OUT scope explícito; todo cambio pasa por el backlog |
