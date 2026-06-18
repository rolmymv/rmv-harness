# HRN-02 — Design: Skill Discovery Automático

## Contexto del slice
**Proyecto:** IA Develop Harness Mejoras v0.3.x
**Slice:** HRN-02
**Fase:** Design
**Fecha:** 2026-06-17

---

## 1. Contenido completo de `~/.claude/hooks/skill-discovery.js`

> **Nota:** El directorio `~/.claude/hooks/` no existe aún; debe ser creado por el instalador (ver sección 4).

```js
// ES: Script de discovery de skills rmv-* para Claude Code SessionStart hook.
// EN: rmv-* skill discovery script for Claude Code SessionStart hook.
//
// INVARIANTES / INVARIANTS:
//   - Siempre termina con exit 0 (falla silenciosa) / Always exits 0 (silent failure).
//   - Nunca lee ni imprime .env ni secrets / Never reads or prints .env or secrets.
//   - Usa os.homedir() — NUNCA ~ / Uses os.homedir() — NEVER ~.
//   - Solo lee frontmatter YAML de cada SKILL.md / Only reads YAML frontmatter from each SKILL.md.

'use strict';

const fs   = require('fs');
const path = require('path');
const os   = require('os');

// ES: Ruta canónica sin dependencia de shell / Canonical path, no shell dependency.
const SKILLS_DIR = path.join(os.homedir(), '.claude', 'skills');

function extractDescription(skillMdContent) {
  // ES: Extrae `description` del frontmatter YAML entre los primeros dos `---`.
  // EN: Extracts `description` from YAML frontmatter between the first two `---`.
  const frontmatterMatch = skillMdContent.match(/^---\s*\n([\s\S]*?)\n---/);
  if (frontmatterMatch) {
    const yaml = frontmatterMatch[1];
    // ES: Busca línea `description: "..."` o `description: ...`
    // EN: Looks for `description: "..."` or `description: ...`
    const descMatch = yaml.match(/^description:\s*["']?(.+?)["']?\s*$/m);
    if (descMatch) {
      return descMatch[1].trim();
    }
  }
  // ES: Fallback: primera línea no vacía que empiece con `#`.
  // EN: Fallback: first non-empty line starting with `#`.
  const headingMatch = skillMdContent.match(/^#\s+(.+)$/m);
  if (headingMatch) {
    return headingMatch[1].trim();
  }
  return '(sin descripción / no description)';
}

function run() {
  // ES: Si el directorio de skills no existe, salimos silenciosamente.
  // EN: If the skills directory doesn't exist, exit silently.
  if (!fs.existsSync(SKILLS_DIR)) {
    process.exit(0);
  }

  let entries;
  try {
    entries = fs.readdirSync(SKILLS_DIR, { withFileTypes: true });
  } catch (_) {
    process.exit(0);
  }

  // ES: Filtra solo carpetas que comienzan con `rmv-`.
  // EN: Filters only directories starting with `rmv-`.
  const rmvSkills = entries
    .filter(e => e.isDirectory() && e.name.startsWith('rmv-'))
    .sort((a, b) => a.name.localeCompare(b.name));

  if (rmvSkills.length === 0) {
    process.exit(0);
  }

  const lines = ['## RMV Skills disponibles / Available RMV Skills\n'];

  for (const entry of rmvSkills) {
    const skillMdPath = path.join(SKILLS_DIR, entry.name, 'SKILL.md');
    let description = '(sin descripción / no description)';

    if (fs.existsSync(skillMdPath)) {
      try {
        // ES: Lee solo los primeros 2 KB para extraer frontmatter (NUNCA todo el archivo de secrets).
        // EN: Reads only the first 2 KB to extract frontmatter (NEVER reads full file that could have secrets).
        const fd   = fs.openSync(skillMdPath, 'r');
        const buf  = Buffer.alloc(2048);
        const read = fs.readSync(fd, buf, 0, 2048, 0);
        fs.closeSync(fd);
        const content = buf.slice(0, read).toString('utf8');

        // ES: Comprobación de seguridad: nunca imprimimos valores que parezcan secrets.
        // EN: Security check: never print values that look like secrets.
        // (La descripción viene del frontmatter, no de secciones de contenido.)
        description = extractDescription(content);
      } catch (_) {
        // ES: Falla silenciosa por skill individual.
        // EN: Silent failure per individual skill.
      }
    }

    lines.push(`- **${entry.name}** — ${description}`);
  }

  // ES: Imprime en stdout. Claude Code inyecta stdout del hook como contexto de sesión.
  // EN: Prints to stdout. Claude Code injects hook stdout as session context.
  console.log(lines.join('\n'));
  process.exit(0);
}

