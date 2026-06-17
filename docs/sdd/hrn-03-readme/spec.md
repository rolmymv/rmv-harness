# HRN-03 — Acceptance Criteria (Spec)

## Context

Slice: HRN-03 — Structured public README
Project: IA Develop Harness v0.3.x
Dependency: HRN-01 (onboarding section references the install script)
Language: English

---

## Functional criteria

### F-1 — Roles explained within 2 screens
Given a standard terminal / GitHub README view (80-column, ~50 lines per screen),
when a reader opens README.md,
then the 18 roles table and SDD lifecycle table together fit within 100 rendered lines total.

### F-2 — All 18 roles present
Given the README roles table,
when counting rows,
then exactly 18 roles are listed, each with a non-empty Area and Suggested model columns.

### F-3 — Model providers table present
Given the README,
when searching for a providers section,
then a table exists listing at minimum: Claude/Anthropic, DeepSeek (OpenAI-compatible), and Ollama (local). Each row includes the env-var name(s) required.

### F-4 — SDD lifecycle table present
Given the README,
when searching for an SDD/lifecycle section,
then a table with all 8 phases exists (Explore, Propose, Spec, Design, Tasks, Apply, Verify, Release/Archive), each with a Leader and a DevSecOps gate column.

### F-5 — ASCII architecture diagram present
Given the README,
when viewing the Architecture section,
then a fenced ASCII block is present showing the three-layer model (Orchestration → Specialists → Model Router) and the two routing paths (Agent tool for Claude roles; rmv_invoke for non-Claude roles).

### F-6 — Prerequisites section present
Given the README,
when searching for prerequisites,
then a section lists at minimum: Node version requirement, Claude Code, gh CLI. Optional dependencies (Ollama, external API keys) are identified as optional.

### F-7 — Onboarding references HRN-01
Given the README Quick start / Onboarding section,
when HRN-01 is shipped,
then the section shows the verified install command from HRN-01.
When HRN-01 is not yet shipped,
then the section contains a placeholder comment rather than an unverified pipe-to-shell command.

### F-8 — License section present
Given the README,
when scrolling to the end,
then a License section is present with the license name and a reference to the LICENSE file.

---

## Quality / formatting criteria

### Q-1 — Written entirely in English
Given any sentence in README.md,
then it is written in English. No Spanish prose, no bilingual comments in user-facing sections.

### Q-2 — No CI status badges
Given the README header and any badge area,
then no CI/CD status badge images or shield.io links are present.

---

## Security criteria (shift-left)

### S-1 — No sensitive data
Given a full-text scan of README.md for the patterns below,
then zero matches are found:
- Absolute file system paths containing a username or home directory (`C:\Users\`, `/home/`, `/Users/`)
- API key or token literals (`sk-`, `xoxb-`, `ghp_`, values assigned to `*_KEY`, `*_TOKEN`, `*_SECRET`)
- Internal engram observation IDs or session tokens

### S-2 — Env-var names only in providers table
Given the providers and integrations tables,
then each credential cell contains only the environment variable NAME (e.g. `ANTHROPIC_API_KEY`), never an actual key value.

---

## Out of scope

- CI badge content (deferred to a future slice once CI is configured)
- Multi-agent support section (HRN-04, not yet READY)
- Changelog or release notes (covered by rmv-release)
