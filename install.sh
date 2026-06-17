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
# ES: Detectar comando SHA256 portable (GNU sha256sum en Linux; shasum -a 256 en macOS BSD)
# EN: Detect portable SHA256 command (GNU sha256sum on Linux; shasum -a 256 on macOS BSD)
if command -v sha256sum >/dev/null 2>&1; then
  _sha256_check() { sha256sum --check "$1" --ignore-missing; }
elif command -v shasum >/dev/null 2>&1; then
  _sha256_check() { shasum -a 256 --check "$1" --ignore-missing; }
else
  log_err "No se encontró sha256sum ni shasum. Instala coreutils (Linux) o usa macOS >= 10.5."
  exit 1
fi
if ! _sha256_check SHA256SUMS; then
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
