<!--
ES: Estructura de un reporte bien formado (bug / feature) del harness RMV. Autor: RMV.
    Agnóstica de herramienta (GitHub, Jira, Notion…). El harness NO usa flujo issue-first
    ni labels externos; la aprobación va por el gate de doble aprobación del ciclo SDD.
EN: Well-formed report structure (bug / feature), RMV harness. Author: RMV. Tool-agnostic;
    approval goes through the SDD double-approval gate, not an external issue-first flow.
-->

# Estructura de reportes / Report structure

## Bug
| Campo | Contenido |
|-------|-----------|
| Descripción | Qué está mal, en una o dos frases claras. |
| Pasos para reproducir | Numerados, mínimos y determinísticos. |
| Esperado | Qué debería pasar. |
| Actual | Qué pasa (incluí errores/logs). |
| Entorno | SO, cliente/agente, versión, shell — lo que aplique al stack. |
| Contexto (opcional) | Capturas, workarounds, datos extra. |

## Feature
| Campo | Contenido |
|-------|-----------|
| Problema | El DOLOR que resuelve, desde el usuario (no la solución). |
| Solución propuesta | Cómo funcionaría desde la perspectiva del usuario. |
| Alternativas | Otros enfoques o workarounds considerados. |
| Contexto (opcional) | Mockups, ejemplos, referencias. |

## Regla de oro / Golden rule
- ES: **El problema antes que la solución.** Un buen reporte describe el QUÉ y el POR QUÉ, no salta al CÓMO (eso es de Design). | EN: Problem before solution; describe WHAT and WHY, not HOW.
- ES: Todo se traduce a **criterios de aceptación verificables** al pasar a `spec`. | EN: Everything becomes verifiable acceptance criteria in the spec.
- ES: La aprobación NO es por labels: es el **gate de doble aprobación** (Tech Lead + Cliente) del ciclo. | EN: Approval is the SDD double-approval gate, not labels.
