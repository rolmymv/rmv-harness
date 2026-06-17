# RMV Harness

An AI-powered SDD + DevSecOps development harness built on Claude Code.
18 specialist roles, 8-phase lifecycle, multi-provider model routing.

---

## Architecture

```
┌─────────────────────────────────────────┐
│           ORCHESTRATION LAYER           │
│            rmv-orchestrator             │
│       (coordinates + memory broker)     │
└───────────────┬─────────────────────────┘
                │ fan-out
        ┌───────┴───────────┐
   Agent tool           rmv_invoke
   (Claude roles)    (non-Claude roles)
        │                   │
┌───────▼───────────────────▼─────────────┐
│            SPECIALISTS LAYER            │
│  backlog · requirements · architect     │
│  security · uxui · figma · data         │
│  developer · testing · qa · devops      │
│  vcs · code-review · docs · release     │
└───────────────┬─────────────────────────┘
                │
┌───────────────▼─────────────────────────┐
│           MODEL ROUTER LAYER            │
│        rmv-model-router  (MCP)          │
│    Claude · DeepSeek · Ollama/local     │
└─────────────────────────────────────────┘
```

---

## Roles Roster

| Role | Area | Suggested Model |
|---|---|---|
| rmv-orchestrator | Coordination | Claude Opus |
| rmv-backlog | Product Owner | Claude Sonnet |
| rmv-requirements | Requirements | Claude Sonnet |
| rmv-architect | Architecture | Claude Opus |
| rmv-cloud-architect | Cloud Architecture | Claude Opus |
| rmv-security | DevSecOps gatekeeper | Claude Opus |
| rmv-uxui | UI/UX | Claude Sonnet |
| rmv-figma | Figma wireframes | Claude Sonnet |
| rmv-data | Data design | Claude Sonnet |
| rmv-developer | Implementation | Ollama/local |
| rmv-testing | Testing | Claude Sonnet |
| rmv-qa | QA | Ollama/local |
| rmv-devops | CI/CD | Claude Sonnet |
| rmv-vcs | Version control | Claude Sonnet |
| rmv-code-review | Code review | Claude Sonnet |
| rmv-documentation | Documentation | Ollama/local |
| rmv-release | Release | Claude Haiku |
| rmv-uat | Live UAT | Claude Sonnet |

---

## SDD Lifecycle

| Phase | Leader | DevSecOps Gate |
|---|---|---|
| Explore | rmv-requirements | Initial risk surface |
| Propose | rmv-orchestrator | Proposal review |
| Spec | rmv-requirements | AC completeness check |
| Design | rmv-architect | Threat model (STRIDE) |
| Tasks | rmv-orchestrator | Task scope review |
| Apply | rmv-developer | Secret scan + SAST pre-commit |
| Verify | rmv-qa + rmv-code-review | SAST, dep audit, coverage gate |
| Release/Archive | rmv-release | Supply chain check + sign-off |

---

## Model Providers

| Provider | Type | Env Var |
|---|---|---|
| Claude / Anthropic | cloud | `ANTHROPIC_API_KEY` |
| DeepSeek / OpenAI-compat | cloud | `DEEPSEEK_API_KEY` or `OPENAI_COMPAT_API_KEY` |
| Ollama | local | *(no key required)* |

---

## External Integrations

| Integration | Env Var(s) | Purpose |
|---|---|---|
| Notion | `NOTION_TOKEN` | Kanban board per project slice |
| Figma | `FIGMA_ACCESS_TOKEN` | Wireframe gate in Design phase |
| n8n | `N8N_API_URL`, `N8N_API_KEY` | DevOps automations |

---

## Prerequisites

- **Node.js** >= 22
- **Claude Code** (CLI) — installed and authenticated
- **gh** CLI — authenticated to GitHub
- **Ollama** *(optional)* — for local model roles
- API keys *(optional)* — required only for cloud roles you enable

---

## Quick Start

<!-- HRN-01: add install command here -->

```bash
# Clone the repository
git clone https://github.com/rolmymv/rmv-harness
cd rmv-harness

# Install router dependencies
cd rmv.router && npm install && cd ..

# Copy skills to Claude Code user directory
cp -r .claude/skills/rmv-* ~/.claude/skills/

# Configure environment
cp .env.example .env
# Edit .env with your API keys

# Verify
node rmv.router/server.mjs  # should start without errors
```

---

## License

MIT
