# HRN-02 — Skill Discovery Hook: Tasks

## Fase: Apply
**Slice**: HRN-02 — skill-discovery.js / install-hrn-02.ps1 / settings.json / CLAUDE.md

---

### T1 — Crear .claude/hooks/skill-discovery.js
**Descripción**: Escribir el script Node.js de discovery con el contenido exacto definido en design.md. Lee skills instaladas y emite la lista en stdout para el SessionStart hook.
**Done when**: Archivo existe en `.claude/hooks/skill-discovery.js` y `node --check .claude/hooks/skill-discovery.js` pasa sin errores de sintaxis.
**Archivos**: `.claude/hooks/skill-discovery.js`
**Depende de**: ninguna

---

### T2 — Crear install-hrn-02.ps1 en la raíz del repo
**Descripción**: Escribir el script PowerShell de instalación autónomo del hook con el contenido exacto definido en design.md. Registra el hook en `~/.claude/settings.json` de forma idempotente.
**Done when**: Archivo existe en `install-hrn-02.ps1` y `pwsh -NoProfile -Command "Get-Command -Syntax ./install-hrn-02.ps1"` pasa sin errores.
**Archivos**: `install-hrn-02.ps1`
**Depende de**: ninguna

---

### T3 — Modificar ~/.claude/settings.json: agregar entrada SessionStart
**Descripción**: Añadir el segundo elemento al array `SessionStart` con el comando exacto definido en design.md. Idempotente (no duplicar si ya existe).
**Done when**: `~/.claude/settings.json` es JSON válido y el array `SessionStart` contiene exactamente los dos elementos especificados en design.md.
**Archivos**: `~/.claude/settings.json`
**Depende de**: T1

---

### T4 — Modificar ~/.claude/CLAUDE.md: agregar sección Skill Discovery
**Descripción**: Añadir la sección "Skill Discovery" con el contenido exacto definido en design.md. No modificar ninguna otra sección existente.
**Done when**: La sección existe en el archivo con el encabezado correcto; resto del archivo inalterado.
**Archivos**: `~/.claude/CLAUDE.md`
**Depende de**: ninguna

---

### T5 — Guardar este tasks.md en disco
**Done when**: Archivo existe en `docs/sdd/hrn-02-skill-discovery/tasks.md`.
**Archivos**: `docs/sdd/hrn-02-skill-discovery/tasks.md`
**Depende de**: ninguna
