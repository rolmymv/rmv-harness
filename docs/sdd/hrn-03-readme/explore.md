# HRN-03 — README público estructurado
## Fase: Explore
> Fecha: 2026-06-17
> Autor: rmv-requirements

---

## 1. Secciones para comunicar valor diferencial en < 2 pantallas

La restricción de "< 2 pantallas" (~80 líneas visibles) obliga a priorizar escaneabilidad sobre exhaustividad. La guía completa vive en `docs/HARNESS.md`; el README es la puerta de entrada.

### Orden de secciones propuesto

```
# RMV Harness                     ← 1-2 líneas: qué es y por qué importa
## ¿Por qué RMV?                  ← diferenciadores clave vs. setups típicos
## Arquitectura                   ← diagrama ASCII (ver sección 2)
## 18 roles en 8 fases            ← tabla compacta + ciclo SDD
## Routing multi-proveedor        ← tabla de proveedores (ver sección 3)
## Arrancar en 5 minutos          ← prerequisitos + un comando (HRN-01)
## Estructura del repositorio     ← árbol de directorios con anotaciones
## Links                          ← HARNESS.md completo, Notion, Figma
```

**Decisión de diseño**: las secciones "¿Por qué?" y "Arquitectura" son las que convierten a un visitante en usuario. Deben aparecer en la primera pantalla, antes de cualquier instrucción.

**Valor diferencial a destacar explícitamente**:
- Routing multi-proveedor configurable (Anthropic + Ollama + cualquier OpenAI-compatible) sin cambiar código
- Ciclo SDD con gates DevSecOps integrados (ningún gate salteable)
- Memoria persistente cross-session vía Engram
- Roles especializados (18) vs. un agente genérico

---

## 2. Diagrama ASCII de arquitectura

### Draft propuesto

```
┌─────────────────────────────────────────────────────────────────┐
│                        CLAUDE CODE (runtime)                    │
│                                                                 │
│   ┌─────────────────┐        ┌──────────────────────────────┐  │
│   │  rmv-orchestrator│──────▶│  Ciclo SDD                   │  │
│   │  (Claude Opus)   │       │  Explore→Propose→Spec→Design  │  │
│   └────────┬─────────┘       │  Tasks→Apply→Verify→Release  │  │
│            │ coordina        └──────────────────────────────┘  │
│            ▼                                                     │
│   ┌─────────────────────────────────────────────────────────┐   │
│   │                   18 roles especializados               │   │
│   │                                                         │   │
│   │  ┌────────────┐  ┌──────────────┐  ┌────────────────┐  │   │
│   │  │  Análisis  │  │   Ejecución  │  │    Calidad     │  │   │
│   │  │ backlog    │  │  architect   │  │  testing  qa   │  │   │
│   │  │ requiremt  │  │  developer   │  │  security vcs  │  │   │
│   │  │ uxui data  │  │  devops figma│  │  code-review   │  │   │
│   │  └────────────┘  └──────────────┘  └────────────────┘  │   │
│   └──────────────────────────┬──────────────────────────────┘   │
│                              │                                   │
└──────────────────────────────┼───────────────────────────────────┘
                               │ rmv_invoke / Agent tool
        ┌──────────────────────┼──────────────────────────┐
        │                      │                           │
        ▼                      ▼                           ▼
  ┌───────────┐        ┌──────────────┐          ┌──────────────┐
  │ Anthropic │        │    Ollama    │          │  DeepSeek /  │
  │   API     │        │   (local)   │          │  OpenAI-compat│
  │Opus/Sonnet│        │gemma4 qwen  │          │  (custom)    │
  │  Haiku    │        │             │          │              │
  └───────────┘        └──────────────┘          └──────────────┘
```

**Justificación**: el diagrama muestra las 3 capas clave — runtime, roles y proveedores — sin entrar en detalle de cada rol. La tabla de roles va en texto plano debajo.

**Alternativa más compacta** si 2 pantallas son insuficientes:

```
Claude Code
  └── rmv-orchestrator (Opus)
        ├── [análisis] backlog · requirements · uxui · data
        ├── [ejecución] architect · developer · devops · figma
        └── [calidad]  testing · qa · security · vcs · code-review
              │
              ├── Anthropic API  (Opus / Sonnet / Haiku)
              ├── Ollama local   (gemma4 · qwen2.5)
              └── OpenAI-compat  (DeepSeek · custom)
```

**Recomendación**: usar el diagrama de cajas completo — es más escaneable para alguien que llega al README por primera vez. El compacto queda como fallback si el diseño visual lo requiere.

---

## 3. Tabla de proveedores más clara

### Propuesta

| Proveedor         | Roles asignados (default)                   | Variable de entorno     | Costo       |
|-------------------|---------------------------------------------|-------------------------|-------------|
| Anthropic (Claude)| orchestrator, architect, security, release…  | `ANTHROPIC_API_KEY`     | Pay-per-use |
| Ollama (local)    | developer (gemma4:26b), qa, documentation   | _(ninguna)_             | Gratis      |
| DeepSeek          | disponible, no asignado por defecto          | `DEEPSEEK_API_KEY`      | Pay-per-use |
| OpenAI-compatible | cualquier endpoint compatible                | `OPENAI_COMPAT_API_KEY` + `OPENAI_COMPAT_ENDPOINT` | Variable |

**Nota debajo de la tabla** (obligatoria en el README):
> Los bindings son totalmente reconfigurables en `rmv.config/rmv.models.yaml`. Cambiar un rol de proveedor no requiere tocar código.

**Decisión de diseño**: incluir columna "Costo" — es un diferenciador real (Ollama = $0) y responde la pregunta que cualquier evaluador hace primero.

