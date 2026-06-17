# Explore — HRN-01 Script de Onboarding

> Fase: Explore · Slice: HRN-01 · Fecha: 2026-06-17
> Autor: rmv-requirements · Status: ok

---

## 1. Archivos del harness que deben copiarse durante el onboarding

El harness tiene dos capas de instalación con destinos distintos:

### 1a. Capa global — `~/.claude/` (user-level, Claude Code)

Estos archivos van al directorio de usuario de Claude Code y aplican a TODOS los proyectos:

| Origen (en el tarball) | Destino en la máquina del usuario |
|------------------------|-----------------------------------|
| `.claude/skills/rmv-*/SKILL.md` (18 archivos) | `~/.claude/skills/rmv-*/SKILL.md` |
| `.claude/settings.json` *(solo si no existe — merge, no overwrite)* | `~/.claude/settings.json` |

> ES: NOTA: `~/.claude/settings.json` puede tener config preexistente del usuario. El script
> NO debe sobreescribir; debe hacer merge de la sección `mcpServers` y `permissions`.
> EN: NOTE: `~/.claude/settings.json` may have pre-existing user config. The script must NOT
> overwrite; it must merge the `mcpServers` and `permissions` sections.

### 1b. Capa de proyecto — directorio de trabajo elegido por el usuario

| Origen (en el tarball) | Destino |
|------------------------|---------|
| `rmv.config/rmv.models.yaml` | `<install_dir>/rmv.config/rmv.models.yaml` |
| `rmv.config/rmv.memory-map.yaml` | `<install_dir>/rmv.config/rmv.memory-map.yaml` |
| `rmv.router/config.mjs` | `<install_dir>/rmv.router/config.mjs` |
| `rmv.router/server.mjs` | `<install_dir>/rmv.router/server.mjs` |
| `rmv.router/adapters/` (4 archivos .mjs) | `<install_dir>/rmv.router/adapters/` |
| `rmv.router/package.json` | `<install_dir>/rmv.router/package.json` |
| `.env.example` | `<install_dir>/.env.example` |
| `.mcp.json` | `<install_dir>/.mcp.json` |
| `docs/HARNESS.md` | `<install_dir>/docs/HARNESS.md` |
| `docs/RECREATE-HARNESS-PROMPT.md` | `<install_dir>/docs/RECREATE-HARNESS-PROMPT.md` |
| `CLAUDE.md` | `<install_dir>/CLAUDE.md` |
| `VERSION` | `<install_dir>/VERSION` |
| `CHANGELOG.md` | `<install_dir>/CHANGELOG.md` |

> ES: `node_modules/` NO se incluye en el tarball. El script corre `npm install` en
> `rmv.router/` como paso de post-instalación.
> EN: `node_modules/` is NOT in the tarball. The script runs `npm install` in
> `rmv.router/` as a post-install step.

**Archivos que NO se distribuyen:**
- `AntsExpense/` y otros proyectos gestionados con el harness (son proyectos del usuario, no del harness)
- `docs/sdd/` (artefactos SDD de proyectos concretos)
- `.env` (secretos — gitignored)
- `rmv.router/node_modules/`
- `.git/`

---

## 2. Prerequisitos y cómo detectarlos

### 2a. Node.js >= 22

**PowerShell:**
```powershell
$nodeVersion = node --version 2>$null
if (-not $nodeVersion) { Write-Error "Node.js no está instalado. Instalar desde https://nodejs.org"; exit 1 }
$nodeMajor = [int]($nodeVersion.TrimStart('v').Split('.')[0])
if ($nodeMajor -lt 22) { Write-Error "Node.js >= 22 requerido. Versión actual: $nodeVersion"; exit 1 }
```

**Bash/sh:**
```bash
if ! command -v node >/dev/null 2>&1; then
  echo "ERROR: Node.js no está instalado. Instalar desde https://nodejs.org" >&2; exit 1
fi
node_major=$(node --version | tr -d 'v' | cut -d. -f1)
if [ "$node_major" -lt 22 ]; then
  echo "ERROR: Node.js >= 22 requerido. Versión actual: $(node --version)" >&2; exit 1
fi
```

### 2b. gh CLI autenticado con acceso al repo

