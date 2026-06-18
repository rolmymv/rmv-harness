# HRN-01 — Spec: Script de Onboarding

**Slice:** HRN-01
**Fase:** Spec
**Fecha:** 2026-06-17
**Versión harness:** 0.3.0

---

## Contexto

El harness RMV carece de un mecanismo de instalación automatizado. Los usuarios deben copiar archivos manualmente, lo que genera errores de configuración y frena la adopción. Este slice entrega `install.sh` (Linux/Mac) e `install.ps1` (Windows/PS7+) que automatizan la instalación completa desde un GitHub Release.

---

## Requisitos funcionales

| ID | Requisito |
|----|----------|
| RF-01 | El script copia `.claude/skills/rmv-*/` → `~/.claude/skills/rmv-*/` |
| RF-02 | El script copia `rmv.config/` → `~/.claude/rmv/rmv.config/` |
| RF-03 | El script copia `rmv.router/` → `~/.claude/rmv/rmv.router/` |
| RF-04 | El script copia `docs/HARNESS.md` → `~/.claude/rmv/HARNESS.md` |
| RF-05 | El script copia `.env.example` → `.env` SOLO si `.env` no existe (R-08) |
| RF-06 | El script agrega la entrada `rmv-model-router` en `~/.claude/settings.json` mediante merge (no reemplazo) |
| RF-07 | El script agrega una línea de referencia al harness en `~/.claude/CLAUDE.md` mediante append (no reemplazo), solo si la línea no existe ya |
| RF-08 | El script verifica prerequisitos antes de ejecutar cualquier copia: Node >= 22, gh CLI autenticado y con acceso al repo |
| RF-09 | En modo update, el script NO sobreescribe `.env` ni `rmv.config/` sin confirmación explícita del usuario (R-08) |
| RF-10 | El script verifica el hash SHA256 del tarball/zip antes de extraer (R-03) |
| RF-11 | Todas las rutas en los scripts usan comillas dobles para soportar espacios (R-01) |
| RF-12 | El script emite un resumen al final: qué se copió, qué se saltó, qué falló |

---

## Requisitos de seguridad (shift-left)

| ID | Requisito |
|----|----------|
| RS-01 | El script verifica SHA256 del archivo descargado ANTES de extraer; aborta si no coincide |
| RS-02 | El script NO ejecuta código descargado desde internet sin verificación de hash previa |
| RS-03 | El merge de `settings.json` no puede truncar ni eliminar entradas existentes |
| RS-04 | `.env` nunca se sobreescribe en instalación limpia ni en update sin confirmación |
| RS-05 | La verificación de `gh` usa `gh repo view <repo>` (no solo `gh auth status`) para confirmar acceso real |

---

## Criterios de aceptación

### AC-01 — Instalación limpia (primer install)

```
Given: sistema sin ~/.claude/skills/rmv-*, sin ~/.claude/rmv/, sin entrada rmv-model-router en settings.json
When: el usuario ejecuta install.sh (o install.ps1) con hash SHA256 válido
Then:
  - Todos los archivos de RF-01 a RF-07 están en sus destinos
  - ~/.claude/settings.json contiene la entrada rmv-model-router Y preserva todas las entradas previas
  - ~/.claude/CLAUDE.md contiene exactamente una línea de referencia al harness
  - .env existe en el directorio de trabajo (copiado de .env.example)
  - El script termina con código de salida 0 y emite un resumen de éxito
```

### AC-02 — Instalación idempotente (re-ejecutar sin cambios)

```
Given: harness ya instalado en la versión actual
When: el usuario ejecuta install.sh / install.ps1 de nuevo SIN flag --update
Then:
  - No se sobreescriben archivos ya existentes
  - ~/.claude/CLAUDE.md NO adquiere una segunda línea de referencia al harness
  - ~/.claude/settings.json NO adquiere una segunda entrada rmv-model-router
  - .env NO se sobreescribe
  - El script termina con código de salida 0
```

### AC-03 — Update de versión anterior

```
Given: harness instalado en versión N, nuevo release disponible N+1
  AND: el usuario tiene un .env personalizado y rmv.config/ modificado
When: el usuario ejecuta install.sh --update (o install.ps1 -Update)
Then:
  - skills, rmv.router, HARNESS.md se actualizan a N+1
  - El script detecta que .env y rmv.config/ existen y pregunta confirmación antes de sobreescribir
  - Si el usuario responde 'n' / 'no', esos archivos NO se sobreescriben y el script continúa
  - Si el usuario responde 'y' / 'yes', esos archivos se sobreescriben
  - El script termina con código de salida 0 en ambas respuestas
```

### AC-04 — Prerequisito faltante: Node < 22

```
Given: Node.js versión < 22 instalado (o no instalado)
When: el usuario ejecuta install.sh / install.ps1
Then:
  - El script emite un mensaje de error claro indicando versión requerida (>= 22) y versión encontrada
  - El script termina con código de salida != 0 SIN modificar ningún archivo de destino
```

### AC-05 — Prerequisito faltante: gh no autenticado o sin acceso al repo

```
Given: gh CLI no instalado, O autenticado pero sin acceso al repo del harness
When: el usuario ejecuta install.sh / install.ps1
Then:
  - El script ejecuta `gh repo view <repo>` y detecta el fallo
  - El script emite mensaje de error descriptivo con instrucciones de autenticación
  - El script termina con código de salida != 0 SIN modificar ningún archivo de destino
```

### AC-06 — Path con espacios en Windows (R-01)

```
Given: el perfil del usuario en Windows tiene espacios en el path
When: el usuario ejecuta install.ps1
Then:
  - Todas las operaciones de copia, lectura y escritura completan sin error de path
  - El script termina con código de salida 0
```

### AC-07 — SHA256 inválido

```
Given: el archivo descargado tiene un hash SHA256 que NO coincide con SHA256SUMS
When: el script ejecuta la verificación de integridad
Then:
  - El script emite un error indicando el hash esperado vs el calculado
  - El script termina con código de salida != 0 SIN extraer ni copiar ningún archivo
```

### AC-08 — `~/.claude/settings.json` preexistente con otras entradas (merge seguro)

```
Given: ~/.claude/settings.json existe con entradas preexistentes (otro MCP server, permisos custom)
When: el script agrega la entrada rmv-model-router
Then:
  - El JSON resultante es válido (parseable)
  - Todas las entradas preexistentes están intactas
  - La entrada rmv-model-router está presente con la configuración correcta
  - El script termina con código de salida 0
```

---

## Dependencias y prerequisitos verificables

| Prerequisito | Versión mínima | Verificación |
|--------------|---------------|-------------|
| Node.js | >= 22 | `node --version` → comparar semver |
| gh CLI | cualquiera con auth | `gh repo view <org>/<repo>` exitoso |
| jq (solo bash) | >= 1.6 | `jq --version` |
| PowerShell (solo ps1) | >= 7.0 | `$PSVersionTable.PSVersion.Major` |
| bash (solo sh) | >= 4.0 | `bash --version` |

---

## Gap identificado

- Falta AC para `settings.json` malformado (JSON inválido preexistente) — recomendado como edge case en el test plan, no bloquea el avance.
- Flag `--yes` / `--no-interactive` recomendado para modo CI en update flow (futura iteración).