---

## 4. Cómo referenciar HRN-01 antes de que exista el script

### Análisis de opciones

| Opción | Pros | Contras |
|--------|------|---------|
| **A — Placeholder comentado** (`<!-- TODO HRN-01 -->`) | Rastreable en git, no engaña | El README queda incompleto visualmente |
| **B — Referencia futura explícita** ("Script de instalación disponible próximamente — ver HRN-01") | Honesto, no oculta la deuda | Puede parecer amateur en un README público |
| **C — Instrucciones manuales ahora + nota de migración** | README funcional desde el día 1 | Más contenido; duplica cuando llegue el script |
| **D — Omitir la sección hasta HRN-01** | README limpio | Bloquea el merge de HRN-03 sobre HRN-01 |

**Recomendación: opción C**. El README debe ser funcional como documento público desde el momento en que existe. Incluir los pasos manuales de bootstrap (`cp .env.example .env`, `cd rmv.router && npm install`, validar con `rmv_health`) y agregar una nota:

```markdown
> **Próximamente**: script de instalación en un comando (HRN-01).
> Por ahora, sigue los pasos manuales de la sección de arranque.
```

Cuando HRN-01 aterrice, el PR de ese slice actualiza esta sección y elimina los pasos manuales.

---

## 5. Ubicación del README: raíz vs. `docs/`

**Decisión: raíz del repo (`README.md`).**

Razones:
- GitHub/GitLab renderizan automáticamente `README.md` de la raíz como landing page del repo.
- `docs/README.md` no se muestra automáticamente; requiere configurar Pages o un enlace explícito.
- La guía detallada (`docs/HARNESS.md`) ya existe en `docs/` — la raíz es el índice, `docs/` es el detalle.
- Conventional: cualquier desarrollador busca el README en la raíz primero.

---

## 6. Información sensible que NO debe estar en el README público

El README irá en un repo potencialmente público. Verificar que no se incluya:

| Item sensible | Riesgo | Acción |
|---------------|--------|--------|
| Valores reales de API keys | Exposición de credenciales | Solo mencionar nombre de env var, nunca el valor |
| URLs internas de Notion (workspace ID) | Enumeration del workspace | Omitir o poner `your-notion-url` |
| Modelo IDs con versiones internas | Puede revelar acceso a modelos privados | OK mencionar nombres públicos (opus-4, sonnet-4-6) |
| Endpoint de Ollama si es remoto/VPN | Exposición de infraestructura | Poner solo `http://localhost:11434` como default |
| Tokens de Engram si son cloud | Credenciales | Solo env var name; aclarar que Engram es local por defecto |
| Rutas absolutas del sistema del desarrollador | Fingerprinting del ambiente | Usar rutas relativas o `~/.claude/` genérico |

**Regla base**: el README solo debe contener nombres de variables de entorno (sin valores), rutas relativas, y referencias a `.env.example` para el detalle.

---

## 7. Preguntas abiertas

1. **¿El repo es actualmente público o privado?** Si es privado, las restricciones de información sensible son menores, pero conviene diseñar para público desde ya (evita refactoring del README al abrir).

2. **¿HRN-01 tiene ETA?** Si el script llega en el mismo sprint que HRN-03, la opción D (omitir hasta HRN-01) es válida. Si HRN-03 se merge antes, la opción C es la correcta.

3. **¿Se incluye badge de CI/estado del harness?** Un badge `passing/failing` agrega credibilidad pero requiere que haya un pipeline configurado. ¿Existe ya?

4. **¿El diagrama ASCII debe mostrar las integraciones externas** (Notion, Figma, n8n)? Actualmente el draft propuesto las omite para mantener el foco en la arquitectura de agentes. Si se incluyen, el diagrama crece y puede romper la restricción de < 2 pantallas.

5. **Idioma del README**: ¿español, inglés o bilingüe? El harness usa comentarios bilingües en código. Un README en inglés maximiza alcance público; en español es más natural para el equipo actual. Bilingüe duplica el tamaño y dificulta mantenerlo al día.

---

## Decisiones previas asumidas

- Artifact store: `docs/sdd/hrn-03-readme/` (hybrid: engram + `.md` versionable)
- El README vive en la raíz del repo
- Los pasos manuales de bootstrap se incluyen mientras HRN-01 no existe
- Información sensible: solo nombres de env vars, nunca valores

---

## Riesgos identificados

| ID | Riesgo | Probabilidad | Impacto | Mitigación |
|----|--------|-------------|---------|------------|
| R1 | README desactualizado si los bindings de modelos cambian frecuentemente | Alta | Medio | La tabla de proveedores referencia `rmv.config/rmv.models.yaml` como fuente de verdad; no duplicar la asignación completa en el README |
| R2 | El diagrama ASCII se corrompe en ciertos renderers de Markdown | Media | Bajo | Probar en GitHub y en VS Code; usar caracteres Unicode básicos (┌─┐│└┘) |
| R3 | HRN-01 no llega en el mismo sprint y el README queda con instrucciones manuales indefinidamente | Media | Bajo | El PR de HRN-01 incluye actualizar el README como criterio de aceptación |
| R4 | El README crece por encima de 2 pantallas durante el merge de HRN-04 (multi-agente) | Baja | Medio | Establecer ahora la convención: detalles de adaptación multi-agente van en `docs/HARNESS.md`, no en el README |
| R5 | Información sensible filtrada si el repo se hace público sin revisión | Baja | Alto | Checklist de revisión en el PR de HRN-03: ningún valor de API key, solo nombres de variables |
