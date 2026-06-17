# HRN-03 — README Público: Tasks

## Fase: Apply
**Slice**: HRN-03 — README.md raíz del repo

---

### T1 — Crear README.md en la raíz del repo
**Descripción**: Escribir el README completo según la spec y el design de HRN-03. Secciones: Architecture (ASCII), Roles (tabla 18), SDD Lifecycle (tabla 8 fases), Model Providers (tabla 3), External Integrations, Prerequisites, Quick Start (placeholder HRN-01), License. Inglés puro, sin badges CI, sin paths absolutos.
**Done when**: Archivo existe en `README.md`, tiene todas las secciones definidas en design.md, pasa la verificación de seguridad S-1/S-2 de la spec.
**Archivos**: `README.md`
**Depende de**: ninguna

---

### T2 — Verificar referencias cruzadas en README.md
**Descripción**: Confirmar que los paths y comandos referenciados en README.md existen en el repo. Si alguno no existe, marcar con `<!-- TODO: HRN-0X -->`.
**Done when**: Todos los links internos apuntan a paths que existen o están marcados con comentario de rastreo.
**Archivos**: `README.md`
**Depende de**: T1

---

### T3 — Guardar este tasks.md en disco
**Done when**: Archivo existe en `docs/sdd/hrn-03-readme/tasks.md`.
**Archivos**: `docs/sdd/hrn-03-readme/tasks.md`
**Depende de**: ninguna