**PowerShell:**
```powershell
if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
  Write-Error "gh CLI no está instalado. Ver https://cli.github.com"; exit 1
}
$ghStatus = gh auth status 2>&1
if ($LASTEXITCODE -ne 0) { Write-Error "gh CLI no autenticado. Ejecutar: gh auth login"; exit 1 }
# Verificar acceso al repo destino
gh repo view rolmymv/rmv-harness --json name 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) { Write-Error "Sin acceso a rolmymv/rmv-harness. Solicitar acceso."; exit 1 }
```

**Bash/sh:**
```bash
if ! command -v gh >/dev/null 2>&1; then
  echo "ERROR: gh CLI no instalado. Ver https://cli.github.com" >&2; exit 1
fi
if ! gh auth status >/dev/null 2>&1; then
  echo "ERROR: gh CLI no autenticado. Ejecutar: gh auth login" >&2; exit 1
fi
if ! gh repo view rolmymv/rmv-harness --json name >/dev/null 2>&1; then
  echo "ERROR: Sin acceso a rolmymv/rmv-harness." >&2; exit 1
fi
```

### 2c. engram (warning, no error)

**PowerShell:**
```powershell
$engramOk = $false
try {
  # Engram corre como plugin de Claude Code; no tiene binario directo verificable
  # Verificar presencia del plugin en la config de Claude Code
  $claudePlugins = Get-Content "$env:USERPROFILE\.claude\settings.json" -ErrorAction SilentlyContinue | ConvertFrom-Json
  if ($claudePlugins.plugins -and ($claudePlugins.plugins | Where-Object { $_ -match 'engram' })) {
    $engramOk = $true
  }
} catch {}
if (-not $engramOk) {
  Write-Warning "engram no detectado. La memoria persistente entre sesiones no estará disponible."
  Write-Warning "Para instalarlo: https://github.com/Ejb503/systemprompt-mcp-notion (o el repo de engram)"
}
```

**Bash/sh:**
```bash
engram_ok=false
if [ -f "$HOME/.claude/settings.json" ] && grep -q 'engram' "$HOME/.claude/settings.json" 2>/dev/null; then
  engram_ok=true
fi
if [ "$engram_ok" = "false" ]; then
  echo "AVISO: engram no detectado. La memoria persistente entre sesiones no estará disponible." >&2
fi
```

> ES: PREGUNTA ABIERTA Q-01: ¿Cómo detectar engram con certeza? ¿Tiene un binario o comando
> propio? ¿O solo se detecta en la config de Claude Code? Ver sección 7.
> EN: OPEN QUESTION Q-01: How to reliably detect engram? Does it have its own binary/command?
> Or only detectable in Claude Code config? See section 7.

---

## 3. Variables de entorno requeridas

Extraídas de `docs/HARNESS.md` sección "MCP externos" y `rmv.config/rmv.models.yaml`:

| Variable | Obligatoria | Descripción | Usada por |
|----------|-------------|-------------|-----------|
| `ANTHROPIC_API_KEY` | Sí | API key de Anthropic (Claude) | rmv-orchestrator, todos los roles `provider: claude` |
| `DEEPSEEK_API_KEY` | No* | API key de DeepSeek | rmv-developer (si provider=deepseek) |
| `NOTION_TOKEN` | No | Token de integración Notion | rmv-backlog, rmv-documentation |
| `FIGMA_API_KEY` | No | API key de Figma | rmv-figma |
| `N8N_API_URL` | No | URL de instancia n8n | rmv-devops |
| `N8N_API_KEY` | No | API key de n8n | rmv-devops |
| `OPENAI_COMPAT_API_KEY` | No | API key genérica OpenAI-compatible | Proveedores futuros |
| `OPENAI_COMPAT_ENDPOINT` | No | Endpoint genérico OpenAI-compatible | Proveedores futuros |

*`DEEPSEEK_API_KEY` es opcional porque el role `rmv-developer` puede reasignarse a Ollama local (como ya está en `rmv.models.yaml` actual: `provider: ollama`).

**Resumen de lo mínimo para funcionar:**
- `ANTHROPIC_API_KEY` es la única variable estrictamente requerida para un harness funcional.
- Las demás activan capacidades opcionales (Notion mirror, Figma wireframes, n8n automations).

**El script debe:**
1. Copiar `.env.example` a `.env` si no existe.
2. Mostrar qué variables están pendientes de configurar (vacías o ausentes en `.env`).
3. NO solicitar ni leer los valores de las claves; dejar eso al usuario.

---

## 4. Flujo de descarga segura con `gh release`

