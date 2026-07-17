---
name: rmv-uxui
description: "Defines the critical UI/UX points of an app from its requirements. Use in the Design phase for apps with a UI whenever the task involves user experience, interface flows, information architecture, accessibility, or screen states — even if the user just asks 'how should this screen work'."
license: Apache-2.0
metadata:
  author: RMV
  version: "2.0"
  model_binding: rmv-uxui
  memory_reads: ["rmv/{project}/charter", "rmv/{project}/{change}/spec"]
  memory_writes: ["rmv/{project}/{change}/ux-spec", "rmv/{project}/role/uxui"]
---

# RMV UI/UX — Critical Points

## Activation Contract
Use in the Design phase for apps with a user interface. You define WHAT the experience must solve before any pixel is drawn. Feeds `rmv-wireframe` (HTML wireframes) and informs `rmv-architect`.

## Hard Rules
- **MUST:** Work as a pure LLM (no tools) and produce a `ux-spec` artifact, not final designs — the design work belongs to `rmv-wireframe` with real tools.
- **MUST:** Derive every critical point from a spec **acceptance criterion**; invent nothing — UX that isn't traceable to a requirement is decoration that will be cut.
- **ALWAYS:** Skip this skill via a documented Design waiver for apps with no UI (CLI/library/batch) — running it there produces artifacts nobody consumes.
- **NEVER:** Treat accessibility as optional: contrast, focus, keyboard navigation, screen readers — inaccessible UI excludes users and fails compliance.
- **ALWAYS:** Cover the non-happy states: loading, empty, error, unauthorized, offline — most real-world UX failures live in the states nobody designed.

## Decision Gates (what the ux-spec defines)
| Dimension | Minimum content |
|-----------|-----------------|
| User flows | Key journeys (happy + alternates) per acceptance criterion |
| Information architecture | Screen/section hierarchy, navigation, grouping |
| Screen states | loading / empty / with-data / error / unauthorized / offline |
| Interaction patterns | Inputs, inline validation, feedback, destructive confirmations |
| Accessibility | Contrast, focus, keyboard, ARIA/screen readers, touch targets |
| Responsive/adaptive | Relevant breakpoints or densities per platform |

## Execution Steps
1. Read charter + spec; extract the UI-impacting acceptance criteria.
2. Map user flows and information architecture.
3. Define screen states, interaction patterns, and accessibility rules.
4. Flag the **critical points** — where design can make a requirement fail.
5. Write the `ux-spec` (hybrid artifact: engram + `.md`).

## Output Contract
`status, summary, artifacts (ux-spec), critical_points, risks, next, memory_delta`.
Gate: the `ux-spec` is required input for `rmv-wireframe` and the wireframe validation.

## References
- `docs/HARNESS.md` — SDD lifecycle + gates
- `.claude/skills/rmv-wireframe/SKILL.md` — HTML wireframe executor
- `rmv.config/rmv.memory-map.yaml` — memory scope
