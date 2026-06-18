# Release Notes — v0.4.0

> Fecha: 2026-06-18
> Slice: HRN-04 — Portabilidad rmv-model-router

## Highlights

El `rmv-model-router` ahora opera en cuatro entornos agénticos simultáneamente: Claude Code
(stdio), VS Code Copilot Agent Mode (HTTP-SSE), Hermes Agent (HTTP-SSE) y Google Antigravity
(HTTP-SSE). Un único servidor, un único proceso — transport dual activado por variable de entorno.
Sin cambios de API, sin migración de config existente.

## Changes

### rmv.router/server.mjs
- Transport dual: stdio por defecto; `RMV_TRANSPORT=http` activa `SSEServerTransport` en
  `127.0.0.1:${RMV_PORT}` (default 3747, bind a loopback).
- Validación de `RMV_MODELS_PATH` al startup: si el archivo no existe, el proceso termina con
  `exit(1)` y un mensaje accionable con la ruta esperada.
- Correcciones de code-review: C1 (`startsWith` en POST handler), A1 (try/catch en `server.connect`
  para evitar memory leak), A2 (import estático de `existsSync`), B1 (camelCase `transportMode`).

### .vscode/mcp.json *(nuevo)*
- Registro del router para VS Code Copilot Agent Mode (transport HTTP-SSE, `type: "sse"`).

### rmv.config/hermes-mcp.json *(nuevo)*
- Registro de referencia para Hermes Agent (transport HTTP-SSE).

### rmv.config/antigravity-mcp.json *(nuevo)*
- Registro de referencia para Google Antigravity (transport HTTP-SSE).

### docs/HARNESS.md
- Sección "Portabilidad del router" con matriz de 4 entornos: comando de arranque, transport,
  puerto y variable de activación para cada uno.

### docs/sdd/hrn-04-multi-agent/
- Artefactos SDD completos del ciclo (explore, proposal, spec, design, tasks).

## Breaking Changes

None. Los bindings `.mcp.json`, `config.mjs` y los adapters de roles existentes no fueron
modificados. Usuarios de v0.3.x no requieren ningún cambio en su configuración actual.

## Migration Guide

**Claude Code (stdio — sin cambios):** ninguna acción requerida.

**VS Code Copilot Agent Mode:**
1. VS Code >= 1.99 con Copilot habilitado.
2. El archivo `.vscode/mcp.json` ya está en el repo.
3. Arrancar el router antes de abrir VS Code: `RMV_TRANSPORT=http node rmv.router/server.mjs`
4. Verificar con: Paleta de comandos → "MCP: List Servers" → `rmv-model-router` debe aparecer.

**Hermes Agent:**
1. Copiar `rmv.config/hermes-mcp.json` al directorio de configuración de Hermes.
2. Arrancar: `RMV_TRANSPORT=http RMV_PORT=3747 node rmv.router/server.mjs`

**Google Antigravity:**
1. Copiar `rmv.config/antigravity-mcp.json` al directorio de configuración de Antigravity.
2. Arrancar: `RMV_TRANSPORT=http RMV_PORT=3747 node rmv.router/server.mjs`

## Known Limitations

- El bind HTTP-SSE es exclusivamente a loopback (`127.0.0.1`). Entornos remotos o containerizados
  que requieran bind a `0.0.0.0` necesitan un proxy reverso externo — fuera de scope de HRN-04.
- Un único proceso no puede servir stdio y HTTP-SSE simultáneamente; se necesitan dos instancias
  si se quieren ambos modos activos al mismo tiempo.
- Autenticación en el endpoint HTTP-SSE no está implementada — asumida red privada/loopback.
- Orquestación multi-agente completa (fanout, roles ejecutores) requiere `Agent tool` de Claude
  Code — los entornos HTTP-SSE solo acceden a roles LLM puros. Ver HRN-05.
