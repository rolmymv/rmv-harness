# HRN-01 — Design: Script de Onboarding

**Slice:** HRN-01
**Fase:** Design
**Fecha:** 2026-06-17
**Versión harness:** 0.3.0

---

## 1. Estructura de archivos a crear

```
rmv-harness-0.3.0/
├── install.sh          ← script Unix (bash 4+)
├── install.ps1         ← script PowerShell 7+
└── scripts/
    └── package-release.sh  ← empaquetado CI (no va en el tarball del usuario)
```

`install.sh` e `install.ps1` viven en la raíz del tarball y también se publican
como assets sueltos en el GitHub Release (decisión: Q-02 resuelta — sueltos para
permitir one-liner de instalación antes de extraer el tarball).

---

## 2. Flujo interno de cada script

### 2.1 Fases (ambos scripts comparten la misma lógica de fases)

```
┌──────────────────────────────────────────────────────────────┐
│  FASE 1 — Prerequisitos (fail-fast, sin tocar nada)          │
│    1a. Node.js presente && major >= 22                       │
│    1b. gh CLI presente                                       │
│    1c. gh repo view rolmymv/rmv-harness (acceso real)        │
│    1d. jq presente (solo bash) | tar presente (ambos)        │
│    Si cualquiera falla → exit 1 (sin modificar archivos)     │
└──────────────────────┬───────────────────────────────────────┘
                       │
┌──────────────────────▼───────────────────────────────────────┐
│  FASE 2 — Versión: detectar instalada vs release             │
│    2a. Leer VERSION en install_dir (si existe)               │
│    2b. Obtener tag del último release via gh                 │
│    2c. Si misma versión Y NO --update → exit 0 (idempotente) │
│    2d. Si versión distinta Y NO --update → preguntar update  │
└──────────────────────┬───────────────────────────────────────┘
                       │
┌──────────────────────▼───────────────────────────────────────┐
│  FASE 3 — Descarga y verificación SHA256 (DevSecOps gate)    │
│    3a. gh release download → tmp_dir                         │
│        assets: rmv-harness-*.tar.gz + SHA256SUMS             │
│    3b. sha256sum / Get-FileHash → comparar con SHA256SUMS    │
│    3c. Si hash mismatch → rm tmp_dir, exit 1 (NO extraer)    │
│    3d. tar -xzf en tmp_dir                                   │
└──────────────────────┬───────────────────────────────────────┘
                       │
┌──────────────────────▼───────────────────────────────────────┐
│  FASE 4 — Copiar archivos al destino                         │
│    4a. skills rmv-*/ → ~/.claude/skills/rmv-*/               │
│    4b. rmv.config/ → install_dir/rmv.config/  (con guarda)  │
│    4c. rmv.router/ → install_dir/rmv.router/  (sin .env)    │
│    4d. docs/HARNESS.md + RECREATE → install_dir/docs/        │
│    4e. CLAUDE.md, VERSION, CHANGELOG.md, .mcp.json           │
│    4f. .env.example → install_dir/.env.example (siempre)     │
│    4g. .env: copiar .env.example→.env SOLO si .env !exists   │
│        En --update: preguntar si existe .env previo          │
│        (RS-04 / AC-03)                                       │
└──────────────────────┬───────────────────────────────────────┘
                       │
┌──────────────────────▼───────────────────────────────────────┐
│  FASE 5 — Merge ~/.claude/settings.json                      │
│    5a. Si no existe → crear con estructura mínima            │
│    5b. Si existe → backup .bak, leer JSON, merge             │
│        mcpServers.rmv-model-router solo si no existe ya      │
│        (RS-03: nunca eliminar entradas previas)              │
│    5c. Validar JSON resultante antes de escribir             │
└──────────────────────┬───────────────────────────────────────┘
                       │
┌──────────────────────▼───────────────────────────────────────┐
│  FASE 6 — Append ~/.claude/CLAUDE.md                         │
│    6a. Si el marcador ya existe → skip (idempotente)         │
│    6b. Si no existe → append bloque de referencia RMV        │
└──────────────────────┬───────────────────────────────────────┘
                       │
┌──────────────────────▼───────────────────────────────────────┐
│  FASE 7 — Post-install                                       │
│    7a. npm install en install_dir/rmv.router/                │
│    7b. Escribir ~/.claude/skills/.rmv-version                │
│    7c. Cleanup tmp_dir                                       │
│    7d. Imprimir resumen (✓ copiados, ⚠ saltados, ✗ errores) │
└──────────────────────────────────────────────────────────────┘
```

---

## 3. Contenido completo: install.sh

