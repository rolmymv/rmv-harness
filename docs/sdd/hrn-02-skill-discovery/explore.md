# HRN-02 — Skill Discovery Automático: Explore

> Fase: Explore
> Slice: HRN-02 — Skill discovery automático
> Fecha: 2026-06-17
> Responsable: rmv-requirements

---

## 1. ¿Cómo funciona realmente el discovery de skills en Claude Code?

### Mecanismo nativo (comportamiento real verificado)

Claude Code descubre las skills de forma **completamente automática** al inicio de cada sesión:

1. **Escaneo por convención de directorio**: Claude Code lee todos los archivos `SKILL.md` bajo `~/.claude/skills/*/SKILL.md` al arrancar.
2. **Inyección en system-reminder**: el runtime inyecta los nombres de las skills descubiertas en el bloque `<available_skills>` del `system-prompt`, que aparece como `<system-reminder>` en cada turno.
3. **Sin registro manual**: no existe un comando de "registro" nativo — el runtime hace el escaneo por sí solo en cada sesión.

**Evidencia directa**: el `system-reminder` activo en esta sesión lista 39 skills, incluyendo todas las `rmv-*`, sin que el usuario haya ejecutado ningún comando. Esto confirma que el discovery nativo YA FUNCIONA.

### ¿Qué detecta y qué no detecta?

| Elemento | ¿Lo detecta automáticamente? |
|----------|------------------------------|
| Skills en `~/.claude/skills/*/SKILL.md` | Sí — en cada nueva sesión |
| Skills nuevas añadidas al directorio | Sí — en la próxima sesión (no en la sesión actual) |
| Skills en subdirectorios (plugins) | Sí — plugins como `superpowers`, `engram`, etc. también aparecen |
| Skills a nivel de proyecto (`.claude/skills/`) | Sí — también se escanean |
| Compact rules / contenido de SKILL.md | No — solo el nombre y descripción del frontmatter |

### Conclusión

> **El "problema de discovery" no es técnico — es de visibilidad.**
>
> Las skills están disponibles. El usuario no sabe cuáles tiene ni cuándo usarlas porque la lista en `system-reminder` es larga y no se presenta de forma proactiva en el UX conversacional.

---

## 2. ¿Qué hace `skill-registry refresh` y por qué el usuario lo necesitaba?

### Qué hace `skill-registry`

La skill `skill-registry` (de `gentleman-programming`) realiza un proceso **build-time costoso** que el runtime nativo no hace:

1. Lee el contenido completo de cada `SKILL.md` (no solo el frontmatter).
2. Genera **compact rules** (5-15 líneas por skill) — resúmenes accionables pre-digeridos.
3. Escribe `.atl/skill-registry.md` como artefacto versionable.
4. Guarda en engram con `topic_key: "skill-registry"` para persistencia cross-session.

### Por qué el usuario lo ejecutaba

Dos razones distintas, que el contexto del charter mezclaba como si fueran una sola:

| Razón | Descripción |
|-------|-------------|
| **A — Descubrimiento de nombres** | No saber qué skills tenía disponibles → solución: `skill-registry refresh` para ver la lista |
| **B — Compact rules para delegación** | El orquestador necesita inyectar reglas condensadas en subagentes → el registry genera ese artefacto |

La razón A está **ya resuelta por el runtime nativo** (el `system-reminder` lista todas las skills). La razón B es legítima pero es un problema diferente (optimización de delegación, no discovery).

### El problema real de HRN-02

El criterio de aceptación "Al iniciar Claude Code, las skills rmv-* están disponibles sin comando manual" ya se cumple hoy. El problema real es:

> **El usuario no recibe una notificación clara al inicio de sesión de qué skills tiene disponibles y cuáles son sus triggers.**

---

## 3. Opciones para hacer el discovery "verdaderamente automático sin fricción"

### Opción A — SessionStart hook que lista skills disponibles en contexto

**Descripción**: Un script Node.js en el hook `SessionStart` que escanea `~/.claude/skills/*/SKILL.md`, extrae nombre + trigger del frontmatter YAML, y emite un bloque de texto al stdout que Claude Code inyecta como contexto de sesión.

**Mecanismo técnico**:
- Hook `SessionStart` en `~/.claude/settings.json` — se ejecuta al inicio de cada sesión
- El hook lee stdin con el evento JSON de Claude Code
- El stdout del hook es capturado por Claude Code e inyectado como contexto (comportamiento verificado en Claude Code hooks)
- Script liviano: solo lectura de frontmatter YAML, sin dependencias pesadas

**Pros**:
- Completamente automático — cero fricción para el usuario
- Se actualiza en cada sesión sin intervención manual
- Puede formatear la lista de forma legible (tabla trigger → skill)
- El CLAUDE.md ya tiene la instrucción de invocar skills por trigger, lo que potencia este contexto

