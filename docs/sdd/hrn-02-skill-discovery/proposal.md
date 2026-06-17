# HRN-02 — Propuesta técnica: Skill Discovery Automático

## Contexto
Claude Code carga skills automáticamente desde `~/.claude/skills/` al iniciar — el objetivo A ya está resuelto por el plugin system. El gap real (objetivo B) es que el usuario no sabe qué skills están disponibles sin ejecutar `skill-registry refresh` manualmente.

## Objetivo A — Carga automática (ya resuelto)
El plugin system de Claude Code escanea `~/.claude/skills/rmv-*/SKILL.md` en cada sesión. No se requiere acción adicional. **Confirmado: funciona hoy.**

## Objetivo B — Visibilidad proactiva (gap real)

### Opción 1: Instrucción en CLAUDE.md (recomendada como baseline)
Agregar en `~/.claude/CLAUDE.md` una sección que obligue a Claude a:
1. Leer `~/.claude/skills/` al iniciar sesión.
2. Listar las skills rmv-* disponibles en su primer mensaje de contexto.

**Trade-offs:**
- Pros: cero latencia de proceso externo, cero riesgo de romper pixel-agents, no requiere script.
- Contras: Claude ejecuta la lectura dentro del turno (no antes), visible solo en el primer mensaje.

### Opción 2: Hook SessionStart adicional
Agregar un segundo objeto al array `hooks.SessionStart` de `~/.claude/settings.json`:
```json
{
  "type": "command",
  "command": "node \"C:\\Users\\Rolmy\\.claude\\hooks\\skill-discovery.js\"",
  "timeout": 3
}
```
El script `skill-discovery.js` lista los nombres de carpetas `rmv-*` bajo `~/.claude/skills/` e imprime la lista en stdout (que Claude Code inyecta como contexto de sesión).

**Trade-offs:**
- Pros: output en contexto antes del primer turno de Claude, más explícito.
- Contras: requiere mantener un script Node, riesgo menor si el script falla (hook timeout).

### Opción 3: Ambas (defense in depth) — ELEGIDA
Opción 1 garantiza el comportamiento aunque el hook falle. Opción 2 lo hace más rápido y explícito. Se combinan.

## Decisión recomendada
**Implementar ambas:** CLAUDE.md como instrucción de fallback + hook SessionStart ligero como mecanismo primario. Hook separado del de pixel-agents (segundo elemento del array — Claude Code soporta múltiples hooks por evento).

## Cómo agregar el segundo hook sin romper pixel-agents
Claude Code ejecuta TODOS los elementos del array `hooks.SessionStart` en orden. Agregar un segundo `{ type: 'command', command: '...', timeout: 3 }` es aditivo — no modifica ni reemplaza el existente.

## Latencia
- Script que solo lee nombres de carpeta (no contenido de SKILL.md): < 50ms en Windows.
- Timeout del hook: 3s (margen amplio).
- Impacto perceptible: ninguno.
