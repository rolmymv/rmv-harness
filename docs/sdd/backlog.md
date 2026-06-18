# Backlog — IA Develop Harness v0.3.x

> Fecha: 2026-06-17
> Priorización: valor × riesgo / esfuerzo

## HRN-01 — Script de onboarding `[DONE]` ★★★

**Prioridad**: 1 — Mayor barrera de adopción; esfuerzo medio, riesgo bajo.

Script cross-platform (PowerShell + Bash/sh) que instala el harness en un comando.

**Criterios de aceptación**:
- El equipo instala con un comando: `gh release download --repo rolmymv/rmv-harness --pattern "*.tar.gz" --pattern "SHA256SUMS" && sha256sum --check SHA256SUMS && bash install.sh` (Unix) o el equivalente PowerShell con `Get-FileHash`
- El script verifica el hash SHA256 del tarball antes de ejecutar nada — pipe-to-shell sin verificación está prohibido (R5)
- Valida prerequisitos: Node >= 22, gh CLI autenticado con acceso al repo, engram (warning si falta, no error)
- Muestra resumen de qué instaló y qué falta configurar (env vars pendientes)
- Idempotente: re-ejecutar detecta versión instalada y actualiza o salta sin romper nada
- El release publica `SHA256SUMS` junto al tarball (R3 — integridad mínima: sha256sum verificable por el script)

---

## HRN-02 — Skill discovery automático `[DONE]` ★★★

**Prioridad**: 2 — Mejora UX en cada sesión; esfuerzo medio, riesgo bajo.

Hook o mecanismo que detecta las skills disponibles en `~/.claude/skills/` al inicio de sesión.

**Criterios de aceptación**:
- Al iniciar Claude Code, las skills `rmv-*` están disponibles sin comando manual
- Nuevas skills agregadas al directorio se detectan en la próxima sesión
- No añade latencia perceptible al arranque

---

## HRN-03 — README público estructurado `[DONE]` ★★

**Prioridad**: 3 — Comunica arquitectura y valor diferencial; esfuerzo bajo, riesgo nulo.

README.md que describe el harness: arquitectura, roles, ciclo SDD, DevSecOps y cómo arrancarlo.

**Criterios de aceptación**:
- Explica los 18 roles y el ciclo SDD en < 2 pantallas
- Tiene tabla de proveedores y cómo configurar cada uno
- Incluye diagrama de arquitectura (ASCII)
- Referencia el script de onboarding (depende de HRN-01)

---

## HRN-04 — Soporte multi-agente `[BACKLOG]` ★

**Prioridad**: 4 — Amplia alcance; esfuerzo alto, riesgo alto.

Adaptar skills `rmv-*` para funcionar también en Cursor y Windsurf.

**Criterios de aceptación**:
- `rmv-orchestrator` y al menos 5 roles core funcionan en Cursor
- Skills tienen sección de adaptación por agente en su frontmatter
- No rompe funcionamiento en Claude Code

---

## Ledger

| Fecha | Evento |
|-------|--------|
| 2026-06-17 | Charter creado. Backlog inicial con 4 slices post-análisis comparativo. |
| 2026-06-17 | HRN-01, HRN-02, HRN-03: READY. HRN-04: BACKLOG. |
| 2026-06-17 | HRN-01, HRN-02, HRN-03: ciclo SDD completo. Released as v0.3.1. HRN-04: remains BACKLOG. |