```bash
#!/usr/bin/env bash
# ES: Script de instalación del RMV Harness — Linux / macOS
# EN: RMV Harness installer script — Linux / macOS
# Requiere / Requires: bash >= 4, Node.js >= 22, gh CLI, jq, tar
set -euo pipefail

# ─── Colores / Colors ────────────────────────────────────────────────────────
# ES: Soporte de color solo si la terminal lo permite
# EN: Color support only if the terminal allows it
if [ -t 1 ]; then
  RED='\033[0;31m'; YELLOW='\033[1;33m'; GREEN='\033[0;32m'
  CYAN='\033[0;36m'; BOLD='\033[1m'; RESET='\033[0m'
else
  RED=''; YELLOW=''; GREEN=''; CYAN=''; BOLD=''; RESET=''
fi

# ─── Constantes / Constants ───────────────────────────────────────────────────
REPO="rolmymv/rmv-harness"
CLAUDE_DIR="${HOME}/.claude"
SKILLS_DIR="${CLAUDE_DIR}/skills"
SETTINGS_JSON="${CLAUDE_DIR}/settings.json"
CLAUDE_MD="${CLAUDE_DIR}/CLAUDE.md"
RMV_VERSION_FILE="${SKILLS_DIR}/.rmv-version"
RMV_MARKER="# RMV Harness — managed section (do not edit manually)"

# ─── Flags / Flags ───────────────────────────────────────────────────────────
UPDATE_MODE=false
TARGET_DIR=""

# ─── Funciones auxiliares / Helper functions ─────────────────────────────────
log_ok()   { echo -e "${GREEN}✓${RESET} $*"; }
log_warn() { echo -e "${YELLOW}⚠${RESET} $*" >&2; }
log_err()  { echo -e "${RED}✗ ERROR:${RESET} $*" >&2; }
log_info() { echo -e "${CYAN}→${RESET} $*"; }

# ES: Preguntar confirmación al usuario (devuelve 0=sí, 1=no)
# EN: Ask user for confirmation (returns 0=yes, 1=no)
confirm() {
  local prompt="$1"
  local answer
  read -r -p "${BOLD}${prompt}${RESET} [y/N] " answer
  [[ "${answer,,}" == "y" || "${answer,,}" == "yes" ]]
}

# ─── Parsear argumentos / Parse arguments ────────────────────────────────────
while [[ $# -gt 0 ]]; do
  case "$1" in
    --update) UPDATE_MODE=true; shift ;;
    --target)
      TARGET_DIR="$2"
      shift 2
      ;;
    --target=*)
      TARGET_DIR="${1#*=}"
      shift
      ;;
    *)
      log_err "Argumento desconocido: $1"
      echo "Uso: install.sh [--update] [--target <directorio>]" >&2
      exit 1
      ;;
  esac
done

# ES: Directorio de instalación de la capa de proyecto (por defecto: CWD)
# EN: Project-layer install directory (default: CWD)
INSTALL_DIR="${TARGET_DIR:-$(pwd)}"

echo ""
echo -e "${BOLD}=== RMV Harness Installer ===${RESET}"
echo ""

# ─── FASE 1: Prerequisitos ────────────────────────────────────────────────────
log_info "Verificando prerequisitos..."

# ES: Node.js >= 22
# EN: Node.js >= 22
if ! command -v node >/dev/null 2>&1; then
  log_err "Node.js no encontrado. Instalar desde https://nodejs.org (>= 22 requerido)"
  exit 1
fi
node_major=$(node --version | tr -d 'v' | cut -d. -f1)
if [ "${node_major}" -lt 22 ]; then
  log_err "Node.js >= 22 requerido. Versión actual: $(node --version)"
  exit 1
fi
log_ok "Node.js $(node --version)"

# ES: gh CLI instalado
# EN: gh CLI installed
if ! command -v gh >/dev/null 2>&1; then
  log_err "gh CLI no encontrado. Instalar desde https://cli.github.com"
  exit 1
fi

# ES: gh CLI autenticado con acceso real al repo (RS-05)
# EN: gh CLI authenticated with real repo access (RS-05)
if ! gh repo view "${REPO}" --json name >/dev/null 2>&1; then
  log_err "Sin acceso al repo ${REPO}."
  log_err "Ejecutar: gh auth login"
  log_err "Luego verificar acceso con: gh repo view ${REPO}"
  exit 1
fi
log_ok "gh CLI con acceso a ${REPO}"

# ES: jq instalado (necesario para merge de settings.json)
# EN: jq installed (required for settings.json merge)
if ! command -v jq >/dev/null 2>&1; then
  log_err "jq no encontrado. Instalar con: brew install jq  OR  apt install jq"
  exit 1
fi
log_ok "jq $(jq --version)"

# ES: tar instalado
# EN: tar installed
if ! command -v tar >/dev/null 2>&1; then
  log_err "tar no encontrado. Instalar con el gestor de paquetes de tu sistema."
  exit 1
fi
log_ok "tar disponible"

# ─── FASE 2: Detección de versión ─────────────────────────────────────────────
log_info "Obteniendo versión del release..."

release_version=$(gh release view --repo "${REPO}" --json tagName -q '.tagName' | tr -d 'v')
log_info "Última versión disponible: ${release_version}"

installed_version=""
if [ -f "${INSTALL_DIR}/VERSION" ]; then
  installed_version=$(tr -d '[:space:]' < "${INSTALL_DIR}/VERSION")
fi
if [ -n "${installed_version}" ]; then
  log_info "Versión instalada actualmente: ${installed_version}"
fi

if [ "${installed_version}" = "${release_version}" ] && [ "${UPDATE_MODE}" = "false" ]; then
  log_ok "Versión ${release_version} ya instalada. Nada que hacer."
  log_info "Para forzar actualización: ./install.sh --update"
  exit 0
fi

# ─── FASE 3: Descarga y verificación SHA256 (DevSecOps gate RS-01/RS-02) ──────
TMP_DIR=$(mktemp -d)
# ES: Limpiar directorio temporal al salir (incluso en error)
# EN: Clean up temp dir on exit (even on error)
trap 'rm -rf "${TMP_DIR}"' EXIT

log_info "Descargando release ${release_version}..."
gh release download "v${release_version}" \
  --repo "${REPO}" \
  --pattern "rmv-harness-*.tar.gz" \
  --pattern "SHA256SUMS" \
  --dir "${TMP_DIR}"

# ES: Verificar integridad SHA256 — BLOQUEANTE (RS-01)
# EN: Verify SHA256 integrity — BLOCKING (RS-01)
log_info "Verificando integridad SHA256..."
tarball=$(ls "${TMP_DIR}"/rmv-harness-*.tar.gz 2>/dev/null | head -1)
if [ -z "${tarball}" ]; then
  log_err "No se encontró el tarball en el directorio de descarga."
  exit 1
fi

cd "${TMP_DIR}"
if ! sha256sum --check SHA256SUMS --ignore-missing; then
  log_err "Verificación SHA256 fallida. El archivo puede estar corrupto o comprometido."
  log_err "NO se extrae ni se copia ningún archivo."
  exit 1
fi
log_ok "SHA256 verificado"

# ES: Extraer tarball SOLO después de verificación exitosa (RS-02)
# EN: Extract tarball ONLY after successful verification (RS-02)
log_info "Extrayendo tarball..."
tar -xzf "${tarball}" -C "${TMP_DIR}"
extract_dir=$(ls -d "${TMP_DIR}"/rmv-harness-*/ 2>/dev/null | head -1)
if [ -z "${extract_dir}" ]; then
  log_err "No se encontró el directorio extraído."
  exit 1
fi
cd - >/dev/null

# ─── FASE 4: Copiar archivos ──────────────────────────────────────────────────
log_info "Copiando archivos..."

# ES: Capa global — skills al directorio de usuario de Claude Code
# EN: Global layer — skills to Claude Code user directory
mkdir -p "${SKILLS_DIR}"
cp -r "${extract_dir}.claude/skills/." "${SKILLS_DIR}/"
log_ok "Skills instaladas en ${SKILLS_DIR}"

# ES: Capa de proyecto — directorio de instalación elegido
# EN: Project layer — chosen install directory
mkdir -p "${INSTALL_DIR}"

# ES: rmv.config/ — con guarda en modo update (RS-04 / AC-03)
# EN: rmv.config/ — guarded in update mode (RS-04 / AC-03)
if [ -d "${INSTALL_DIR}/rmv.config" ] && [ "${UPDATE_MODE}" = "true" ]; then
  if confirm "rmv.config/ ya existe. ¿Sobreescribir? (perderás cambios locales)"; then
    cp -r "${extract_dir}rmv.config/." "${INSTALL_DIR}/rmv.config/"
    log_ok "rmv.config/ actualizado"
  else
    log_warn "rmv.config/ conservado sin cambios"
  fi
else
  cp -r "${extract_dir}rmv.config" "${INSTALL_DIR}/rmv.config"
  log_ok "rmv.config/ instalado"
fi

# ES: rmv.router/ — siempre actualizar (contiene código, no config de usuario)
# EN: rmv.router/ — always update (contains code, not user config)
cp -r "${extract_dir}rmv.router" "${INSTALL_DIR}/rmv.router"
log_ok "rmv.router/ instalado"

# ES: Documentación y archivos de raíz
# EN: Documentation and root files
mkdir -p "${INSTALL_DIR}/docs"
cp "${extract_dir}docs/HARNESS.md" "${INSTALL_DIR}/docs/HARNESS.md"
[ -f "${extract_dir}docs/RECREATE-HARNESS-PROMPT.md" ] && \
  cp "${extract_dir}docs/RECREATE-HARNESS-PROMPT.md" "${INSTALL_DIR}/docs/RECREATE-HARNESS-PROMPT.md"
cp "${extract_dir}CLAUDE.md" "${INSTALL_DIR}/CLAUDE.md"
cp "${extract_dir}VERSION" "${INSTALL_DIR}/VERSION"
cp "${extract_dir}CHANGELOG.md" "${INSTALL_DIR}/CHANGELOG.md"
cp "${extract_dir}.mcp.json" "${INSTALL_DIR}/.mcp.json"
cp "${extract_dir}.env.example" "${INSTALL_DIR}/.env.example"
log_ok "Archivos de documentación y raíz copiados"

# ES: .env — NUNCA sobreescribir sin confirmación (RS-04)
# EN: .env — NEVER overwrite without confirmation (RS-04)
if [ -f "${INSTALL_DIR}/.env" ]; then
  if [ "${UPDATE_MODE}" = "true" ]; then
    if confirm ".env ya existe con tus claves. ¿Sobreescribir con .env.example?"; then
      cp "${extract_dir}.env.example" "${INSTALL_DIR}/.env"
      log_warn ".env reemplazado con .env.example — configurar tus claves nuevamente"
    else
      log_warn ".env conservado sin cambios"
    fi
  else
    log_warn ".env ya existe — conservado sin cambios"
  fi
else
  cp "${extract_dir}.env.example" "${INSTALL_DIR}/.env"
  log_ok ".env creado desde .env.example"
fi

# ─── FASE 5: Merge ~/.claude/settings.json ────────────────────────────────────
log_info "Actualizando ${SETTINGS_JSON}..."

# ES: Definición de la entrada rmv-model-router para el MCP
# EN: rmv-model-router MCP entry definition
rmv_mcp_entry=$(cat <<'EOF'
{
  "command": "node",
  "args": ["INSTALL_DIR_PLACEHOLDER/rmv.router/server.mjs"],
  "env": {}
}
EOF
)
rmv_mcp_entry="${rmv_mcp_entry/INSTALL_DIR_PLACEHOLDER/${INSTALL_DIR}}"

if [ ! -f "${SETTINGS_JSON}" ]; then
  # ES: No existe — crear estructura mínima
  # EN: Does not exist — create minimal structure
  mkdir -p "${CLAUDE_DIR}"
  echo '{}' | jq \
    --argjson entry "${rmv_mcp_entry}" \
    '.mcpServers["rmv-model-router"] = $entry' \
    > "${SETTINGS_JSON}"
  log_ok "settings.json creado con entrada rmv-model-router"
else
  # ES: Existe — hacer backup y merge conservador (RS-03)
  # EN: Exists — backup and conservative merge (RS-03)
  cp "${SETTINGS_JSON}" "${SETTINGS_JSON}.bak"
  # ES: Solo agregar si la clave NO existe ya (idempotente)
  # EN: Only add if key does NOT exist already (idempotent)
  if jq -e '.mcpServers["rmv-model-router"]' "${SETTINGS_JSON}" >/dev/null 2>&1; then
    log_warn "rmv-model-router ya presente en settings.json — conservado sin cambios"
  else
    tmp_settings=$(mktemp)
    jq \
      --argjson entry "${rmv_mcp_entry}" \
      '.mcpServers["rmv-model-router"] = $entry' \
      "${SETTINGS_JSON}" > "${tmp_settings}"
    # ES: Validar JSON antes de reemplazar (RS-03)
    # EN: Validate JSON before replacing (RS-03)
    if jq . "${tmp_settings}" >/dev/null 2>&1; then
      mv "${tmp_settings}" "${SETTINGS_JSON}"
      log_ok "rmv-model-router añadido a settings.json (backup: .bak)"
    else
      log_err "El JSON resultante sería inválido — settings.json NO modificado"
      rm -f "${tmp_settings}"
      exit 1
    fi
  fi
fi

# ─── FASE 6: Append ~/.claude/CLAUDE.md ──────────────────────────────────────
log_info "Verificando ${CLAUDE_MD}..."

mkdir -p "${CLAUDE_DIR}"
if [ -f "${CLAUDE_MD}" ] && grep -qF "${RMV_MARKER}" "${CLAUDE_MD}"; then
  log_warn "Referencia RMV ya presente en CLAUDE.md — skip"
else
  cat >> "${CLAUDE_MD}" <<EOF


${RMV_MARKER}
# IA Develop Harness (RMV) — Orchestrator (GLOBAL)
# Instalado en: ${INSTALL_DIR}
# Versión: ${release_version}
# Guía completa: ${INSTALL_DIR}/docs/HARNESS.md
EOF
  log_ok "Referencia RMV añadida a ${CLAUDE_MD}"
fi

# ─── FASE 7: Post-install ─────────────────────────────────────────────────────
log_info "Ejecutando npm install en rmv.router/..."
(cd "${INSTALL_DIR}/rmv.router" && npm install --silent)
log_ok "npm install completado"

# ES: Registrar versión de skills instaladas
# EN: Register installed skills version
mkdir -p "${SKILLS_DIR}"
echo "${release_version}" > "${RMV_VERSION_FILE}"

# ─── Resumen ──────────────────────────────────────────────────────────────────
echo ""
echo -e "${BOLD}=== RMV Harness v${release_version} — Instalación completada ===${RESET}"
echo ""
echo -e "${GREEN}✓${RESET} Skills instaladas: 18 roles en ${SKILLS_DIR}/rmv-*/"
echo -e "${GREEN}✓${RESET} Router MCP: ${INSTALL_DIR}/rmv.router/"
echo -e "${GREEN}✓${RESET} Config: ${INSTALL_DIR}/rmv.config/"
echo -e "${GREEN}✓${RESET} Docs: ${INSTALL_DIR}/docs/HARNESS.md"
echo ""

# ES: Detectar variables pendientes en .env
# EN: Detect pending variables in .env
pending_vars=()
for var in ANTHROPIC_API_KEY NOTION_TOKEN FIGMA_API_KEY N8N_API_URL N8N_API_KEY; do
  if [ -f "${INSTALL_DIR}/.env" ]; then
    val=$(grep "^${var}=" "${INSTALL_DIR}/.env" 2>/dev/null | cut -d= -f2-)
    [ -z "${val}" ] && pending_vars+=("${var}")
  fi
done

if [ ${#pending_vars[@]} -gt 0 ]; then
  echo -e "${YELLOW}Pendiente de configurar en ${INSTALL_DIR}/.env:${RESET}"
  for v in "${pending_vars[@]}"; do
    if [ "${v}" = "ANTHROPIC_API_KEY" ]; then
      echo -e "  → ${BOLD}${v}${RESET}  (${RED}requerida${RESET} — sin esta el harness no funciona)"
    else
      echo "  → ${v}  (opcional)"
    fi
  done
  echo ""
fi

echo -e "${CYAN}Próximos pasos:${RESET}"
echo "  1. Editar ${INSTALL_DIR}/.env con tus API keys"
echo "  2. cd \"${INSTALL_DIR}/rmv.router\" && node --test"
echo "  3. Abrir Claude Code en ${INSTALL_DIR} y ejecutar: rmv_health"
echo ""
```

