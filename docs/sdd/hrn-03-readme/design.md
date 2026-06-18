# HRN-03 — Design Decisions

## Slice
HRN-03 — Structured public README

## Date
2026-06-17

## Status
Approved — ready for Apply

---

## Structure decisions

### D-1 — Section order
Top-to-bottom: Hero headline → Architecture diagram → Roles → SDD Lifecycle → Model Providers → External Integrations → Prerequisites → Quick Start → License.

Rationale: a new visitor wants to understand the system before being asked to install anything. Architecture + Roles come first. Prerequisites and Quick Start come last, after the reader is sold on the value.

### D-2 — Roles table column choice
Columns: `Role` | `Area` | `Suggested model`. Kept minimal per F-2. "Suggested model" uses the short provider label (Claude Opus, Claude Sonnet, Ollama/local, Claude Haiku) — no model version numbers because those change.

### D-3 — ASCII diagram approach
Three-layer vertical layout drawn with box characters inside a fenced code block (no syntax highlighting). Three boxes stacked: Orchestration layer (rmv-orchestrator), Specialists layer (16 specialist roles), Model Router layer. Two routing arrows annotated inline: "Agent tool" for Claude roles, "rmv_invoke" for non-Claude roles. Width kept under 60 chars to render cleanly on GitHub mobile.

### D-4 — SDD table gate content
DevSecOps gate column states the concrete gate check per phase (e.g., "Secret scan + SAST pre-commit" for Apply, "SAST, dependency audit, coverage gate" for Verify) rather than just "yes/no". This makes the README a real reference, not decoration.

### D-5 — HRN-01 placeholder strategy
Quick Start section contains a single HTML comment `<!-- HRN-01: add install command here -->` followed by a manual fallback (clone + npm install). This satisfies F-7 and avoids shipping an unverified pipe-to-shell command.

### D-6 — Line count budget (F-1)
Roles table: 20 lines (header + separator + 18 rows). SDD table: 11 lines (header + separator + 8 rows + 1 note). Combined: 31 rendered lines — well within the 100-line budget. The remaining budget is used by the other sections.

### D-7 — Providers vs Integrations split
Two separate small tables: **Model providers** (3 rows, routing-related) and **External integrations** (3 rows: Notion, Figma, n8n). Keeps concern separation clear and each table readable at a glance.

### D-8 — No badges policy
Header contains only the project name as an H1 and a one-line tagline. No shield.io links. Satisfies Q-2.

---

## Security checklist
- [x] No absolute paths in any section
- [x] Env-var names only (no literal values)
- [x] No engram IDs or session tokens
- [x] No pipe-to-shell install command until HRN-01 is verified

## Out of scope (confirmed)
- CI badges — deferred
- Multi-agent section — HRN-04
- Changelog — rmv-release
