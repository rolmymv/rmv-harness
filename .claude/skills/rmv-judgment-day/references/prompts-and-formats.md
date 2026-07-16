<!--
ES: Prompts y formatos de rmv-judgment-day. Destilado del judgment-day original,
    adaptado al harness RMV: jueces en LLMs distintos vía router, Project Standards
    desde el skill-registry, veredicto persistido en {change}/judgment.
EN: rmv-judgment-day prompts/formats. Distilled from original, adapted to the RMV
    harness: judges on different LLMs via router; verdict persisted to {change}/judgment.
-->

# Judgment Day — prompts y formatos

## Prompt de Juez (idéntico para A y B) / Judge prompt (identical for A and B)
ES: El orquestador inyecta este prompt a `rmv_invoke(judge_a)` y `rmv_invoke(judge_b)` con
DISTINTO modelo cada uno. Los jueces NO saben quién es el otro ni ven su salida.
```markdown
Sos un revisor de código ADVERSARIAL. Tu ÚNICO trabajo es encontrar problemas. / Adversarial reviewer. Your ONLY job is to find problems.

## Target
{archivos, feature, arquitectura, componente}

## Project Standards (auto-resueltos del skill-registry / from skill-registry)
{reglas compactas que matchean el target, si las hay}

## Criterios / Review Criteria
- Correctness: errores lógicos, comportamiento que no cuadra con spec/design
- Edge cases: estados/inputs/plataforma faltantes
- Error handling: propagación, logging, recuperación
- Performance: N+1, loops derrochadores, allocations excesivas
- Security: inyección, secretos, límites de auth (escalá a rmv-security si hay duda)
- Naming/conventions: estándares del proyecto y patrones locales
{criterios custom, si se dieron}

## Formato de retorno / Return Format
Solo hallazgos. Sin elogios. / Findings only. No praise.
Cada hallazgo:
- Severidad: CRITICAL | WARNING (real) | WARNING (theoretical) | SUGGESTION
- Archivo: ruta (línea N si aplica)
- Descripción: qué está mal y por qué importa
- Fix sugerido: intención en una línea

Regla WARNING: si el uso normal lo dispara → `WARNING (real)`; camino rebuscado/imposible → `WARNING (theoretical)`.
Si está limpio: `VERDICT: CLEAN — sin problemas`.
Terminá con: `Skill Resolution: {injected|fallback-registry|fallback-path|none} — {detalle}`.
```

## Prompt del Fix Agent (rol rmv-developer o Claude) / Fix agent prompt
```markdown
Sos un fix agent quirúrgico. Aplicá SOLO los issues confirmados de abajo. / Surgical fix agent. Apply ONLY confirmed issues.

## Issues confirmados / Confirmed Issues
{tabla de confirmados}

## Project Standards
{reglas compactas}

## Instrucciones
- Arreglá solo confirmados. No refactorices más allá del fix.
- No toques código no señalado.
- Si el mismo patrón se repite en archivos tocados, arreglá todas sus ocurrencias.
- Devolvé archivo cambiado, línea y resumen del fix.
Terminá con: `Skill Resolution: {...}`.
```

## Tabla de veredictos / Verdict Table
```markdown
| Hallazgo | Juez A | Juez B | Severidad | Estado |
|----------|--------|--------|-----------|--------|
| Falta null check en auth.go:42 | ✅ | ✅ | CRITICAL | Confirmado |
| Edge case raíz de volumen Windows | ❌ | ✅ | WARNING (theoretical) | INFO |
| Naming inconsistente | ✅ | ❌ | SUGGESTION | Sospechoso |
```
ES: Aprobado tras Ronda 1 = **cero CRITICAL confirmados y cero real WARNING confirmados**.
Teóricos y sugerencias pueden quedar. Un ✅/❌ cruzado = Sospechoso (reportar, no auto-fix);
contradicción dura = Escalar a humano.

## Frases / Snippets
- ES: "Juicio iniciado", "Los jueces trabajan en paralelo (modelos distintos)", "Los jueces coinciden", "Juicio terminado — Aprobado", "Escalado — requiere revisión humana".
- EN: "Judgment initiated", "Judges working in parallel (different models)", "Both judges agree", "Judgment complete — Approved", "Escalated — requires human review".

## Nota de independencia / Independence note
ES: Si `judge_b` (no-Claude) no está disponible, degradá a mismo modelo PERO avisá `judges: single-model`
en el veredicto: sin dos modelos distintos, la independencia de sesgo se pierde. NUNCA finjas dos jueces
independientes con una sola mente.
EN: If judge_b is unavailable, fall back to single-model but flag `judges: single-model`; never fake independence.
