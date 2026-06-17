# HRN-03 — README Proposal

## Decision log

| Question | Decision | Rationale |
|---|---|---|
| Diagram format | ASCII (inline) | No CI to generate/host images; ASCII renders in any Markdown viewer without external CDN |
| Roles presentation | Table (18 rows) | Narrative would exceed 2-screen budget; table gives role → area → model at a glance |
| SDD cycle presentation | Phase table | 8 phases with leader + collaborators fit a compact table; gate descriptions kept abstract |
| Providers | Dedicated table | 3 providers need env-var names side by side; avoids prose repetition |
| CI badges | Omitted | No CI configured yet; added in a future slice |
| Sensitive data | Excluded | Repo is PRIVATE; no absolute paths, no token values, no author-specific system paths |
| Language | English | Per Q-5 decision |

---

## Proposed section order

```
1. Title + one-liner tagline
2. Architecture overview (ASCII diagram)
3. Roles roster (table: role → area → suggested model)
4. SDD lifecycle (phase table: phase → leader → collaborators → DevSecOps gate)
5. Model providers (table: provider → kind → env var → notes)
6. External integrations (Notion, Figma, n8n — table)
7. Prerequisites
8. Quick start / Onboarding (references HRN-01 install script)
9. License
```

---

## Section notes

### 2. Architecture overview — ASCII diagram

Three-layer model: Orchestration → Specialists → Model Router. Shows how the orchestrator fans out to Claude subagents (Agent tool) vs non-Claude roles (rmv_invoke via MCP router). No absolute paths, no API tokens, no internal engram keys.

### 3. Roles roster — table

18 rows. Columns: `Skill` | `Area` | `Suggested model`. Model column shows provider + model class (e.g. "Claude Opus", "Ollama/Gemma") — never a raw model ID with version suffix.

### 4. SDD lifecycle — phase table

8 phases. Columns: `Phase` | `Leader` | `Collaborators` | `DevSecOps gate`. Gate descriptions abstract (e.g. "Threat model", "SAST + secret-scan"), not tool-specific commands.

### 5. Model providers — table

Columns: `Provider` | `Kind` | `Env var` | `Notes`. Three rows: Claude/Anthropic, DeepSeek (OpenAI-compat), Ollama (local, no key). Points to `rmv.config/rmv.models.yaml` for per-role assignment.

### 7. Prerequisites

- Node >= 22
- Claude Code (primary agent host)
- `gh` CLI (for onboarding and release download)
- Optional: Ollama (for local inference roles)
- Optional: API keys for Notion / Figma / n8n (for external MCP integrations)

### 8. Quick start / Onboarding

References HRN-01 install script. If HRN-01 ships first, shows the actual command. If not yet shipped, placeholder: `# See HRN-01 — install script coming soon`.
Also covers: copy `.env.example` → `.env`, `cd rmv.router && npm install`, verify with `rmv_health` + `rmv_list_models`.
