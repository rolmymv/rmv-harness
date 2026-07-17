---
name: rmv-wireframe
description: "Creates self-contained HTML wireframes/initial screens for client/user validation. Use in the Design phase (after rmv-uxui) whenever the task involves wireframes, mockups, initial screens, or a client-validation prototype — even if the user just says 'show me how it would look'."
license: Apache-2.0
metadata:
  author: RMV
  version: "1.0"
  model_binding: rmv-wireframe
  memory_reads: ["rmv/{project}/charter", "rmv/{project}/{change}/spec", "rmv/{project}/{change}/ux-spec", "rmv/{project}/notion-refs"]
  memory_writes: ["rmv/{project}/{change}/wireframes"]
---

# RMV Wireframe — Self-contained HTML Screens

## Activation Contract
Use after `rmv-uxui` to turn the `ux-spec` into wireframes/initial screens as **self-contained HTML**, then send them to client/user validation. The dev opens the `.html` in a browser (or loads it manually into a design tool). Gates the Design → Tasks transition for apps with UI.

## Hard Rules
- **MUST:** Emit self-contained HTML — all CSS/JS inline, no external CDNs, fonts, or remote assets; the client must open it offline in a browser.
- **MUST:** Materialize only what the `ux-spec` defines (screens, states, flows); invent no screen or feature — additions bypass requirements and inflate scope silently.
- **MUST:** Apply the `frontend-design` skill for visual discipline — a raw wireframe with no typographic/spacing intent reads as broken, not as low-fidelity.
- **MUST:** Deliver low/mid-fidelity wireframes, not polished final UI — high fidelity here anchors the client to visuals instead of function.
- **MUST:** Write the `.html` under `docs/sdd/{change}/wireframes/` and link it from `solution.md` by relative path — an unlinked wireframe never reaches the Solution gate.
- **NEVER:** Let the slice move to Tasks without client/user approval of the wireframe (UI apps) — this is a blocking gate; skipping it ships a UI nobody signed off.
- **ALWAYS:** Record the `.html` paths + screen inventory in the `wireframes` artifact — without trace the validation cannot be audited.

## Decision Gates (fidelity / availability)
| Situation | Action |
|-----------|--------|
| `ux-spec` present | Generate self-contained HTML per key screen/state (or one multi-screen HTML) |
| No `ux-spec` | `not-executable`: the `ux-spec` is required input |
| App has no UI | Skipped via a documented Design waiver |

## Execution Steps
1. Read the `ux-spec`: flows, screens, states, hierarchy, accessibility rules.
2. Apply `frontend-design` for visual direction (typography, spacing, hierarchy).
3. Emit self-contained `.html` per key screen/state under `docs/sdd/{change}/wireframes/`.
4. Link the files from `solution.md` (`{{enlaces_o_imagenes_wireframes}}` placeholder).
5. Record `.html` paths + screen inventory in the `wireframes` artifact.
6. Notion mirror (best-effort): if `notion-refs.database_id` exists, attach the wireframe file paths to the slice's cards. No Notion → `notion: skipped`, do NOT block.
7. Send to client/user validation; record the verdict (approved/changes).

## Output Contract
`status (pass|fail|not-executable), summary, artifacts (wireframes: .html paths + inventory), validation (approved|changes|pending), risks, next, memory_delta`.
Gate: in UI apps, `validation != approved` BLOCKS the move to Tasks.

## References
- `docs/HARNESS.md` — SDD lifecycle + gates
- `.claude/skills/rmv-uxui/SKILL.md` — defines the ux-spec (WHAT), the input to this skill
- `frontend-design` — visual discipline (HOW it looks)
- `rmv.config/rmv.memory-map.yaml` — memory scope