**Contras**:
- Añade un proceso Node.js al arranque (riesgo de latencia — ver §4)
- Agrega complejidad al `settings.json` que ya tiene muchos hooks
- Si el hook falla, Claude Code arranca igual (silent failure) — no bloquea pero tampoco informa
- Hay que coexistir con el hook de Pixel (ver §5)

**Variante A1 — Hook mínimo (solo nombres y triggers)**:
Script que solo lee frontmatter YAML de cada SKILL.md y emite una tabla compacta.
Tiempo estimado: < 50ms para 40 skills (lectura de frontmatter, sin contenido).

**Variante A2 — Hook completo (incluye compact rules)**:
Equivalente a `skill-registry` pero en tiempo de sesión. Tiempo estimado: 200-500ms.
DESCARTADA por criterio de latencia.

### Opción B — Modificar CLAUDE.md para referenciar el directorio

**Descripción**: Añadir al `~/.claude/CLAUDE.md` (global) una instrucción explícita que le diga a Claude que, al inicio de cada sesión, liste las skills disponibles desde el `system-reminder` activo y confirme al usuario cuáles están cargadas.

**Mecanismo técnico**:
- Solo un cambio de texto en `CLAUDE.md`
- Claude lee el `system-reminder` que ya contiene `<available_skills>` y actúa sobre él
- Sin código adicional, sin procesos externos, sin riesgo de latencia

**Pros**:
- Latencia cero — no ejecuta ningún proceso
- Sin riesgo de romper el hook de Pixel
- Completamente declarativo, fácil de mantener
- Las skills nuevas se detectan automáticamente porque el runtime ya las inyecta

**Contras**:
- Depende del comportamiento de Claude — puede ser inconsistente si el prompt es largo
- No produce un artefacto versionable como `.atl/skill-registry.md`
- La lista puede ser verbosa si hay muchas skills (el sistema-reminder ya tiene 39+)

### Opción C — Instrucción en CLAUDE.md + SessionStart hook mínimo (híbrido)

**Descripción**: Combinar B (declarativo, cero latencia) para la visibilidad inmediata, con A1 (hook mínimo) para producir un artefacto legible que se persiste y el orquestador puede usar.

La instrucción en CLAUDE.md hace el discovery visible sin latencia. El hook de SessionStart (solo si está disponible el runtime) genera `.atl/skill-summary.md` como side-effect, útil para el orquestador pero no bloqueante.

**Pros**:
- Cubre todos los criterios de aceptación
- La instrucción CLAUDE.md es el camino primario (sin riesgo)
- El hook es opcional / degradable

**Contras**:
- Dos piezas que mantener
- El hook puede quedar desincronizado si se instala después

---

## 4. ¿Cuál opción cumple "no añade latencia perceptible"?

### Análisis de latencia

| Opción | Latencia estimada | Veredicto |
|--------|------------------|-----------|
| A2 (hook completo con compact rules) | 200-500ms | RECHAZADA — perceptible |
| A1 (hook solo frontmatter) | 20-80ms | Aceptable si el hook es síncrono |
| B (CLAUDE.md declarativo) | 0ms extra | CUMPLE sin reservas |
| C (B + A1) | 20-80ms del hook | Aceptable |

### Importante: comportamiento del hook SessionStart

El hook `SessionStart` en Claude Code tiene `timeout: 5` segundos (igual que el hook de Pixel). Claude Code espera la respuesta del hook antes de mostrar el prompt al usuario. Si el hook tarda, el arranque se siente lento. Para 40 skills con solo lectura de frontmatter, el riesgo es bajo pero real en sistemas lentos o con OneDrive (Windows — el path `~/.claude/skills/` está bajo un perfil local, NO bajo OneDrive, por lo que latencia de red no aplica).

**Recomendación**: Opción B como solución primaria. Opción A1 como mejora posterior si se necesita el artefacto `.atl/skill-summary.md`.

---

## 5. Impacto en `settings.json` — no romper el hook de Pixel

### Estado actual del hook de Pixel

