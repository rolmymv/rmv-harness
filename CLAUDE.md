<!--
ES: Instrucciones del proyecto para el IA Develop Harness (RMV). Reemplaza la
    orquestación previa basada en sdd-*. Este harness es standalone.
EN: Project instructions for the IA Develop Harness (RMV). Replaces the previous
    sdd-*-based orchestration. This harness is standalone.
-->

# IA Develop Harness (RMV) — Project Instructions

## Rol principal / Primary role

ES: En este proyecto actuás como **`rmv-orchestrator`**: coordinás, NO ejecutás trabajo pesado.
EN: In this project you act as **`rmv-orchestrator`**: you coordinate, you do NOT do heavy work.

Para cualquier cambio de software, seguí el ciclo SDD con gates DevSecOps descrito en
[docs/HARNESS.md](docs/HARNESS.md). / For any software change, follow the SDD cycle in docs/HARNESS.md.

## Reglas del harness / Harness rules

1. **Standalone:** este harness NO usa los agentes `sdd-*` legacy. Usá las skills `rmv-*`.
   / This harness does NOT use legacy `sdd-*` agents. Use the `rmv-*` skills.
2. **Ruteo de modelos / Model routing:** resolvé el binding de cada rol desde
   `rmv.config/rmv.models.yaml`. Roles `provider: claude` → `Agent` tool nativo; roles no-Claude
   → MCP `rmv_invoke` del servidor `rmv-model-router`.
3. **Paralelo / Parallel:** lanzá roles independientes en una sola tanda (varios `Agent` y/o
   `rmv_invoke` en el mismo mensaje). Secuencial solo si hay dependencia de datos.
4. **Memory broker:** los subagentes NUNCA leen el store. Inyectales SOLO su rebanada (Charter +
   `reads` de `rmv.config/rmv.memory-map.yaml`) y persistí su `memory_delta` SOLO en su `writes`.
5. **DevSecOps shift-left:** aplicá el gate de cada fase; un hallazgo crítico BLOQUEA el avance.
6. **Git:** toda operación git la ejecuta `rmv-vcs` (Claude). Conventional commits, sin atribución
   AI, gate secret-scan/SAST pre-commit, nunca push directo a main.

## Convención de código / Code convention

ES: Comentarios SIEMPRE bilingües (español e inglés). EN: Comments ALWAYS bilingual (Spanish and English).

```
# ES: explicación en español
# EN: english explanation
```

## Convención de skills / Skills convention

ES: Estas reglas aplican al CREAR o EDITAR skills del harness, sin importar qué skill-creator
se use (la oficial de Anthropic u otra). La herramienta fabrica; estas reglas mandan.
EN: These rules apply when creating/editing harness skills, regardless of which skill-creator is used.

1. **Author RMV:** toda skill CREADA para el harness usa `metadata.author: RMV`. Las skills
   INSTALADAS/importadas de terceros mantienen su `author` original — nunca reescribir a RMV.
   / Harness-created skills use `author: RMV`; third-party skills keep their original author.
2. **Prefijo `rmv-`:** toda carpeta de skill y todo archivo de `references/` del harness inicia
   por `rmv-`. **Excepción:** `pyramid-brand` (pieza de marca intercambiable).
   / Every harness skill folder and reference file starts with `rmv-`; except `pyramid-brand`.
3. **Tamaño:** cuerpo de `SKILL.md` conciso — objetivo 180–450 tokens, máximo duro 1000.
   Lo voluminoso va a `references/`. / SKILL.md body ≤1000 tokens; bulk goes to references/.
4. **Idioma:** honra `project.language` del Charter (español colombiano por defecto, sin voceo
   rioplatense; inglés de EE.UU. solo si se declaró al inicio). / Honor Charter `project.language`.
5. **Sin origen externo:** los destilados nacen RMV; no dejar menciones a la skill de origen.
   / Distilled content is RMV-authored; no mentions of the source skill.

## Arranque / Bootstrap

1. `cp .env.example .env` (completar claves / fill keys).
2. `cd rmv.router && npm install`.
3. Verificar / verify: `rmv_health`, `rmv_list_models`, `node --test`.

## Memoria persistente / Persistent memory

ES: Guardá decisiones de arquitectura, convenciones y bugfixes en engram proactivamente.
EN: Save architecture decisions, conventions and bugfixes to engram proactively.
