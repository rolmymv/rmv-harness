# Release Notes — v0.3.1

**Date:** 2026-06-17
**Branch:** feat/harness-v0.3.1-ux-data-mcp → main

---

## What's New

### HRN-01 — Onboarding Scripts

Two idempotent install scripts ship the harness to a fresh machine without manual steps. `install.sh` (Bash, Linux/macOS) and `install.ps1` (PowerShell 7, Windows) both follow the same 7-phase flow: check prerequisites → detect existing version → download release archive + verify SHA256 → copy files → merge `settings.json` (conservative `jq` merge, no destructive overwrite) → append `CLAUDE.md` section with idempotency marker → print post-install checklist. SHA256 verification happens before any extraction (RS-01/RS-02). A companion CI script `scripts/package-release.sh` packages the release as `tar.gz` + `zip` with a `SHA256SUMS` file.

### HRN-02 — Skill Discovery SessionStart Hook

A new hook `.claude/hooks/skill-discovery.js` fires at every session start and prints the list of installed `rmv-*` skills to stdout, reading only YAML frontmatter (first 2 KB of each `SKILL.md`) so startup cost is negligible. The hook always exits 0, never reads `.env`, and uses `os.homedir()` for Windows compatibility. `install-hrn-02.ps1` installs the hook file and patches `~/.claude/settings.json` to add a second `SessionStart` element idempotently, leaving the existing pixel-agents hook intact.

### HRN-03 — Public README

`README.md` (135 lines, 9 sections) gives any newcomer a complete picture of the harness: architecture as an ASCII 3-layer diagram, an 18-row roles table covering all skills, an 8-phase SDD lifecycle table, model providers, external integrations (Notion/Figma/n8n), prerequisites, and a Quick Start section. English only, no CI badges, no absolute paths.

---

## Breaking Changes

None.

---

## Known Limitations

| ID | Severity | Description | Status |
|----|----------|-------------|--------|
| M-01 | Medium | `install.ps1` does not validate the JSON roundtrip after writing `settings.json`. A malformed write would not be caught at install time. | Accepted — optional post-ship improvement |
| L-01 | Low | README Quick Start shows a placeholder install command. Will be updated once HRN-01 ships as an official release and the download URL is stable. | Intentional |
| L-02 | Low | `.mcp.json` may contain author-specific content (local paths, personal tokens). Verify before releasing or add a `.mcp.json.example` with sanitized values. | Open |

---

## Installation

### Linux / macOS (HRN-01)

```bash
curl -fsSL https://raw.githubusercontent.com/<org>/ia-develop-harness/main/install.sh | bash
```

Or download the release archive, verify SHA256, then run:

```bash
bash install.sh
```

### Windows (HRN-01)

```powershell
.\install.ps1
```

Requires PowerShell 7+ and `gh` CLI authenticated.

### Skill Discovery Hook (HRN-02)

After HRN-01, run once:

```powershell
.\install-hrn-02.ps1
```

This patches `~/.claude/settings.json` idempotently. Restart Claude Code to activate.

---

## Files Changed

```
install.sh
install.ps1
install-hrn-02.ps1
scripts/package-release.sh
.claude/hooks/skill-discovery.js
README.md
```