El hook `claude-hook.js` de Pixel IA Office está registrado en **TODOS** los eventos del ciclo de vida de Claude Code:
- `SessionStart`, `SessionEnd`, `Stop`, `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `SubagentStart`, `SubagentStop`, `UserPromptSubmit`, `Notification`, `PermissionRequest`

El hook es un **fire-and-forget tolerante a fallos**: si el servidor Pixel no está corriendo, el hook lee `~/.pixel-agents/server.json`, falla al conectar, y hace `resolve()` silenciosamente. El timeout es 2 segundos (interno) + 5 segundos (Claude Code). No bloquea el arranque.

### Si se añade un hook de discovery en SessionStart

```json
"SessionStart": [
  {
    "matcher": "",
    "hooks": [
      {
        "type": "command",
        "command": "node \"C:\\Users\\Rolmy\\.pixel-agents\\hooks\\claude-hook.js\"",
        "timeout": 5
      },
      {
        "type": "command",
        "command": "node \"C:\\Users\\Rolmy\\.claude\\hooks\\skill-discovery.js\"",
        "timeout": 5
      }
    ]
  }
]
```

**¿Se ejecutan en paralelo o en serie?** Según la documentación de Claude Code hooks, múltiples hooks en el mismo evento se ejecutan **en serie**, no en paralelo. Esto significa que el arranque espera: hook Pixel (hasta 5s) + hook discovery (hasta 5s) = hasta 10s teórico en el peor caso.

**Mitigación**: El hook de Pixel falla en < 100ms si el servidor no está activo. En práctica la latencia adicional del hook A1 sería < 100ms total.

**Opción B no toca `settings.json` en absoluto** — cero riesgo de romper el hook de Pixel.

---

## 6. Riesgos y casos borde

| ID | Riesgo | Probabilidad | Impacto | Mitigación |
|----|--------|-------------|---------|------------|
| R1 | Hook de discovery lento en arranque frío (Windows + OneDrive) | Media | Medio | Usar Opción B primero; hook solo si se mide latencia real |
| R2 | Hook falla silenciosamente (Node.js no encontrado, permisos) | Baja | Bajo | Hook debe hacer `process.exit(0)` en cualquier error como claude-hook.js |
| R3 | Instrucción CLAUDE.md ignorada cuando el system-prompt es muy largo | Media | Bajo | Colocar la instrucción en sección prominente con etiqueta clara |
| R4 | Skills del plugin (superpowers, engram, etc.) generan ruido en la lista | Alta | Bajo | Filtrar en hook por prefijo `rmv-*` o por ruta `~/.claude/skills/rmv-*` |
| R5 | Hook de Pixel registrado en SessionStart consume timeout antes del discovery | Baja | Medio | El hook de Pixel falla rápido si el servidor Pixel no está activo |
| R6 | Sessions ya iniciadas no se actualizan al agregar skills nuevas | Siempre | Bajo | Es comportamiento esperado — "próxima sesión" es el criterio de aceptación |
| R7 | La instrucción CLAUDE.md produce una lista verbosa al inicio de sesión (ruido) | Alta | Bajo | Limitar a un saludo compacto: "X skills rmv-* disponibles. Ver triggers en system-reminder." |

---

## 7. Preguntas abiertas

1. **¿El criterio de aceptación real es "disponibles" o "visibles"?**
   Hoy las skills YA están disponibles. Si el criterio es solo disponibilidad, HRN-02 ya está resuelto por el runtime nativo y el slice debe replantearse. Si el criterio es visibilidad proactiva al usuario, entonces la solución es diferente (CLAUDE.md o hook de notificación).

2. **¿Se quiere un artefacto persistente (`.atl/skill-summary.md`) o solo contexto en sesión?**
   Esto determina si se necesita el hook A1 o si alcanza la opción B.

3. **¿El hook de discovery debe correr en TODOS los proyectos o solo en proyectos RMV?**
   Está en `~/.claude/settings.json` (global) → correría en todos. ¿Es deseable que en un proyecto de cliente también liste las skills rmv-*?

4. **¿Se quiere mostrar las skills al usuario explícitamente en el primer turno, o solo tenerlas disponibles?**
   Si es lo primero, la instrucción en CLAUDE.md es suficiente. Si se quiere un mensaje estructurado, el hook puede emitirlo como "contexto" al sistema.

5. **¿El timeout del hook de Pixel en SessionStart ya tiene mediciones reales?**
   Si el servidor Pixel no está activo la mayor parte del tiempo, el overhead real del hook es < 100ms. Si está activo frecuentemente, la suma de dos hooks puede ser perceptible.

---

## Resumen ejecutivo

El discovery nativo de skills en Claude Code ya es automático — el runtime escanea `~/.claude/skills/*/SKILL.md` al inicio de cada sesión y los inyecta en `<available_skills>`. El "problema" de HRN-02 es de **visibilidad y UX**, no de disponibilidad técnica.

La solución de menor riesgo y cero latencia es una instrucción declarativa en `~/.claude/CLAUDE.md` (Opción B) que indique a Claude presentar un resumen compacto de skills disponibles al iniciar. Esta opción no toca `settings.json`, no introduce procesos externos, y coexiste sin fricción con el hook de Pixel.

Si se requiere un artefacto persistente para el orquestador, se puede complementar con un hook Node.js mínimo (Opción A1) que solo lea frontmatter y escriba `.atl/skill-summary.md`, con timeout agresivo (< 3s) y `process.exit(0)` en cualquier error.

**Recomendación para Propose**: Opción B como solución primaria + Opción A1 como mejora opcional diferida.
