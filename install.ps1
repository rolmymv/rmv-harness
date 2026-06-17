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
