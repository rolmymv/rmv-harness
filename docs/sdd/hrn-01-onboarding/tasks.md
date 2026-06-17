# HRN-01 — Onboarding Scripts: Tasks

## Fase: Apply
**Slice**: HRN-01 — install.sh / install.ps1 / package-release.sh

---

### T1 — Crear install.sh en la raíz del repo
**Descripción**: Escribir el script Bash de instalación con el contenido exacto definido en design.md. Idempotente, `set -euo pipefail`, cubre macOS/Linux.
**Done when**: Archivo existe en `install.sh`, ejecutable (`chmod +x`), y `bash --norc -n install.sh` pasa sin errores de sintaxis.
**Archivos**: `install.sh`
**Depende de**: ninguna

---

### T2 — Crear install.ps1 en la raíz del repo
**Descripción**: Escribir el script PowerShell de instalación con el contenido exacto definido en design.md. Idempotente, cubre Windows 10/11 con PowerShell 7+.
**Done when**: Archivo existe en `install.ps1` y `pwsh -NoProfile -Command "Get-Command -Syntax ./install.ps1"` pasa sin errores.
**Archivos**: `install.ps1`
**Depende de**: ninguna

---

### T3 — Crear scripts/package-release.sh
**Descripción**: Escribir el script de empaquetado CI con el contenido exacto definido en design.md. Genera tarball + zip + SHA256SUMS para el GitHub Release.
**Done when**: Archivo existe en `scripts/package-release.sh`, ejecutable, y `bash --norc -n scripts/package-release.sh` pasa sin errores.
**Archivos**: `scripts/package-release.sh`
**Depende de**: ninguna

---

### T4 — Verificar design.md con rutas finales
**Descripción**: Confirmar que design.md refleja los paths definitivos; añadir sección "Implementation Notes" si está ausente.
**Done when**: Archivo no contiene paths provisionales ni TODOs abiertos relacionados con los scripts.
**Archivos**: `docs/sdd/hrn-01-onboarding/design.md`
**Depende de**: T1, T2, T3

---

### T5 — Guardar este tasks.md en disco
**Done when**: Archivo existe en `docs/sdd/hrn-01-onboarding/tasks.md`.
**Archivos**: `docs/sdd/hrn-01-onboarding/tasks.md`
**Depende de**: ninguna