### Pasos exactos (Unix/Bash):

```bash
# ES: Paso 1 — Descargar tarball + SHA256SUMS del último release
# EN: Step 1 — Download tarball + SHA256SUMS from the latest release
gh release download \
  --repo rolmymv/rmv-harness \
  --pattern "rmv-harness-*.tar.gz" \
  --pattern "SHA256SUMS" \
  --dir /tmp/rmv-install

# ES: Paso 2 — Verificar integridad (BLOQUEANTE: sin esto no se ejecuta nada)
# EN: Step 2 — Verify integrity (BLOCKING: nothing runs without this)
cd /tmp/rmv-install
sha256sum --check SHA256SUMS
# Si falla -> abort con mensaje de error claro

# ES: Paso 3 — Extraer tarball
# EN: Step 3 — Extract tarball
tar -xzf rmv-harness-*.tar.gz

# ES: Paso 4 — Ejecutar el script de instalación desde el directorio extraído
# EN: Step 4 — Run the install script from the extracted directory
bash rmv-harness-*/install.sh [--target <install_dir>]
```

### Pasos exactos (PowerShell):

```powershell
# ES: Paso 1 — Descargar tarball + SHA256SUMS
# EN: Step 1 — Download tarball + SHA256SUMS
$tmpDir = Join-Path $env:TEMP "rmv-install-$(Get-Random)"
New-Item -ItemType Directory -Path $tmpDir | Out-Null
gh release download `
  --repo rolmymv/rmv-harness `
  --pattern "rmv-harness-*.tar.gz" `
  --pattern "SHA256SUMS" `
  --dir $tmpDir

# ES: Paso 2 — Verificar integridad con Get-FileHash
# EN: Step 2 — Verify integrity with Get-FileHash
$tarball = Get-ChildItem "$tmpDir\rmv-harness-*.tar.gz" | Select-Object -First 1
$expectedHash = (Get-Content "$tmpDir\SHA256SUMS" | Where-Object { $_ -match $tarball.Name }) -split '\s+' | Select-Object -First 1
$actualHash = (Get-FileHash -Algorithm SHA256 $tarball.FullName).Hash.ToLower()
if ($expectedHash -ne $actualHash) {
  Write-Error "Verificación SHA256 fallida. Descarga corrupta o comprometida."; exit 1
}

# ES: Paso 3 — Extraer (requiere tar disponible en Windows 10+ o 7-Zip)
# EN: Step 3 — Extract (requires tar on Windows 10+ or 7-Zip)
tar -xzf $tarball.FullName -C $tmpDir

# ES: Paso 4 — Ejecutar script PowerShell de instalación
# EN: Step 4 — Run PowerShell install script
$installDir = Get-ChildItem $tmpDir -Directory | Where-Object { $_.Name -match 'rmv-harness' } | Select-Object -First 1
& "$($installDir.FullName)\install.ps1" -Target <install_dir>
```

> ES: El script `install.sh` / `install.ps1` es el que está contenido DENTRO del tarball.
> La invocación externa (`bash install.sh` antes del extract) del criterio de aceptación del
> backlog es una simplificación: en realidad el usuario primero descarga+verifica, luego
> extrae, luego ejecuta el script extraído.
> EN: The `install.sh` / `install.ps1` lives INSIDE the tarball. The one-liner in the
> backlog acceptance criteria is a simplification: the user downloads+verifies first, then
> extracts, then runs the extracted script.
>
> PREGUNTA ABIERTA Q-02: ¿Se distribuye `install.sh` fuera del tarball como archivo suelto
> en el release, o solo dentro del tarball? Ver sección 7.

---

## 5. Detección de versión instalada (idempotencia)

### Estrategia

El archivo `VERSION` en `<install_dir>/VERSION` contiene el SemVer instalado (ej. `0.3.0`).
El script compara la versión del release descargado contra la versión del archivo local.

**PowerShell:**
```powershell
$installedVersion = $null
$versionFile = Join-Path $installDir "VERSION"
if (Test-Path $versionFile) {
  $installedVersion = (Get-Content $versionFile -Raw).Trim()
}

if ($installedVersion -eq $releaseVersion) {
  Write-Host "Versión $installedVersion ya instalada. Nada que hacer." -ForegroundColor Green
  exit 0
} elseif ($installedVersion) {
  Write-Host "Actualizando $installedVersion -> $releaseVersion..." -ForegroundColor Yellow
  # Continúa instalación (modo update)
} else {
  Write-Host "Instalación nueva de rmv-harness $releaseVersion..." -ForegroundColor Cyan
  # Continúa instalación (modo fresh install)
}
```

