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
