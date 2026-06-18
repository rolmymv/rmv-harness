# HRN-04 Tasks — Portabilidad rmv-model-router

> Fecha: 2026-06-18
> Fase: Tasks
> Slice: HRN-04 — Soporte multi-agente

## Work-units

### T1 — Modificar rmv.router/server.mjs (transport dual + validación RMV_MODELS_PATH)

**Archivos:** `rmv.router/server.mjs`
**Criterios:** F1, F2, F3, F4, S1, Q1, Q2, Q3

Cambios exactos según design.md:
1. Añadir imports: `SSEServerTransport` + `http` (nativo Node).
2. Insertar validación de `RMV_MODELS_PATH` antes de `const server = ...` (línea 21 actual).
3. Reemplazar bloque de arranque (líneas 89–92) por lógica condicional stdio/http.
4. Bind HTTP exclusivamente a `127.0.0.1` (S1).

**Estimación:** 30 min  
**Bloqueante para:** T5 (verify), T6 (tests)

---

### T2 — Crear .vscode/mcp.json

**Archivos:** `.vscode/mcp.json` (nuevo)
**Criterios:** F5

Contenido exacto en design.md, sección "Contenido exacto de .vscode/mcp.json".

**Estimación:** 5 min  
**Bloqueante para:** nada (verificación manual requiere VS Code)

---

### T3 — Crear rmv.config/hermes-mcp.json

**Archivos:** `rmv.config/hermes-mcp.json` (nuevo)
**Criterios:** F6, S2, S3

Contenido exacto en design.md, sección "Contenido exacto de rmv.config/hermes-mcp.json".

**Estimación:** 5 min

---

### T4 — Crear rmv.config/antigravity-mcp.json

**Archivos:** `rmv.config/antigravity-mcp.json` (nuevo)
**Criterios:** F7, S2, S3

Contenido exacto en design.md, sección "Contenido exacto de rmv.config/antigravity-mcp.json".

**Estimación:** 5 min

---

### T5 — Actualizar .env.example

**Archivos:** `.env.example`
**Criterios:** D2

Añadir sección de variables HRN-04 al final del archivo (contenido exacto en design.md).

**Estimación:** 5 min

---

### T6 — Actualizar docs/HARNESS.md con matriz de entornos

**Archivos:** `docs/HARNESS.md`
**Criterios:** D1

Insertar sección "Portabilidad del router / Router portability (HRN-04)" (contenido exacto en design.md).

**Estimación:** 5 min

---

### T7 — Verificación manual de F1/F2/F3/F4/S1

**Artefacto:** resultado de la secuencia de verificación manual de design.md
**Criterios:** F1, F2, F3, F4, S1

Ejecutar la secuencia de verificación de design.md y documentar el resultado en un archivo `verify-manual.md`.

**Estimación:** 15 min  
**Bloqueante para:** T8 (gate DevSecOps)

---

### T8 — Gate DevSecOps: secret-scan + node --test

**Criterios:** Q1, S2, DoD

```powershell
# secret-scan: no deben haber secrets en configs
rg "(key|token|secret|password)" rmv.config/ .vscode/ --type json

# regression test
cd rmv.router && node --test

# backward compat check
git diff --stat -- .mcp.json rmv.router/config.mjs rmv.router/adapters/
# esperado: sin cambios en esos archivos
```

**Estimación:** 10 min

---

### T9 — Commit convencional via rmv-vcs

**Criterios:** DoD (git sin push directo a main)

Mensaje convencional propuesto:
```
feat(router): add stdio/http dual transport for multi-agent portability (HRN-04)

- RMV_TRANSPORT=http activates SSEServerTransport on 127.0.0.1:RMV_PORT (default 3747)
- Early validation of RMV_MODELS_PATH with actionable exit(1) message
- Add .vscode/mcp.json, rmv.config/hermes-mcp.json, rmv.config/antigravity-mcp.json
- Update .env.example and docs/HARNESS.md with env matrix
```

**Estimación:** 5 min

---

## Orden de ejecución

```
T1 (server.mjs) → paralelo con T2, T3, T4, T5, T6
→ T7 (verify manual, depende de T1)
→ T8 (gate DevSecOps)
→ T9 (commit)
```

T2, T3, T4, T5, T6 son independientes entre sí y pueden ejecutarse en paralelo con T1.
