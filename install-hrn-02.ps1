#Requires -Version 7.0
# ES: Script de instalación del HRN-02 — Skill Discovery Hook
# EN: HRN-02 installer — Skill Discovery Hook

[CmdletBinding()]
param()

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$HooksDir    = Join-Path $env:USERPROFILE ".claude\hooks"
$ScriptSrc   = Join-Path $PSScriptRoot ".claude\hooks\skill-discovery.js"
$ScriptDest  = Join-Path $HooksDir "skill-discovery.js"
$SettingsPath= Join-Path $env:USERPROFILE ".claude\settings.json"
$ClaudeMd    = Join-Path $env:USERPROFILE ".claude\CLAUDE.md"

Write-Host "=== HRN-02: Skill Discovery Hook Installer ===" -ForegroundColor Cyan
Write-Host ""

# ES: T1 — Crear directorio hooks si no existe / EN: T1 — Create hooks dir if missing
if (-not (Test-Path $HooksDir)) {
    New-Item -ItemType Directory -Path $HooksDir | Out-Null
    Write-Host "✓ Directorio creado: $HooksDir" -ForegroundColor Green
} else {
    Write-Host "→ Directorio ya existe: $HooksDir" -ForegroundColor Cyan
}

# ES: Copiar skill-discovery.js / EN: Copy skill-discovery.js
if (Test-Path $ScriptSrc) {
    Copy-Item -Path $ScriptSrc -Destination $ScriptDest -Force
    Write-Host "✓ Script copiado: $ScriptDest" -ForegroundColor Green
} else {
    Write-Warning "No se encontró el script fuente en: $ScriptSrc"
    Write-Warning "Asegúrate de ejecutar este script desde la raíz del repo del harness."
    exit 1
}

# ES: T3 — Patch settings.json: agregar segundo elemento a SessionStart (idempotente)
# EN: T3 — Patch settings.json: add second element to SessionStart (idempotent)
Write-Host "→ Verificando $SettingsPath..." -ForegroundColor Cyan

if (-not (Test-Path $SettingsPath)) {
    Write-Warning "No se encontró settings.json en: $SettingsPath"
    Write-Warning "Asegúrate de tener Claude Code instalado."
    exit 1
}

# ES: Backup antes de modificar / EN: Backup before modifying
Copy-Item -Path $SettingsPath -Destination "$SettingsPath.bak" -Force

$settings = Get-Content $SettingsPath -Raw | ConvertFrom-Json

# ES: Verificar si el hook ya existe (idempotente)
# EN: Check if hook already exists (idempotent)
$alreadyAdded = $false
if ($settings.hooks -and $settings.hooks.SessionStart) {
    foreach ($entry in $settings.hooks.SessionStart) {
        if ($entry.hooks -and $entry.hooks[0].command -like "*skill-discovery.js*") {
            $alreadyAdded = $true
            break
        }
    }
}

if ($alreadyAdded) {
    Write-Host "→ skill-discovery hook ya presente en SessionStart — nada que hacer." -ForegroundColor Cyan
} else {
    $newHook = [PSCustomObject]@{
        matcher = ""
        hooks   = @(
            [PSCustomObject]@{
                type    = "command"
                command = "node `"$ScriptDest`""
                timeout = 3
            }
        )
    }

    # ES: Agregar al array SessionStart existente
    # EN: Add to existing SessionStart array
    if (-not $settings.hooks) {
        $settings | Add-Member -MemberType NoteProperty -Name 'hooks' -Value ([PSCustomObject]@{})
    }
    if (-not $settings.hooks.PSObject.Properties['SessionStart']) {
        $settings.hooks | Add-Member -MemberType NoteProperty -Name 'SessionStart' -Value @()
    }

    $settings.hooks.SessionStart = $settings.hooks.SessionStart + $newHook
    $settings | ConvertTo-Json -Depth 10 | Set-Content $SettingsPath -Encoding UTF8
    Write-Host "✓ skill-discovery hook agregado a SessionStart (backup: .bak)" -ForegroundColor Green
}

# ES: T4 — Agregar sección Skill Discovery a CLAUDE.md (idempotente)
# EN: T4 — Append Skill Discovery section to CLAUDE.md (idempotent)
Write-Host "→ Verificando $ClaudeMd..." -ForegroundColor Cyan

$sectionHeader = "## Skill Discovery — RMV Skills"

$alreadyInMd = $false
if (Test-Path $ClaudeMd) {
    $mdContent = Get-Content $ClaudeMd -Raw -Encoding UTF8
    if ($mdContent -match [regex]::Escape($sectionHeader)) {
        $alreadyInMd = $true
    }
}

if ($alreadyInMd) {
    Write-Host "→ Sección Skill Discovery ya presente en CLAUDE.md — nada que hacer." -ForegroundColor Cyan
} else {
    $section = @"


$sectionHeader

<!-- ES: Instrucción declarativa de fallback para sesiones donde el hook SessionStart no está activo. -->
<!-- EN: Declarative fallback instruction for sessions where the SessionStart hook is not active. -->

Al iniciar cada sesión, si el hook ``skill-discovery.js`` ya emitió la lista de skills rmv-*, úsala directamente.
Si no hay lista en el contexto, anuncia proactivamente las skills rmv-* instaladas bajo ``~/.claude/skills/``
(carpetas que empiezan con ``rmv-``), con nombre y descripción de una línea de su ``SKILL.md``.

Este anuncio es silencioso si no hay skills rmv-* instaladas. Nunca leas ni expongas ``.env`` ni credenciales.
"@
    Add-Content -Path $ClaudeMd -Value $section -Encoding UTF8
    Write-Host "✓ Sección Skill Discovery agregada a CLAUDE.md" -ForegroundColor Green
}

Write-Host ""
Write-Host "=== HRN-02 instalado correctamente ===" -ForegroundColor Green
Write-Host ""
Write-Host "Próximos pasos:" -ForegroundColor Cyan
Write-Host "  1. Reinicia Claude Code para activar el nuevo SessionStart hook."
Write-Host "  2. Verifica que el hook funciona:"
Write-Host "     node `"$ScriptDest`""
Write-Host "  3. Confirma que el hook de pixel-agents sigue funcionando (AC-04)."
Write-Host ""