**Bash:**
```bash
installed_version=""
if [ -f "$install_dir/VERSION" ]; then
  installed_version=$(cat "$install_dir/VERSION" | tr -d '[:space:]')
fi

if [ "$installed_version" = "$release_version" ]; then
  echo "Versión $installed_version ya instalada. Nada que hacer."
  exit 0
elif [ -n "$installed_version" ]; then
  echo "Actualizando $installed_version -> $release_version..."
else
  echo "Instalación nueva de rmv-harness $release_version..."
fi
```

### Detectar versión del release descargado

```bash
release_version=$(gh release view --repo rolmymv/rmv-harness --json tagName -q '.tagName' | tr -d 'v')
```

```powershell
$releaseVersion = (gh release view --repo rolmymv/rmv-harness --json tagName | ConvertFrom-Json).tagName.TrimStart('v')
```

### Skills globales en `~/.claude/skills/`

Para la capa global, detectar si ya existe un skill con la misma versión requiere un mecanismo adicional (por ejemplo, un archivo `~/.claude/skills/.rmv-version`):

```
~/.claude/skills/.rmv-version  →  contiene el SemVer de la última instalación de skills
```

---

## 6. Riesgos y casos borde

| ID | Riesgo | Impacto | Mitigación |
|----|--------|---------|------------|
| R-01 | **Paths con espacios en Windows** (ej. `OneDrive\Proyectos Personales`) | Alto | Todas las rutas deben ir entre comillas dobles. Usar `$PSScriptRoot` en PS en vez de paths relativos. |
| R-02 | **`tar` no disponible en Windows** (versiones < Win10 build 17063) | Medio | Detectar y abortar con instrucción clara. Alternativa: Expand-Archive con .zip. Añadir release .zip además del .tar.gz. |
| R-03 | **SHA256SUMS format mismatch en PowerShell** | Medio | El formato de `sha256sum` es `<hash>  <filename>`. PowerShell debe parsear correctamente; el nombre en SHA256SUMS debe coincidir exactamente con el nombre del archivo descargado. |
| R-04 | **`~/.claude/settings.json` con formato distinto** | Alto | El merge de settings debe ser conservador: leer JSON existente, agregar solo claves ausentes, NUNCA sobreescribir las existentes. Backupear antes. |
| R-05 | **Node.js en PATH pero versión < 22** | Medio | La verificación de versión (sección 2a) cubre esto explícitamente. |
| R-06 | **Ollama no disponible pero `provider: ollama` en roles** | Bajo | No es prerequisito del onboarding; el harness arranca sin Ollama. rmv-developer fallará al invocar pero eso se detecta en runtime. Mencionarlo en el resumen de configuración pendiente. |
| R-07 | **Permisos en `~/.claude/skills/`** | Medio | En macOS/Linux, el directorio puede necesitar `chmod`. En Windows, puede estar bajo perfil de usuario sin problemas. El script debe verificar permisos de escritura antes de copiar. |
| R-08 | **Re-ejecución en update: archivos locales modificados** | Alto | En modo update, el script NO debe sobreescribir `.env` ni `rmv.config/` sin confirmación del usuario. Mostrar diff o advertencia clara. |
| R-09 | **GitHub release privado — gh CLI sin scope `repo`** | Alto | `gh auth status` no verifica scopes. El script debe verificar explícitamente acceso al repo con `gh repo view`. |
| R-10 | **Ruta de instalación con caracteres no-ASCII** | Bajo | Poco probable en rutas de sistema, pero posible en nombres de usuario. Documentar como limitación conocida. |
| R-11 | **`npm install` falla por red corporativa/proxy** | Medio | Fuera del alcance del script de onboarding per se. Documentar en el resumen de configuración pendiente. |

---

## 7. Preguntas abiertas (requieren decisión antes de Spec)