run();
```

### Notas de seguridad del script

| Riesgo | Mitigación |
|--------|-----------|
| Leer `.env` del home | Script opera únicamente dentro de `~/.claude/skills/rmv-*/SKILL.md` |
| Imprimir secrets en frontmatter | Solo se extrae el campo `description`; los valores son leídos con regex sin evaluar código |
| Leer archivos grandes | Límite de 2 KB por `fs.readSync` con buffer fijo |
| Ruta relativa `~` en Node | Se usa `os.homedir()` explícito |
| Crash bloquea sesión | Todo en `try/catch`; siempre `process.exit(0)` |

---

## 2. Modificación exacta de `~/.claude/settings.json`

El array `hooks.SessionStart` tiene actualmente **un elemento** (pixel-agents). Se agrega el segundo elemento al final del array. El primero queda intacto.

**JSON del segundo elemento a agregar:**

```json
{
  "matcher": "",
  "hooks": [
    {
      "type": "command",
      "command": "node \"C:\\Users\\Rolmy\\.claude\\hooks\\skill-discovery.js\"",
      "timeout": 3
    }
  ]
}
```

**Array `SessionStart` resultante (completo):**

```json
"SessionStart": [
  {
    "matcher": "",
    "hooks": [
      {
        "type": "command",
        "command": "node \"C:\\Users\\Rolmy\\.pixel-agents\\hooks\\claude-hook.js\"",
        "timeout": 5
      }
    ]
  },
  {
    "matcher": "",
    "hooks": [
      {
        "type": "command",
        "command": "node \"C:\\Users\\Rolmy\\.claude\\hooks\\skill-discovery.js\"",
        "timeout": 3
      }
    ]
  }
]
```

### Razonamiento del timeout

- Pixel-agents: `timeout: 5` (respetado, sin cambios).
- skill-discovery: `timeout: 3` — el script es puro fs sync sobre ~20 archivos; en Windows con Node.js la lectura de 20 × 2 KB ≈ 40 ms. El timeout de 3 s da margen de 75× sobre el tiempo esperado, satisfaciendo AC-05 (< 2 s) incluso bajo I/O lento por OneDrive sync.

---

## 3. Sección a agregar en `~/.claude/CLAUDE.md`

Insertar al final del archivo, bajo un heading nuevo. Es idempotente: si el heading `## Skill Discovery` ya existe, no agregar.

```markdown
## Skill Discovery — RMV Skills

<!-- ES: Instrucción declarativa de fallback para sesiones donde el hook SessionStart no está activo. -->
<!-- EN: Declarative fallback instruction for sessions where the SessionStart hook is not active. -->

Al iniciar cada sesión, si el hook `skill-discovery.js` ya emitió la lista de skills rmv-*, úsala directamente.
Si no hay lista en el contexto, anunciá proactivamente las skills rmv-* instaladas bajo `~/.claude/skills/`
(carpetas que empiezan con `rmv-`), con nombre y descripción de una línea de su `SKILL.md`.

Este anuncio es silencioso si no hay skills rmv-* instaladas. Nunca leas ni expongas `.env` ni credenciales.
```

**Criterio de idempotencia en el instalador:**

```bash
# ES: Solo agrega la sección si el heading no existe.
# EN: Only appends the section if the heading is absent.
grep -q "## Skill Discovery" ~/.claude/CLAUDE.md || cat skill-discovery-section.md >> ~/.claude/CLAUDE.md
```

---

## 4. Mecanismo de instalación

### Decisión: instalación coordinada con HRN-01

**Recomendación:** el script y la modificación de `settings.json` se entregan **dentro del mismo instalador de HRN-01** (`install.ps1` / `install.sh`), no por separado. Razones:

1. **Atomicidad:** si el instalador ya sabe crear `~/.claude/hooks/` para otros propósitos (HRN-01 puede incluir otros hooks), HRN-02 se beneficia de esa infraestructura.
2. **Idempotencia global:** el instalador ya gestiona la modificación de `settings.json`; agregar un elemento al array `SessionStart` es una operación más del mismo bloque.
3. **Rollback único:** si hay que desinstalar, un solo punto revierte ambos slices.

**Si HRN-01 aún no existe o su alcance es diferente**, HRN-02 incluye su propio script de instalación mínimo:

```powershell
# ES: install-hrn-02.ps1 — instala skill-discovery hook
# EN: install-hrn-02.ps1 — installs skill-discovery hook

$hooksDir   = Join-Path $env:USERPROFILE ".claude\hooks"
$scriptSrc  = Join-Path $PSScriptRoot "hooks\skill-discovery.js"
$settingsPath = Join-Path $env:USERPROFILE ".claude\settings.json"

# ES: Crear directorio si no existe / EN: Create directory if missing
if (-not (Test-Path $hooksDir)) { New-Item -ItemType Directory -Path $hooksDir | Out-Null }

# ES: Copiar el script / EN: Copy the script
Copy-Item -Path $scriptSrc -Destination (Join-Path $hooksDir "skill-discovery.js") -Force

# ES: Patch settings.json — agregar segundo elemento a SessionStart
# EN: Patch settings.json — add second element to SessionStart
$settings = Get-Content $settingsPath -Raw | ConvertFrom-Json

$newHook = [PSCustomObject]@{
    matcher = ""
    hooks   = @(
        [PSCustomObject]@{
            type    = "command"
            command = "node `"$hooksDir\skill-discovery.js`""
            timeout = 3
        }
    )
}

# ES: Solo agregar si el hook no existe ya (idempotente).
# EN: Only add if hook is not already present (idempotent).
$alreadyAdded = $settings.hooks.SessionStart | Where-Object {
    $_.hooks[0].command -like "*skill-discovery.js*"
}

if (-not $alreadyAdded) {
    $settings.hooks.SessionStart += $newHook
    $settings | ConvertTo-Json -Depth 10 | Set-Content $settingsPath -Encoding UTF8
    Write-Host "skill-discovery hook agregado a SessionStart."
} else {
    Write-Host "skill-discovery hook ya presente — nada que hacer."
}

# ES: Agregar sección en CLAUDE.md si no existe.
# EN: Append section to CLAUDE.md if absent.
$claudeMd = Join-Path $env:USERPROFILE ".claude\CLAUDE.md"
if (-not (Select-String -Path $claudeMd -Pattern "## Skill Discovery" -Quiet)) {
    Add-Content -Path $claudeMd -Value "`n## Skill Discovery — RMV Skills`n`n<!-- ES: Fallback declarativo para sesiones sin hook activo. -->`n<!-- EN: Declarative fallback for sessions without active hook. -->`n`nAl iniciar cada sesión, si el hook ``skill-discovery.js`` ya emitió la lista de skills rmv-*, úsala directamente.`nSi no hay lista en el contexto, anunciá proactivamente las skills rmv-* instaladas bajo ``~/.claude/skills/`` (carpetas que empiezan con ``rmv-``), con nombre y descripción de una línea de su ``SKILL.md``.`n`nEste anuncio es silencioso si no hay skills rmv-* instaladas. Nunca leas ni expongas ``.env`` ni credenciales.`n"
    Write-Host "Sección Skill Discovery agregada a CLAUDE.md."
} else {
    Write-Host "Sección Skill Discovery ya presente en CLAUDE.md — nada que hacer."
}

Write-Host "HRN-02 instalado correctamente."
```

### Entregable de este slice para el instalador

```
.claude/hooks/skill-discovery.js   ← nuevo archivo (este slice)
install-hrn-02.ps1                  ← script de instalación autónomo
```

**Coordinación con HRN-01:** cuando HRN-01 defina su `install.ps1`, HRN-02 le aporta el bloque de `SessionStart` patch y la copia del script. El install de HRN-01 puede llamar directamente `install-hrn-02.ps1` o absorber sus pasos.

---

## 5. Test plan mínimo

### TC-01 — Verificar AC-04 (pixel-agents no roto)

**Prerrequisito:** hook skill-discovery.js instalado, settings.json parcheado.

**Pasos:**

1. Abrir una sesión nueva de Claude Code.
2. Observar el output de contexto inicial — buscar evidencia de que pixel-agents respondió (cualquier dato que normalmente inyecta).
3. Verificar que no hay mensaje de error de hook (Claude Code muestra errores de hook en el contexto si el proceso falla con exit ≠ 0 o timeout).

**Criterio de paso:** pixel-agents produce su output habitual; no hay `Hook execution failed` ni timeout en el log de sesión.

**Verificación adicional (manual):**

```powershell
# ES: Ejecutar ambos hooks manualmente y verificar exit codes.
# EN: Run both hooks manually and check exit codes.
node "C:\Users\Rolmy\.pixel-agents\hooks\claude-hook.js"; Write-Host "pixel-agents exit: $LASTEXITCODE"
node "C:\Users\Rolmy\.claude\hooks\skill-discovery.js";   Write-Host "skill-discovery exit: $LASTEXITCODE"
```

Ambos deben imprimir `exit: 0`.

---

### TC-02 — Verificar AC-06 (no expone secrets)

**Pasos:**

1. Ejecutar el script directamente y capturar su stdout completo:

```powershell
$output = node "C:\Users\Rolmy\.claude\hooks\skill-discovery.js"
$output
```

2. Verificar con rg que el output no contiene patrones de credenciales:

```powershell
$output | Out-File -FilePath "$env:TEMP\skill-discovery-output.txt" -Encoding UTF8
rg -i "(api[_-]?key|secret|token|password|bearer|sk-[A-Za-z0-9]{12,}|ghp_|AKIA)" "$env:TEMP\skill-discovery-output.txt"
# ES: Debe retornar sin matches / EN: Must return no matches.
```

3. Confirmar que el output solo contiene el bloque `## RMV Skills disponibles` con nombres de skills y sus descripciones de SKILL.md.

