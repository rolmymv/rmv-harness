<!--
ES: Charter del proyecto AntsExpenses. Artefacto de la fase 0 (Backlog) del ciclo SDD.
EN: AntsExpenses project Charter. Phase 0 (Backlog) artifact of the SDD cycle.
Topic-key engram / engram topic-key: rmv/antsexpenses/charter
-->

# Charter — AntsExpenses (MVP)

## Objetivo / Objective

Permitir que cualquier persona registre sus **gastos hormiga** en segundos,
visualice en tiempo real cuánto del presupuesto ha consumido y entienda en qué
categorías gasta más — sin fricción y desde el celular.

## Usuario objetivo / Target user

Persona del común que maneja un presupuesto mensual personal o familiar, sin
conocimientos financieros. El flujo más frecuente es **capturar un gasto en
menos de 10 segundos** estando en la calle.

## Alcance del MVP — IN

- Configurar un presupuesto mensual general para gastos hormiga (monto + moneda local).
- Gestionar categorías personalizadas (crear, renombrar, archivar).
- Registrar un gasto hormiga: monto, categoría y nota opcional, en el menor número de toques posible.
- Dashboard con: consumo vs. presupuesto (barra de progreso), distribución por categoría (gráfico simple), listado reciente de gastos.
- Persistencia local en el dispositivo (sin cuenta, sin backend).

## Alcance del MVP — OUT

- Autenticación / cuentas de usuario.
- Sincronización en la nube.
- Múltiples presupuestos simultáneos o sub-presupuestos.
- Presupuesto por categoría (v2).
- Exportación a Excel / reportes históricos.
- Recordatorios o notificaciones.
- Soporte multimoneda simultáneo.
- Modo oscuro / theming avanzado.

## Definition of Done (medible)

| Criterio | Métrica de aceptación |
|---|---|
| Captura de gasto | Registro en ≤ 3 toques desde la pantalla principal |
| Presupuesto visible | El dashboard muestra el % consumido actualizado inmediatamente al guardar un gasto |
| Categorías funcionales | Se pueden crear al menos 5 categorías; la distribución se refleja en el dashboard |
| Persistencia | Los datos sobreviven al cierre y reapertura de la app sin pérdida |
| Sin onboarding bloqueante | Usable desde el primer arranque sin pasos de registro obligatorios |
| Cobertura de pruebas | Lógica de negocio (saldo, distribución) con ≥ 80% de cobertura unitaria |
| Estabilidad | 0 crashes en los 5 flujos happy-path en dispositivo real o emulador |
