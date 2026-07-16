---
name: rmv-skill-registry
description: "Builds the harness skill registry with compact rules for the memory broker. Use after installing/removing skills, at project start, or whenever the task involves the skill registry, compact rules, or resolving skills for subagents — even if the user just says 'update the skills'."
license: Apache-2.0
metadata:
  author: RMV
  version: "2.0"
---

# RMV Skill Registry

## Activation Contract
Run after installing/removing skills, when starting a project, or on request. Generates a catalog with **compact rules** (5–15 lines per skill) that `rmv-orchestrator` injects into each subagent. Subagents do NOT read the registry or SKILL.md files — they receive their pre-resolved slice in the prompt (same principle as the memory broker).

## Hard Rules
- **MUST:** Scan `~/.claude/skills/` and `{project}/.claude/skills/`; skip `_shared` and this skill itself — self-indexing and shared infra pollute the catalog.
- **MUST:** Deduplicate by name with the project version winning over the global — the project copy is the more specific, curated one.
- **MUST:** Keep compact rules to the actionable only ("do X", "never Y"), 5–15 lines; no purpose, no long examples, no installation — subagents need rules to APPLY, not documentation to read.
- **NEVER:** Paraphrase hard rules when distilling. The `**MUST/NEVER/ALWAYS:**` lines are extracted VERBATIM by `tools/rmv-extract-musts.mjs` (deterministic) — a softened MUST is a broken guarantee.
- **ALWAYS:** Persist BOTH the versionable `.md` AND (when engram is available) `mem_save` with `topic_key: rmv-skill-registry`, `capture_prompt: false` — the registry built once (expensive) must survive sessions to be read cheaply.

## Decision Gates
| Situation | Action |
|-----------|--------|
| Same skill in global and project | Keep the project version (more specific) |
| SKILL.md > 200 lines | Read only frontmatter + Hard Rules for the compact rules |
| >5 skills match a subagent | Keep the 5 most relevant (code context > task context) |
| No skills/conventions found | Write an empty registry (prevents useless searching) |

## Execution Steps
1. Scan the skill directories; extract `name`, `description` (trigger) and generate compact rules per skill.
2. Run `tools/rmv-extract-musts.mjs` so hard rules are code-extracted verbatim into `docs/sdd/rmv-hard-rules.json`.
3. Scan project conventions (`CLAUDE.md`, `AGENTS.md`); include the index and the paths it references.
4. Write the registry (Trigger|Skill|Path table + Compact Rules section + Conventions).
5. Persist to `{project}/docs/sdd/rmv-skill-registry.md` AND engram (`topic_key: rmv-skill-registry`).
6. Return the summary (skills found, conventions, location).

## Output Contract
`status, summary, artifacts (rmv-skill-registry.md, rmv-hard-rules.json), skills_found, conventions_found, next, memory_delta`.

## References
- [references/rmv-skill-resolver.md](references/rmv-skill-resolver.md) — protocol by which `rmv-orchestrator` injects compact rules into subagents.
- `tools/rmv-extract-musts.mjs` — deterministic hard-rule extractor (verbatim guarantee).
- `rmv.config/rmv.memory-map.yaml` — the registry is to the skill catalog what the memory-map is to the store.
