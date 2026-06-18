# HRN-05 — Explore: Orquestación Portable

> Fecha: 2026-06-18
> Slice: HRN-05 — Orquestación multi-agente sin Agent tool

## Estado actual del harness

El `rmv-orchestrator` tiene dos vías de despacho hardcodeadas en la SKILL:

| Vía | Mecanismo | Portable fuera de Claude Code |
|-----|-----------|-------------------------------|
| Roles `provider: claude` | `Agent tool` (nativo Claude Code) | ❌ No |
| Roles no-Claude | `rmv_invoke` vía MCP | ✅ Sí |

### Roles atados al `Agent tool` pre-HRN-05 (13+ de 18)

Todos los roles `provider: claude` se lanzaban con `Agent tool`. Eso incluye roles que
son LLM-puros (no necesitan herramientas): rmv-backlog, rmv-requirements, rmv-architect,
rmv-cloud-architect, rmv-security, rmv-testing, rmv-devops, rmv-code-review, rmv-release,
rmv-uxui, rmv-data.

## El problema arquitectónico real

El `Agent tool` hace DOS cosas no separables bajo la lógica actual:
1. Invoca al LLM del rol con su system prompt + contexto
2. Le da herramientas de ejecución (Bash, Read, Edit, Write...) al subagente

El adaptador `anthropic.mjs` ya cubre el punto 1. El punto 2 es el verdadero gap.

## Hallazgos clave

**F1 — La mayoría de roles son LLM puros**
10-14 de 18 roles solo necesitan texto in → texto out. `Agent tool` es overkill para ellos.
`rmv_invoke` ya funciona; el bloqueante era solo la convención `provider: claude` → Agent.

**F2 — El adaptador `anthropic.mjs` ya puede llamar roles Claude via API directa**
`resolveBinding("rmv-architect")` resuelve `provider: claude` → `kind: anthropic` → 
el adaptador hace la llamada HTTP correctamente. No hay código nuevo en `adapters/`.

**F3 — Los roles ejecutores son el límite real**
`rmv-vcs`, `rmv-uat`, `rmv-figma`, `rmv-orchestrator` necesitan herramientas reales.
Estos NO pueden ser reemplazados por LLM puro en HRN-05. Deferred → HRN-06.

**F4 — HRN-05 tiene dos capas independientes**
- Capa A (baja fricción): mover 14 roles LLM-puro a `rmv_invoke`. Alto impacto, bajo riesgo.
- Capa B (compleja): executor bridge para rmv-vcs/uat/figma. → HRN-06.

## Portability gap matrix (post-HRN-04 / pre-HRN-05)

| Entorno | LLM-puro roles | Ejecutores | Orquestador |
|---------|---------------|------------|-------------|
| Claude Code | ✅ Agent tool (overkill) | ✅ Agent tool | ✅ |
| VS Code Copilot | ❌ | ❌ | ❌ |
| Hermes Agent | ❌ | ❌ | ❌ |
| Antigravity | ❌ | ❌ | ❌ |

## Portability gap matrix (post-HRN-05)

| Entorno | LLM-puro roles (14) | Ejecutores (4) | Orquestador |
|---------|---------------------|----------------|-------------|
| Claude Code | ✅ rmv_invoke | ✅ Agent tool | ✅ |
| VS Code Copilot | ✅ rmv_invoke | ❌ bloqueado (HRN-06) | ⚠️ parcial |
| Hermes / Antigravity | ✅ rmv_invoke | ❌ bloqueado (HRN-06) | ⚠️ parcial |

## Recomendación

GO con scope Capa A. Capa B → HRN-06.
