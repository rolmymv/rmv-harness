# HRN-02 — Especificación: Skill Discovery Automático

## Contexto del slice
**Proyecto:** IA Develop Harness Mejoras v0.3.x
**Slice:** HRN-02
**Fase:** Spec
**Fecha:** 2026-06-17

## Requisitos funcionales

### RF-01: Skills disponibles sin acción manual
Al iniciar cualquier sesión de Claude Code en el contexto del harness RMV, las skills `rmv-*` deben estar disponibles para su invocación sin que el usuario ejecute ningún comando previo.

### RF-02: Lista de skills visible al inicio de sesión
Al iniciar sesión, Claude debe comunicar proactivamente (en el contexto o en su primer mensaje) cuáles skills `rmv-*` están disponibles — nombre y descripción de una línea como mínimo.

### RF-03: Detección automática de nuevas skills
Cuando se agrega una nueva carpeta `rmv-{nombre}/` con su `SKILL.md` bajo `~/.claude/skills/`, la skill debe aparecer en la lista de la próxima sesión sin ninguna acción manual del usuario.

### RF-04: No interferencia con hooks existentes
El mecanismo de discovery NO debe romper ni degradar el comportamiento del hook de pixel-agents en `SessionStart` (`node C:\Users\Rolmy\.pixel-agents\hooks\claude-hook.js`).

### RF-05: Latencia de arranque
El mecanismo de discovery no debe añadir latencia perceptible al inicio de sesión.

---

## Criterios de aceptación

### AC-01 — Skills disponibles sin comando manual
**Dado** que el usuario abre Claude Code en cualquier proyecto
**Cuando** escribe un prompt que activa una skill rmv-* (ej: "vamos a crear una app")
**Entonces** la skill se invoca correctamente sin que el usuario haya ejecutado `skill-registry refresh`
**Verificación:** Prueba manual en sesión limpia; la skill responde.

### AC-02 — Lista proactiva en el primer mensaje contextual
**Dado** que el usuario inicia una sesión de Claude Code
**Cuando** Claude procesa su primer prompt
**Entonces** Claude incluye (o ya tiene en contexto) la lista de skills rmv-* instaladas con su nombre y trigger
**Verificación:** Revisar el primer turno de Claude en sesión nueva.

### AC-03 — Nueva skill detectada en la próxima sesión
**Dado** que el usuario copia una nueva carpeta `~/.claude/skills/rmv-nueva/SKILL.md`
**Cuando** abre una nueva sesión de Claude Code
**Entonces** la nueva skill aparece en la lista de skills disponibles
**Verificación:** Crear skill de prueba `rmv-test-probe`, iniciar sesión nueva, preguntar a Claude qué skills rmv-* hay.

### AC-04 — Hook pixel-agents sigue funcionando
**Dado** que el mecanismo de discovery está instalado
**Cuando** Claude Code inicia sesión
**Entonces** el hook `node C:\Users\Rolmy\.pixel-agents\hooks\claude-hook.js` se ejecuta sin error
**Verificación:** Revisar que no hay errores de hook; comportamiento de pixel-agents inalterado.

### AC-05 — Latencia de arranque < 2 segundos
**Dado** que el mecanismo de discovery está activo
**Cuando** Claude Code inicia una nueva sesión
**Entonces** el overhead total del discovery no supera 2 segundos
**Verificación:** Delta < 2000ms con y sin el hook.

### AC-06 (Seguridad) — El script de discovery no expone credenciales
**Dado** que el script de discovery lee `~/.claude/skills/`
**Cuando** genera su output
**Entonces** el output contiene SOLO nombres de skills, nunca contenido de `.env`, tokens, ni secrets
**Verificación:** Revisión estática del script; output no contiene patrones `sk-`, `ghp_`, `AKIA`, `password=`.

---

## Requisitos no funcionales
- El script de discovery debe ser idempotente.
- El script debe fallar silenciosamente si el directorio `~/.claude/skills/` no existe.
- Compatible con Windows 11 + PowerShell como shell primario.
- Node.js disponible en PATH (ya confirmado por pixel-agents hook).

## Fuera de alcance
- Modificar el contenido de las SKILL.md existentes.
- Agregar UI gráfica o dashboard.
- Cambiar el sistema de plugins de Claude Code.

## Dependencias
- `~/.claude/skills/rmv-*/SKILL.md` debe existir y tener estructura válida.
- Claude Code soporta múltiples hooks por evento (confirmado por arquitectura del `settings.json` actual).
