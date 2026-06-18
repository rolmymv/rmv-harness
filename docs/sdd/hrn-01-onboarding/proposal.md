# HRN-01 — Proposal: Script de Onboarding

**Slice:** HRN-01
**Fase:** Propose
**Fecha:** 2026-06-17
**Versión harness:** 0.3.0

---

## 1. Pregunta de diseño: ¿Script único o dos scripts?

### Opciones evaluadas

| Opción | Ventajas | Desventajas |
|--------|----------|-------------|
| Script único con detección de OS | Un solo archivo a mantener | Bash dentro de PowerShell o viceversa = magia frágil; errores difíciles de depurar; herramientas como `jq` no garantizadas en Windows |
| **Dos scripts separados (ELEGIDA)** | Idiomático por OS, fácil de depurar, toolchain nativo disponible | Duplicar lógica de alto nivel (~30 líneas de prose) |

**Decisión: dos scripts separados — `install.sh` (bash) e `install.ps1` (PowerShell 7+).**
Razón: la complejidad de paths con espacios (R-01) y el manejo de JSON (R-04) se resuelve idiomáticamente en cada plataforma. Intentar un polyfill shell es deuda técnica inmediata.

---

## 2. Merge de `~/.claude/settings.json` (R-04)

### Bash (`install.sh`)
```bash
# ES: Merge seguro con jq — agrega la clave mcpServers.rmv-model-router sin tocar el resto.
# EN: Safe merge with jq — adds mcpServers.rmv-model-router without touching the rest.
jq --argjson new_entry "$ROUTER_ENTRY" \
  '.mcpServers["rmv-model-router"] = $new_entry' \
  "$HOME/.claude/settings.json" > /tmp/settings_merged.json \
  && mv /tmp/settings_merged.json "$HOME/.claude/settings.json"
```
- Prerequisito: `jq` instalado (verificado como prerequisito explícito).
- Idempotente: si la clave ya existe, la sobreescribe con el valor correcto del release.

### PowerShell (`install.ps1`)
```powershell
# ES: Merge con ConvertFrom-Json / ConvertTo-Json, nativo en PS7.
# EN: Merge using ConvertFrom-Json / ConvertTo-Json, native in PS7.
$settings = Get-Content "$HOME\.claude\settings.json" | ConvertFrom-Json -AsHashtable
if (-not $settings.ContainsKey('mcpServers')) { $settings['mcpServers'] = @{} }
$settings['mcpServers']['rmv-model-router'] = $routerEntry
$settings | ConvertTo-Json -Depth 10 | Set-Content "$HOME\.claude\settings.json"
```
- No requiere herramientas externas.
- Idempotente.

---

## 3. Verificación SHA256 cross-platform (R-03)

| Plataforma | Herramienta | Notas |
|------------|-------------|-------|
| Linux/Mac | `sha256sum -c SHA256SUMS` | Nativo en GNU coreutils y macOS con `shasum -a 256` |
| Windows | `certutil -hashfile <file> SHA256` + comparación manual en PS | El archivo SHA256SUMS usa uppercase; certutil también produce uppercase — sin mismatch |

**Regla:** el archivo `SHA256SUMS` del release usa **UPPERCASE** para los hashes (compatibilidad con `certutil`). En Linux/Mac se normaliza el hash antes de comparar: `sha256sum | tr 'a-f' 'A-F'`.

---

## 4. Estructura del GitHub Release

```
GitHub Release vX.Y.Z
├── rmv-harness-X.Y.Z.tar.gz          # Linux / Mac
├── rmv-harness-X.Y.Z.zip             # Windows (Q-06)
├── SHA256SUMS                         # hashes UPPERCASE de ambos archivos
├── install.sh                         # archivo suelto (Q-02)
└── install.ps1                        # archivo suelto (Q-02)
```

- Los scripts sueltos permiten descarga directa sin necesidad de descargar el tarball primero.
- El tarball/zip incluye copias de `install.sh` / `install.ps1` para instalación offline.
- `SHA256SUMS` cubre únicamente el tarball y el zip (no los scripts sueltos — ellos son el bootstrap).