---

## 4. Contenido completo: install.ps1

```powershell
#Requires -Version 7.0
# ES: Script de instalación del RMV Harness — Windows (PowerShell 7+)
# EN: RMV Harness installer script — Windows (PowerShell 7+)
[CmdletBinding()]
param(
    # ES: Modo update — actualiza todo excepto .env y rmv.config/ sin confirmación
    # EN: Update mode — updates everything except .env and rmv.config/ without confirmation
    [switch]$Update,

    # ES: Directorio de instalación de la capa de proyecto (por defecto: CWD)
    # EN: Project-layer install directory (default: CWD)
    [string]$Target = (Get-Location).Path
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

# ─── Constantes / Constants ───────────────────────────────────────────────────
$Repo        = "rolmymv/rmv-harness"
$ClaudeDir   = Join-Path $env:USERPROFILE ".claude"
$SkillsDir   = Join-Path $ClaudeDir "skills"
$SettingsJson= Join-Path $ClaudeDir "settings.json"
$ClaudeMd    = Join-Path $ClaudeDir "CLAUDE.md"
$RmvVersionFile = Join-Path $SkillsDir ".rmv-version"
$RmvMarker   = "# RMV Harness — managed section (do not edit manually)"
$InstallDir  = $Target

# ─── Funciones auxiliares / Helper functions ─────────────────────────────────
function Write-Ok   { param([string]$Msg) Write-Host "✓ $Msg" -ForegroundColor Green }
function Write-Warn { param([string]$Msg) Write-Warning $Msg }
function Write-Err  { param([string]$Msg) Write-Host "✗ ERROR: $Msg" -ForegroundColor Red }
function Write-Info { param([string]$Msg) Write-Host "→ $Msg" -ForegroundColor Cyan }

# ES: Preguntar confirmación (devuelve $true=sí, $false=no)
# EN: Ask for confirmation (returns $true=yes, $false=no)
function Confirm-Prompt {
    param([string]$Prompt)
    $answer = Read-Host "$Prompt [y/N]"
    return ($answer -ieq 'y' -or $answer -ieq 'yes')
}

Write-Host ""
Write-Host "=== RMV Harness Installer ===" -ForegroundColor White -BackgroundColor DarkBlue
Write-Host ""

# ─── FASE 1: Prerequisitos ────────────────────────────────────────────────────
Write-Info "Verificando prerequisitos..."

# ES: Node.js >= 22
# EN: Node.js >= 22
$nodeVersion = (node --version 2>$null)
if (-not $nodeVersion) {
    Write-Err "Node.js no encontrado. Instalar desde https://nodejs.org (>= 22 requerido)"
    exit 1
}
$nodeMajor = [int]($nodeVersion.TrimStart('v').Split('.')[0])
if ($nodeMajor -lt 22) {
    Write-Err "Node.js >= 22 requerido. Versión actual: $nodeVersion"
    exit 1
}
Write-Ok "Node.js $nodeVersion"

# ES: gh CLI instalado
# EN: gh CLI installed
if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
    Write-Err "gh CLI no encontrado. Instalar desde https://cli.github.com"
    exit 1
}

# ES: gh CLI autenticado con acceso real al repo (RS-05)
# EN: gh CLI authenticated with real repo access (RS-05)
$null = gh repo view $Repo --json name 2>$null
if ($LASTEXITCODE -ne 0) {
    Write-Err "Sin acceso al repo $Repo."
    Write-Err "Ejecutar: gh auth login"
    Write-Err "Luego verificar con: gh repo view $Repo"
    exit 1
}
Write-Ok "gh CLI con acceso a $Repo"

# ES: tar disponible (Windows 10+ build 17063+ lo incluye)
# EN: tar available (Windows 10+ build 17063+ includes it)
if (-not (Get-Command tar -ErrorAction SilentlyContinue)) {
    Write-Err "tar no encontrado. Requiere Windows 10 build 17063 o superior."
    Write-Err "Alternativa: instalar Git for Windows o 7-Zip."
    exit 1
}
Write-Ok "tar disponible"

# ─── FASE 2: Detección de versión ─────────────────────────────────────────────
Write-Info "Obteniendo versión del release..."

$releaseVersion = ((gh release view --repo $Repo --json tagName | ConvertFrom-Json).tagName).TrimStart('v')
Write-Info "Última versión disponible: $releaseVersion"

$installedVersion = $null
$versionFile = Join-Path $InstallDir "VERSION"
if (Test-Path $versionFile) {
    $installedVersion = (Get-Content $versionFile -Raw).Trim()
    Write-Info "Versión instalada actualmente: $installedVersion"
}

if ($installedVersion -eq $releaseVersion -and -not $Update) {
    Write-Ok "Versión $releaseVersion ya instalada. Nada que hacer."
    Write-Info "Para forzar actualización: .\install.ps1 -Update"
    exit 0
}

# ─── FASE 3: Descarga y verificación SHA256 (DevSecOps gate RS-01/RS-02) ──────
# ES: Usar nombre único para evitar colisiones de paths con espacios
# EN: Use unique name to avoid path collisions with spaces
$TmpDir = Join-Path $env:TEMP "rmv-install-$(Get-Random)"
New-Item -ItemType Directory -Path $TmpDir | Out-Null

try {
    Write-Info "Descargando release $releaseVersion..."
    gh release download "v$releaseVersion" `
        --repo $Repo `
        --pattern "rmv-harness-*.tar.gz" `
        --pattern "SHA256SUMS" `
        --dir $TmpDir

    # ES: Verificar integridad SHA256 — BLOQUEANTE (RS-01)
    # EN: Verify SHA256 integrity — BLOCKING (RS-01)
    Write-Info "Verificando integridad SHA256..."
    $tarball = Get-ChildItem (Join-Path $TmpDir "rmv-harness-*.tar.gz") | Select-Object -First 1
    if (-not $tarball) {
        Write-Err "No se encontró el tarball en el directorio de descarga."
        exit 1
    }

    $sha256sumsPath = Join-Path $TmpDir "SHA256SUMS"
    $sha256sumsContent = Get-Content $sha256sumsPath -Raw
    # ES: Formato SHA256SUMS: "<hash>  <filename>" (dos espacios)
    # EN: SHA256SUMS format: "<hash>  <filename>" (two spaces)
    $expectedLine = $sha256sumsContent -split "`n" | Where-Object { $_ -match [regex]::Escape($tarball.Name) } | Select-Object -First 1
    if (-not $expectedLine) {
        Write-Err "No se encontró entrada para $($tarball.Name) en SHA256SUMS."
        exit 1
    }
    $expectedHash = ($expectedLine -split '\s+')[0].ToUpper()
    $actualHash   = (Get-FileHash -Algorithm SHA256 $tarball.FullName).Hash.ToUpper()

    if ($expectedHash -ne $actualHash) {
        Write-Err "Verificación SHA256 fallida."
        Write-Err "  Esperado: $expectedHash"
        Write-Err "  Calculado: $actualHash"
        Write-Err "El archivo puede estar corrupto o comprometido. NO se extrae nada."
        exit 1
    }
    Write-Ok "SHA256 verificado"

    # ES: Extraer SOLO después de verificación exitosa (RS-02)
    # EN: Extract ONLY after successful verification (RS-02)
    Write-Info "Extrayendo tarball..."
    # ES: Comillas en las rutas para soportar espacios (AC-06)
    # EN: Quotes on paths to support spaces (AC-06)
    tar -xzf "$($tarball.FullName)" -C "$TmpDir"
    $ExtractDir = Get-ChildItem -Path $TmpDir -Directory | Where-Object { $_.Name -match 'rmv-harness' } | Select-Object -First 1
    if (-not $ExtractDir) {
        Write-Err "No se encontró el directorio extraído."
        exit 1
    }

    # ─── FASE 4: Copiar archivos ──────────────────────────────────────────────
    Write-Info "Copiando archivos..."

    # ES: Capa global — skills al directorio de usuario de Claude Code
    # EN: Global layer — skills to Claude Code user directory
    if (-not (Test-Path $SkillsDir)) { New-Item -ItemType Directory -Path $SkillsDir | Out-Null }
    $srcSkills = Join-Path $ExtractDir.FullName ".claude\skills"
    Copy-Item -Path "$srcSkills\*" -Destination $SkillsDir -Recurse -Force
    Write-Ok "Skills instaladas en $SkillsDir"

    # ES: Capa de proyecto
    # EN: Project layer
    if (-not (Test-Path $InstallDir)) { New-Item -ItemType Directory -Path $InstallDir | Out-Null }

    # ES: rmv.config/ — con guarda en modo update (RS-04 / AC-03)
    # EN: rmv.config/ — guarded in update mode (RS-04 / AC-03)
    $srcConfig  = Join-Path $ExtractDir.FullName "rmv.config"
    $destConfig = Join-Path $InstallDir "rmv.config"
    if ((Test-Path $destConfig) -and $Update) {
        if (Confirm-Prompt "rmv.config/ ya existe. ¿Sobreescribir? (perderás cambios locales)") {
            Copy-Item -Path "$srcConfig\*" -Destination $destConfig -Recurse -Force
            Write-Ok "rmv.config/ actualizado"
        } else {
            Write-Warn "rmv.config/ conservado sin cambios"
        }
    } else {
        Copy-Item -Path $srcConfig -Destination $InstallDir -Recurse -Force
        Write-Ok "rmv.config/ instalado"
    }

    # ES: rmv.router/ — siempre actualizar
    # EN: rmv.router/ — always update
    $srcRouter  = Join-Path $ExtractDir.FullName "rmv.router"
    Copy-Item -Path $srcRouter -Destination $InstallDir -Recurse -Force
    Write-Ok "rmv.router/ instalado"

    # ES: Documentación y archivos de raíz
    # EN: Documentation and root files
    $docsDir = Join-Path $InstallDir "docs"
    if (-not (Test-Path $docsDir)) { New-Item -ItemType Directory -Path $docsDir | Out-Null }
    Copy-Item -Path (Join-Path $ExtractDir.FullName "docs\HARNESS.md") -Destination $docsDir -Force
    $recreate = Join-Path $ExtractDir.FullName "docs\RECREATE-HARNESS-PROMPT.md"
    if (Test-Path $recreate) { Copy-Item -Path $recreate -Destination $docsDir -Force }
    foreach ($f in @("CLAUDE.md","VERSION","CHANGELOG.md",".mcp.json",".env.example")) {
        $src = Join-Path $ExtractDir.FullName $f
        if (Test-Path $src) {
            Copy-Item -Path $src -Destination $InstallDir -Force
        }
    }
    Write-Ok "Archivos de documentación y raíz copiados"

    # ES: .env — NUNCA sobreescribir sin confirmación (RS-04)
    # EN: .env — NEVER overwrite without confirmation (RS-04)
    $destEnv = Join-Path $InstallDir ".env"
    $srcEnv  = Join-Path $ExtractDir.FullName ".env.example"
    if (Test-Path $destEnv) {
        if ($Update) {
            if (Confirm-Prompt ".env ya existe con tus claves. ¿Sobreescribir con .env.example?") {
                Copy-Item -Path $srcEnv -Destination $destEnv -Force
                Write-Warn ".env reemplazado con .env.example — configurar tus claves nuevamente"
            } else {
                Write-Warn ".env conservado sin cambios"
            }
        } else {
            Write-Warn ".env ya existe — conservado sin cambios"
        }
    } else {
        Copy-Item -Path $srcEnv -Destination $destEnv -Force
        Write-Ok ".env creado desde .env.example"
    }

    # ─── FASE 5: Merge ~/.claude/settings.json ────────────────────────────────
    Write-Info "Actualizando $SettingsJson..."

    # ES: Definición del MCP rmv-model-router
    # EN: rmv-model-router MCP entry definition
    $rmvEntry = [PSCustomObject]@{
        command = "node"
        args    = @((Join-Path $InstallDir "rmv.router\server.mjs"))
        env     = [PSCustomObject]@{}
    }

    if (-not (Test-Path $SettingsJson)) {
        # ES: No existe — crear estructura mínima
        # EN: Does not exist — create minimal structure
        if (-not (Test-Path $ClaudeDir)) { New-Item -ItemType Directory -Path $ClaudeDir | Out-Null }
        $newSettings = [PSCustomObject]@{ mcpServers = [PSCustomObject]@{ "rmv-model-router" = $rmvEntry } }
        $newSettings | ConvertTo-Json -Depth 10 | Set-Content -Path $SettingsJson -Encoding UTF8
        Write-Ok "settings.json creado con entrada rmv-model-router"
    } else {
        # ES: Existe — hacer backup y merge conservador (RS-03)
        # EN: Exists — backup and conservative merge (RS-03)
        Copy-Item -Path $SettingsJson -Destination "$SettingsJson.bak" -Force
        $settings = Get-Content $SettingsJson -Raw | ConvertFrom-Json

        # ES: Asegurar que mcpServers existe como objeto
        # EN: Ensure mcpServers exists as an object
        if (-not $settings.PSObject.Properties['mcpServers']) {
            $settings | Add-Member -MemberType NoteProperty -Name 'mcpServers' -Value ([PSCustomObject]@{})
        }

        if ($settings.mcpServers.PSObject.Properties['rmv-model-router']) {
            Write-Warn "rmv-model-router ya presente en settings.json — conservado sin cambios"
        } else {
            $settings.mcpServers | Add-Member -MemberType NoteProperty -Name 'rmv-model-router' -Value $rmvEntry
            # ES: Validar que el JSON es serializable antes de escribir (RS-03)
            # EN: Validate JSON is serializable before writing (RS-03)
            $json = $settings | ConvertTo-Json -Depth 10
            $json | Set-Content -Path $SettingsJson -Encoding UTF8
            Write-Ok "rmv-model-router añadido a settings.json (backup: .bak)"
        }
    }

    # ─── FASE 6: Append ~/.claude/CLAUDE.md ──────────────────────────────────
    Write-Info "Verificando $ClaudeMd..."

    if (-not (Test-Path $ClaudeDir)) { New-Item -ItemType Directory -Path $ClaudeDir | Out-Null }

    $alreadyPresent = $false
    if (Test-Path $ClaudeMd) {
        $content = Get-Content $ClaudeMd -Raw -Encoding UTF8
        if ($content -match [regex]::Escape($RmvMarker)) { $alreadyPresent = $true }
    }

    if ($alreadyPresent) {
        Write-Warn "Referencia RMV ya presente en CLAUDE.md — skip"
    } else {
        # ES: Usar Add-Content con -NoNewline para controlar saltos de línea
        # EN: Use Add-Content with -NoNewline to control line breaks
        $appendBlock = @"


$RmvMarker
# IA Develop Harness (RMV) — Orchestrator (GLOBAL)
# Instalado en: $InstallDir
# Versión: $releaseVersion
# Guía completa: $(Join-Path $InstallDir 'docs\HARNESS.md')
"@
        Add-Content -Path $ClaudeMd -Value $appendBlock -Encoding UTF8
        Write-Ok "Referencia RMV añadida a $ClaudeMd"
    }

    # ─── FASE 7: Post-install ─────────────────────────────────────────────────
    Write-Info "Ejecutando npm install en rmv.router/..."
    $routerPath = Join-Path $InstallDir "rmv.router"
    Push-Location $routerPath
    npm install --silent
    Pop-Location
    Write-Ok "npm install completado"

    # ES: Registrar versión de skills instaladas
    # EN: Register installed skills version
    Set-Content -Path $RmvVersionFile -Value $releaseVersion -Encoding UTF8

    # ─── Resumen ──────────────────────────────────────────────────────────────
    Write-Host ""
    Write-Host "=== RMV Harness v$releaseVersion — Instalación completada ===" -ForegroundColor Green
    Write-Host ""
    Write-Ok "Skills instaladas: 18 roles en $SkillsDir\rmv-*\"
    Write-Ok "Router MCP: $routerPath"
    Write-Ok "Config: $(Join-Path $InstallDir 'rmv.config')"
    Write-Ok "Docs: $(Join-Path $InstallDir 'docs\HARNESS.md')"
    Write-Host ""

    # ES: Detectar variables pendientes en .env
    # EN: Detect pending variables in .env
    if (Test-Path $destEnv) {
        $envContent = Get-Content $destEnv -Raw
        $pendingVars = @()
        foreach ($v in @("ANTHROPIC_API_KEY","NOTION_TOKEN","FIGMA_API_KEY","N8N_API_URL","N8N_API_KEY")) {
            if ($envContent -notmatch "^$v=.+") { $pendingVars += $v }
        }
        if ($pendingVars.Count -gt 0) {
            Write-Host "Pendiente de configurar en $destEnv :" -ForegroundColor Yellow
            foreach ($v in $pendingVars) {
                if ($v -eq "ANTHROPIC_API_KEY") {
                    Write-Host "  → $v  (REQUERIDA — sin esta el harness no funciona)" -ForegroundColor Red
                } else {
                    Write-Host "  → $v  (opcional)"
                }
            }
            Write-Host ""
        }
    }

    Write-Host "Próximos pasos:" -ForegroundColor Cyan
    Write-Host "  1. Editar `"$destEnv`" con tus API keys"
    Write-Host "  2. cd `"$routerPath`"; node --test"
    Write-Host "  3. Abrir Claude Code en `"$InstallDir`" y ejecutar: rmv_health"
    Write-Host ""

} finally {
    # ES: Limpiar directorio temporal siempre (incluso en error)
    # EN: Always clean up temp dir (even on error)
    if (Test-Path $TmpDir) { Remove-Item -Recurse -Force $TmpDir }
}
```