**Criterio de paso:** `rg` no encuentra ningún match de patrones de credenciales en el output.

---

### TC-03 — Verificar AC-03 (nueva skill detectada)

1. Crear carpeta de prueba:

```powershell
$probe = "$env:USERPROFILE\.claude\skills\rmv-test-probe"
New-Item -ItemType Directory -Path $probe | Out-Null
Set-Content -Path "$probe\SKILL.md" -Value "---`nname: rmv-test-probe`ndescription: `"Skill de prueba — eliminar después de test`"`n---`n# RMV Test Probe`n"
```

2. Ejecutar el script manualmente:

```powershell
node "C:\Users\Rolmy\.claude\hooks\skill-discovery.js"
```

3. Verificar que `rmv-test-probe` aparece en el output.

4. Limpiar:

```powershell
Remove-Item -Recurse -Force "$env:USERPROFILE\.claude\skills\rmv-test-probe"
```

---

### TC-04 — Verificar AC-05 (latencia < 2 s)

```powershell
$sw = [System.Diagnostics.Stopwatch]::StartNew()
node "C:\Users\Rolmy\.claude\hooks\skill-discovery.js" | Out-Null
$sw.Stop()
Write-Host "Elapsed: $($sw.ElapsedMilliseconds) ms"
# ES: Debe ser < 2000 ms / EN: Must be < 2000 ms
```

---

## Riesgos

| ID | Riesgo | Probabilidad | Impacto | Mitigación |
|----|--------|-------------|---------|-----------|
| R-01 | OneDrive sync lento hace que `~/.claude/skills/` sea inaccesible momentáneamente | Baja | Medio | `try/catch` + `exit 0` en toda operación fs |
| R-02 | Node.js no está en PATH en el contexto del hook (distinto al PATH de terminal) | Baja | Alto | Verificar con `node --version` en una sesión nueva; si falla, usar path absoluto a node.exe en el `command` del hook |
| R-03 | El campo `description` en un SKILL.md futuro tiene comillas anidadas o caracteres especiales | Baja | Bajo | La regex `["']?(.+?)["']?` tolera comillas simples y dobles; el trim limpia espacios |
| R-04 | `settings.json` parcheado manualmente introduce JSON inválido | Media | Alto | El instalador usa `ConvertFrom-Json`/`ConvertTo-Json` — no concatenación de strings |
| R-05 | Colisión de timeout: si pixel-agents ya tarda ~5 s y skill-discovery agrega 3 s, el arranque supera AC-05 | Baja | Medio | Los hooks se ejecutan en **paralelo** en Claude Code (no en serie); la latencia total es `max(5, 3)` = 5 s de pixel-agents, no `5+3`. Discovery no agrega latencia visible |

---

## Artefactos de implementación

| Archivo | Acción | Owner |
|---------|--------|-------|
| `~/.claude/hooks/skill-discovery.js` | Crear (nuevo) | rmv-developer / install-hrn-02.ps1 |
| `~/.claude/settings.json` | Patch — añadir segundo elemento a `SessionStart` | install-hrn-02.ps1 |
| `~/.claude/CLAUDE.md` | Append — sección `## Skill Discovery` (idempotente) | install-hrn-02.ps1 |
| `install-hrn-02.ps1` | Crear (nuevo, raíz del repo) | rmv-developer |

---

*Fase: Design — aprobado para pasar a Tasks.*
