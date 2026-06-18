# HRN-05 — Design: Orquestación Portable

> Fecha: 2026-06-18

## Cambios por archivo

### `rmv.config/rmv.models.yaml`
Añadir `execution_mode` a los 18 roles:
- `executor` (4): rmv-orchestrator, rmv-vcs, rmv-uat, rmv-figma
- `llm-pure` (14): todos los demás

### `rmv.router/config.mjs`
Añadir `executionMode: roleCfg.execution_mode ?? "llm-pure"` al objeto retornado por `resolveBinding`.

### `rmv.router/server.mjs`

**Guard en `rmv_invoke`** (antes del dispatch, después de `resolveBinding`):
```js
if (binding.executionMode === "executor") {
  return {
    content: [{ type: "text", text: `ERROR [EXECUTOR_ROLE]: ...` }],
    isError: true,
  };
}
```

**`rmv_list_models`** — añadir `execution_mode: b.executionMode` a cada fila del mapa.

### `rmv.router/test/adapters.test.mjs`
4 tests nuevos:
1. `resolveBinding` devuelve `executionMode: "llm-pure"` para rmv-architect
2. `resolveBinding` devuelve `executionMode: "executor"` para rmv-vcs
3. Todos los 14 roles `llm-pure` verificados en loop
4. Todos los 4 roles `executor` verificados en loop

### `~/.claude/skills/rmv-orchestrator/SKILL.md`
Reemplazar regla `provider: claude → Agent tool` por:
- `execution_mode: llm-pure` → `rmv_invoke` (cualquier entorno)
- `execution_mode: executor` → `Agent tool` (Claude Code) o error claro

### `docs/HARNESS.md`
Reemplazar sección "Ruteo multi-LLM" con tabla de despacho por `execution_mode` + entorno.

## Secuencia de implementación

```
T1: rmv.models.yaml
T2: config.mjs                    (lee YAML)
T3: server.mjs                    (usa resolveBinding)
T4: adapters.test.mjs             (verifica T2+T3)
T5: node --test                   (valida 19/19)
T6: secret-scan                   (paralelo con T5)
T7: SKILL rmv-orchestrator        (independiente)
T8: docs/HARNESS.md               (independiente)
T9: artefactos SDD + backlog      (al final)
T10: commit + PR                  (después de todo)
```

## Criterio de rollback

Si algún test regresa o el secret-scan falla, revertir los cambios en `server.mjs` y `config.mjs`
antes de commitear. El YAML es aditivo — no rompe nada si se revierte también.