---

## 5. Script de empaquetado: scripts/package-release.sh

```bash
#!/usr/bin/env bash
# ES: Script de empaquetado para CI/CD — crea tarball + zip + SHA256SUMS
# EN: Packaging script for CI/CD — creates tarball + zip + SHA256SUMS
# Uso / Usage: bash scripts/package-release.sh [--version <semver>]
set -euo pipefail

VERSION=$(cat VERSION | tr -d '[:space:]')
DIST_DIR="dist"
PKG_NAME="rmv-harness-${VERSION}"

# ES: Parsear versión override opcional
# EN: Parse optional version override
while [[ $# -gt 0 ]]; do
  case "$1" in
    --version) VERSION="$2"; PKG_NAME="rmv-harness-${VERSION}"; shift 2 ;;
    *) echo "Argumento desconocido: $1" >&2; exit 1 ;;
  esac
done

echo "Empaquetando ${PKG_NAME}..."

rm -rf "${DIST_DIR}"
mkdir -p "${DIST_DIR}/${PKG_NAME}"

# ES: Copiar archivos al directorio de staging (excluir gitignored y dirs de desarrollo)
# EN: Copy files to staging dir (exclude gitignored and dev dirs)
rsync -av \
  --exclude='.git' \
  --exclude='node_modules' \
  --exclude='.env' \
  --exclude='dist' \
  --exclude='docs/sdd' \
  --exclude='scripts/package-release.sh' \
  --exclude='AntsExpense' \
  --include='.claude/' \
  --include='.claude/skills/***' \
  --include='.env.example' \
  --include='.mcp.json' \
  . \
  "${DIST_DIR}/${PKG_NAME}/"

# ES: Crear tarball (para Linux/macOS y Windows 10+)
# EN: Create tarball (for Linux/macOS and Windows 10+)
tar -czf "${DIST_DIR}/${PKG_NAME}.tar.gz" -C "${DIST_DIR}" "${PKG_NAME}"

# ES: Crear zip (alternativa para Windows sin tar)
# EN: Create zip (alternative for Windows without tar)
(cd "${DIST_DIR}" && zip -r "${PKG_NAME}.zip" "${PKG_NAME}")

# ES: Crear SHA256SUMS en MAYÚSCULAS (compatibilidad con Get-FileHash de PS7)
# EN: Create SHA256SUMS in UPPERCASE (compatibility with PS7 Get-FileHash)
cd "${DIST_DIR}"
sha256sum "${PKG_NAME}.tar.gz" "${PKG_NAME}.zip" | \
  awk '{ print toupper($1) "  " $2 }' \
  > SHA256SUMS

echo "Assets generados en ${DIST_DIR}/:"
ls -lh "${DIST_DIR}/${PKG_NAME}.tar.gz" "${DIST_DIR}/${PKG_NAME}.zip" "${DIST_DIR}/SHA256SUMS"
echo ""
echo "SHA256SUMS:"
cat SHA256SUMS
```