| ID | Pregunta | Impacto en Spec |
|----|----------|-----------------|
| Q-01 | ¿Cómo detectar engram con certeza? ¿Tiene binario/comando propio (`engram` o `mcp-engram`) o solo se detecta en `~/.claude/settings.json`? | Define la lógica de validación de prerequisito |
| Q-02 | ¿`install.sh` / `install.ps1` viven solo DENTRO del tarball, o también como archivos sueltos en el release para descarga directa? | Define el flujo de descarga del usuario |
| Q-03 | ¿El directorio de instalación de la capa de proyecto es siempre el CWD del usuario, o el script debe preguntar / aceptar flag `--target`? | Define la UX y los flags del script |
| Q-04 | ¿Qué pasa con `~/.claude/CLAUDE.md` del usuario? El harness trae su propio `CLAUDE.md` de proyecto; ¿se modifica el global o solo el de proyecto? | Define el scope de la instalación global |
| Q-05 | En modo update, ¿el script hace backup de `rmv.config/` y `rmv.router/` antes de sobreescribir? ¿O asume que el usuario controla con git? | Define la estrategia de seguridad en actualización |
| Q-06 | ¿El release publica `.zip` además de `.tar.gz` para Windows (donde `tar` puede no estar)? | Define los assets del release |
| Q-07 | ¿El script verifica o instala Ollama? ¿O solo lo menciona como opcional en el resumen? | Define el alcance del script |
| Q-08 | ¿El `VERSION` en el tarball es el tag del release (ej. `0.3.0`) o incluye la `v` (ej. `v0.3.0`)? | Afecta la comparación de versiones |
| Q-09 | ¿El scope `~/.claude/settings.json` aplica a settings GLOBALES de Claude Code? ¿O el harness debe modificar el `.claude/settings.json` del proyecto de instalación? La diferencia es que las skills `rmv-*` se necesitan globalmente, no solo en un proyecto. | Define dónde se registra el MCP del router |

---

## Appendix A — Layout del tarball esperado

```
rmv-harness-0.3.0/
├── .claude/
│   └── skills/
│       ├── rmv-architect/SKILL.md
│       ├── rmv-backlog/SKILL.md
│       ├── rmv-cloud-architect/SKILL.md
│       ├── rmv-code-review/SKILL.md
│       ├── rmv-data/SKILL.md
│       ├── rmv-developer/SKILL.md
│       ├── rmv-devops/SKILL.md
│       ├── rmv-documentation/SKILL.md
│       ├── rmv-figma/SKILL.md
│       ├── rmv-orchestrator/SKILL.md
│       ├── rmv-qa/SKILL.md
│       ├── rmv-release/SKILL.md
│       ├── rmv-requirements/SKILL.md
│       ├── rmv-security/SKILL.md
│       ├── rmv-testing/SKILL.md
│       ├── rmv-uat/SKILL.md
│       ├── rmv-uxui/SKILL.md
│       └── rmv-vcs/SKILL.md
├── rmv.config/
│   ├── rmv.models.yaml
│   └── rmv.memory-map.yaml
├── rmv.router/
│   ├── config.mjs
│   ├── server.mjs
│   ├── package.json
│   └── adapters/
│       ├── index.mjs
│       ├── anthropic.mjs
│       ├── openai-compatible.mjs
│       └── ollama.mjs  ← (verificar si existe; no visto en exploración)
├── docs/
│   ├── HARNESS.md
│   └── RECREATE-HARNESS-PROMPT.md
├── .env.example
├── .mcp.json
├── CLAUDE.md
├── VERSION
├── CHANGELOG.md
├── install.sh          ← NUEVO — script Unix
└── install.ps1         ← NUEVO — script PowerShell
```

---

## Appendix B — Resumen de instalación esperado al terminar

```
=== RMV Harness v0.3.0 — Instalación completada ===

✓ Skills instaladas: 18 roles en ~/.claude/skills/rmv-*/
✓ Router MCP: <install_dir>/rmv.router/ (npm install completado)
✓ Config: <install_dir>/rmv.config/
✓ .env.example copiado a .env

Pendiente de configurar:
  → ANTHROPIC_API_KEY   (requerida — sin esta el harness no funciona)
  → NOTION_TOKEN        (opcional — activa el espejo Kanban)
  → FIGMA_API_KEY       (opcional — activa wireframes)
  → N8N_API_URL         (opcional — activa automatizaciones)
  → N8N_API_KEY         (opcional)

⚠ engram no detectado. La memoria persistente entre sesiones no estará disponible.

Próximos pasos:
  1. Editar <install_dir>/.env con tus API keys
  2. cd <install_dir>/rmv.router && node --test
  3. Abrir Claude Code en <install_dir> y verificar: rmv_health
```
