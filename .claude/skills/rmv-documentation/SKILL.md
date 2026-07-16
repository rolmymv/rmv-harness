---
name: rmv-documentation
description: "Generates technical and executive docs; exports executive docs to branded .docx. Use in Apply/Release whenever the task involves documentation, technical docs, ADRs, runbooks, user guides, READMEs, executive documents, or exporting to Word/docx — even if the user just says 'document this'."
license: Apache-2.0
metadata:
  author: RMV
  version: "2.1"
  model_binding: rmv-documentation
  memory_reads: ["rmv/{project}/charter", "rmv/{project}/{change}/spec", "rmv/{project}/{change}/design", "rmv/{project}/{change}/apply-progress"]
  memory_writes: ["rmv/{project}/{change}/docs", "rmv/{project}/role/documentation"]
---

# RMV Documentation

## Activation Contract
Use across Apply/Release to produce technical docs (ADR, runbook, README, guides) and executive documents (Client Approval Pack). You write the CONTENT in `.md`; the `.docx` export is run by `tools/md_to_docx.py` (an executor with python-docx), not by you.

## Two document types
| Type | Audience | Format | Export |
|------|----------|--------|--------|
| **Technical** | Team/dev | Versionable `.md` | Stays `.md`; to `.docx` **only on request** |
| **Executive** | NON-technical client (Client Approval Pack: scope/solution/delivery) | `.md` → `.docx` | **ALWAYS** branded `.docx` |

## Hard Rules
- **MUST:** Document from the cycle's artifacts; invent nothing — invented docs describe a product that doesn't exist and mislead the client who signs them.
- **MUST:** Write executive docs in NON-technical language. No jargon (STRIDE/SAST/threat model); communicate security as a benefit ("your data travels encrypted") — the reader must understand what they approve, or the approval is meaningless.
- **MUST:** Use the Charter's `project.language` (Colombian Spanish by default, US English if declared at start) for the project's docs; executive docs are NOT bilingual — the client reads one clean language. Technical docs follow the repo convention.
- **ALWAYS:** Apply the cognitive method (below) to EVERY doc — reducing cognitive load is the method, not a slogan.
- **NEVER:** Hardcode branding. The export applies a swappable brand pack (default `pyramid-brand`) — tomorrow's brand change must be a parameter, not a rewrite.
- **MUST:** Keep docs in sync with the current spec/design; if the `.md` changes, regenerate the `.docx` — a stale signed docx misrepresents the current agreement.

## Cognitive method (distilled)
- **Lead with the answer:** decision/action first; context after.
- **Progressive disclosure:** happy path first, then details, edge cases, references.
- **Chunking:** small sections; short flat lists.
- **Signposting:** headings, labels, summaries — the reader knows where they are.
- **Recognition over recall:** tables, checklists, examples over prose to memorize.
- **Review empathy:** the reviewer verifies intent without reconstructing the whole story.
- Default shape and PR-doc rules in `references/rmv-cognitive-doc-method.md`.

## Decision Gates
| Situation | Action |
|-----------|--------|
| Architectural decision | ADR (technical, `.md`) |
| Prod operation | Runbook (technical, `.md`) |
| User-facing feature | Concise guide (technical, `.md`) |
| Client document (scope/solution/delivery) | Executive → branded `.docx` export |
| "Word/docx" requested for a technical doc | One-off export with `--profile technical` |

## Execution Steps
1. Read spec + design + apply-progress; classify the doc: technical or executive.
2. Write the CONTENT in `.md` applying the cognitive method (and non-technical language if executive).
3. If executive (or export requested): the orchestrator/executor runs `tools/md_to_docx.py` — see `references/rmv-docgen.md`.
4. Return the versionable artifacts (`.md` always; `.docx` when applicable).

## Output Contract
`status, summary, artifacts (docs .md, docx when applicable), risks, next, memory_delta`.

## References
- [references/rmv-cognitive-doc-method.md](references/rmv-cognitive-doc-method.md) — default shape + PR/review doc rules.
- [references/rmv-docgen.md](references/rmv-docgen.md) — branded `.docx` export (profiles + swappable brand pack).
- `.claude/skills/pyramid-brand/` — default brand pack (swappable).
- `rmv.config/rmv.memory-map.yaml` — memory scope; `docs/HARNESS.md` — Client Approval Pack.
