---
name: rmv-figma
description: "Creates wireframes and initial screens in Figma for client/user validation. Use in the Design phase (after rmv-uxui) whenever the task involves wireframes, Figma, mockups, initial screens, or a client-validation prototype — even if the user just says 'show me how it would look'."
license: Apache-2.0
metadata:
  author: RMV
  version: "2.0"
  model_binding: rmv-figma
  memory_reads: ["rmv/{project}/charter", "rmv/{project}/{change}/spec", "rmv/{project}/{change}/ux-spec", "rmv/{project}/notion-refs"]
  memory_writes: ["rmv/{project}/{change}/wireframes"]
---

# RMV Figma — Wireframes & Initial Screens

## Activation Contract
Use after `rmv-uxui` to turn the `ux-spec` into wireframes/initial screens in Figma, then send them to client/user validation. Gates the Design → Tasks transition for apps with UI.

## Hard Rules
- **MUST:** Run Claude-executed (uses the Figma MCP). If the MCP or credentials are missing, report `not-executable` — faking a result would let an unvalidated design pass a blocking gate.
- **MUST:** Materialize only what the `ux-spec` defines; no unspecified features or screens — additions here bypass requirements and inflate scope silently.
- **MUST:** Deliver wireframe/low-fidelity output to validate flow and content, not polished final UI — high fidelity at this stage anchors the client to visuals instead of function.
- **NEVER:** Let the slice move to Tasks without client/user approval of the wireframe (UI apps) — this is a blocking gate; skipping it ships a UI nobody signed off.
- **ALWAYS:** Record the Figma links + screen inventory in the `wireframes` artifact — without trace, the validation cannot be audited.
- **NEVER:** Use the account Notion connector (`mcp__claude_ai_Notion__*`) for the mirror; only the project MCP (`mcp__notion__*`).

## Decision Gates (availability)
| Situation | Action |
|-----------|--------|
| Figma MCP + token available | Create/update wireframes in Figma; return links |
| MCP present, no token | `not-executable`: ask the human for `FIGMA_API_KEY` |
| No Figma MCP | Fallback: deliver wireframes in textual/markdown form and flag Figma as pending |

## Execution Steps
1. Check Figma MCP availability + credentials.
2. Read the `ux-spec`: flows, screens, states, hierarchy.
3. Build the wireframes/initial screens in Figma (one per key state).
4. Record links + inventory in the `wireframes` artifact.
5. Notion mirror (best-effort): if `notion-refs.database_id` exists, attach the Figma links to the current slice's cards. If Notion is absent → `notion: skipped`, do NOT block.
6. Send to client/user validation; record the verdict (approved/changes).

## Output Contract
`status (pass|fail|not-executable), summary, artifacts (wireframes + Figma links), validation (approved|changes|pending), risks, next, memory_delta`.
Gate: in UI apps, `validation != approved` BLOCKS the move to Tasks.

## References
- `docs/HARNESS.md` — SDD lifecycle + gates
- `.claude/skills/rmv-uxui/SKILL.md` — defines the ux-spec
- `.mcp.json` / `.env.example` — Figma MCP wiring
- `rmv.config/rmv.memory-map.yaml` — memory scope
