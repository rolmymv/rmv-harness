---
name: rmv-judgment-day
description: "Trigger: judgment day, dual review, revisión adversarial, juzgar, escrutinio crítico, escalar code review. Dual-blind adversarial review with two DIFFERENT LLMs as judges; escalation step from rmv-code-review for critical/architectural changes."
license: Apache-2.0
metadata:
  author: RMV
  version: "1.0"
  model_binding: rmv-judgment-day
  memory_reads: ["rmv/{project}/charter", "rmv/{project}/{change}/spec", "rmv/{project}/{change}/design", "rmv/{project}/{change}/apply-progress", "rmv/{project}/{change}/review"]
  memory_writes: ["rmv/{project}/{change}/judgment"]
---

# RMV Judgment Day — Dual-Blind Adversarial Review

## Activation Contract
<!-- ES: Escalón de Verify para cambios críticos/arquitectónicos, o invocación explícita. -->
<!-- EN: Verify escalation for critical/architectural changes, or explicit invocation. -->
Activá cuando `rmv-code-review` escala (cambio crítico o arquitectónico) o cuando se pide explícitamente "juzgar / dual review". Target: archivos, feature, PR o slice de arquitectura. EXECUTED BY CLAUDE (lanza jueces + fix agent con herramientas).

## Por qué dos jueces ciegos / Why two blind judges
- ES: **Anti-anclaje:** los jueces NO ven el veredicto del otro → segunda opinión real, no un eco.
- ES: **Anti juez-y-parte:** el orquestador NO revisa el código él mismo; solo sintetiza.
- ES: **Independencia de sesgo:** Juez A y Juez B corren en **LLMs DISTINTOS** (`judges.judge_a` / `judge_b` en `rmv.models.yaml`) → no solo no se ven, además piensan distinto. Un error que un modelo normaliza, el otro lo caza.
- EN: no anchoring, not judge-and-party, and different training biases via two different models.

## Hard Rules
- ES: Lanzá **dos jueces ciegos en paralelo** con target y criterios IDÉNTICOS; nunca revises el código vos mismo. | EN: Two blind judges, identical target/criteria; never review yourself.
- ES: Juez A vía `rmv_invoke(judge_a)`, Juez B vía `rmv_invoke(judge_b)` — **modelos distintos**. | EN: Judge A/B via router on different models.
- ES: Esperá a AMBOS antes de sintetizar; nunca aceptes un veredicto parcial. | EN: Wait for both; never a partial verdict.
- ES: `WARNING` es **real** solo si el uso normal lo dispara; si es rebuscado/imposible → `WARNING (theoretical)` = INFO. | EN: real WARNING only if normal use triggers it.
- ES: Preguntá antes de arreglar los issues confirmados de la Ronda 1. | EN: Ask before Round 1 fixes.
- ES: Tras cualquier fix, **re-juzgá** con ambos jueces en paralelo antes de cerrar. | EN: Re-judge after any fix.
- ES: Estados terminales SOLO: `JUDGMENT: APPROVED` o `JUDGMENT: ESCALATED`. | EN: Terminal states only.
- ES: Tras 2 iteraciones de fix con issues restantes, preguntá al usuario si seguir. | EN: After 2 fix rounds, ask.

## Síntesis de veredictos / Verdict synthesis
| Jueces / Judges | Significado / Meaning | Acción / Action |
|---|---|---|
| Ambos marcan el mismo CRITICAL/real WARNING | **Confirmado** (señal real) | Arreglar (con OK) |
| Solo uno lo marca | **Sospechoso** (ruido posible) | Reportar, NO auto-arreglar |
| Se contradicen | Ambiguo | **Escalar a decisión humana** |
| Ronda 2+ solo teóricos/sugerencias | INFO | Reportar, no re-juzgar |

## Decision Gates
| Condición | Acción |
|---|---|
| Target poco claro | Pedir alcance; NO lanzar jueces |
| `judge_b` (no-Claude) no disponible | Degradar a mismo modelo con aviso `judges: single-model` (NO fingir independencia) |
| Ambos: CRITICAL/real WARNING confirmado | Confirmado → preguntar/arreglar según ronda |
| Aprobado | Cero CRITICAL y cero real WARNING confirmados |

## Execution Steps
1. Confirmá target + criterios; leé `spec`/`design`/`apply-progress`/`review`.
2. Lanzá Juez A y Juez B **en paralelo**, en modelos distintos, con el prompt de `references/`.
3. Sintetizá en buckets: confirmado / sospechoso / contradicción / INFO.
4. Preguntá antes de Ronda 1; delegá un fix agent SOLO para confirmados aprobados.
5. Re-juzgá en paralelo tras el fix; repetí hasta APPROVED, ESCALATED o stop del usuario.
6. Escribí el veredicto en `{change}/judgment`; devolvé el Output Contract.

## Output Contract
`status (APPROVED|ESCALATED), summary, artifacts (judgment: tabla de veredictos, rondas, fixes), risks, next, memory_delta`.

## References
- [references/rmv-prompts-and-formats.md](references/rmv-prompts-and-formats.md) — prompts de juez/fix, rúbrica de warnings, tabla de veredictos.
- `rmv.config/rmv.models.yaml` — binding + `judges.judge_a/judge_b` (modelos distintos).
- `docs/HARNESS.md` — fase Verify y su gate.