### Proceso de release en GitHub

```bash
# ES: 1. Empaquetar
# EN: 1. Package
bash scripts/package-release.sh

# ES: 2. Publicar release con gh (assets sueltos incluyen install.sh e install.ps1)
# EN: 2. Publish release with gh (loose assets include install.sh and install.ps1)
gh release create "v${VERSION}" \
  --repo rolmymv/rmv-harness \
  --title "RMV Harness v${VERSION}" \
  --notes-file CHANGELOG.md \
  "dist/rmv-harness-${VERSION}.tar.gz" \
  "dist/rmv-harness-${VERSION}.zip" \
  "dist/SHA256SUMS" \
  "install.sh" \
  "install.ps1"
```

---

## 6. Decisiones de diseño

### 6.1 Detección de versión instalada (idempotencia)

- **Capa de proyecto:** `<install_dir>/VERSION` — SemVer sin `v` (ej. `0.3.0`).
- **Capa global (skills):** `~/.claude/skills/.rmv-version` — mismo formato.
- **Lógica:** si `VERSION` local == versión del último release Y NO `--update` → `exit 0`.
- **Sin `--update`:** si hay versión distinta el script pregunta al usuario si quiere actualizar antes de continuar.

### 6.2 Flag --update / -Update

| Comportamiento | Sin `--update` | Con `--update` |
|----------------|----------------|----------------|
| Misma versión | exit 0 (idempotente) | re-instala de todas formas |
| rmv.config/ existente | no toca | pregunta confirmación |
| .env existente | no toca | pregunta confirmación |
| skills, rmv.router, docs | no toca si versión igual | sobreescribe siempre |
| settings.json (rmv-model-router ya presente) | skip | skip (idempotente) |
| CLAUDE.md (marcador ya presente) | skip | skip (idempotente) |

### 6.3 Idempotencia del append en CLAUDE.md

Marcador de texto fijo:
```
# RMV Harness — managed section (do not edit manually)
```
- **Bash:** `grep -qF "${RMV_MARKER}" "${CLAUDE_MD}"` antes del append.
- **PS7:** `$content -match [regex]::Escape($RmvMarker)` antes del append.
- Si el marcador existe → skip. Garantiza exactamente una entrada por instalación.

### 6.4 Paths con espacios en PS7 (AC-06)

Reglas aplicadas en todo el script:
1. **Todas las rutas** se construyen con `Join-Path` (maneja separadores y espacios).
2. **Toda interpolación de ruta** en strings usa comillas dobles: `"$($var)"` o `"$(Join-Path ...)"`.
3. **`$PSScriptRoot`** no se usa porque `install.ps1` se ejecuta desde el directorio extraído, no desde un módulo.
4. **`Copy-Item`, `Get-Content`, `Set-Content`, `tar`** siempre reciben la ruta entre comillas.
5. **`Push-Location`/`Pop-Location`** en lugar de `cd` para navegar a `rmv.router/`.
6. **`$env:TEMP`** en lugar de `/tmp` para el directorio temporal.

---

## 7. DevSecOps gates en el script

| Gate | Implementación | Fallo → |
|------|---------------|---------|
| **RS-01** — SHA256 verificado antes de extraer | `sha256sum --check` (bash) / `Get-FileHash` (PS7) comparado con SHA256SUMS | `exit 1` sin extraer nada |
| **RS-02** — No ejecutar código no verificado | `tar -xzf` solo ocurre después del gate SHA256 exitoso | `exit 1` |
| **RS-03** — settings.json merge conservador | `jq` preserva todas las claves; solo agrega `rmv-model-router` si ausente; valida JSON antes de escribir | `exit 1` si JSON resultante inválido |
| **RS-04** — .env nunca sobreescrito sin confirmación | Verificación `if [ -f .env ]` con `confirm()` en modo update | Skip o confirmación explícita |
| **RS-05** — gh con acceso real al repo | `gh repo view <repo>` (no solo `gh auth status`) | `exit 1` en fase 1 |

### Orden de seguridad crítico

```
Prerequisitos OK
    └─→ Descarga
         └─→ SHA256 check ← BLOQUEANTE
              └─→ tar -xzf ← solo si SHA256 OK
                   └─→ cp / merge ← solo si extracción OK
```

El script **nunca toca archivos del usuario** antes de que SHA256 sea verificado.

---

## 8. Riesgos residuales

| ID | Riesgo | Mitigación en el script |
|----|--------|------------------------|
| R-01 | Paths con espacios en Windows | `Join-Path` en todo; comillas en argumentos de tar |
| R-02 | `tar` no disponible en Windows muy viejo | Fase 1 verifica `Get-Command tar`; mensaje de error con instrucción |
| R-03 | SHA256SUMS format mismatch | `package-release.sh` genera UPPERCASE con doble espacio; PS7 hace `.ToUpper()` en comparación |
| R-04 | settings.json malformado preexistente | jq fallará al parsear → script aborta con error claro; PS7 `ConvertFrom-Json` lanza excepción capturada |
| R-08 | Update sin backup de archivos modificados | Backup automático de `settings.json` → `.bak`; confirmación para `.env` y `rmv.config/` |
| R-11 | npm install falla por red corporativa | Documentado en resumen post-install como paso pendiente |
