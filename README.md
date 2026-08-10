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
│  security · uxui · wireframe · data      │
│  developer · testing · qa · devops      │
│  vcs · code-review · docs · release     │
└───────────────┬─────────────────────────┘
                │
┌───────────────▼─────────────────────────┐
│           MODEL ROUTER LAYER            │
│        rmv-model-router  (MCP)          │
│  Claude · Kimi · DeepSeek · Ollama      │
│   execution profiles: local · fast      │
└─────────────────────────────────────────┘
```

Dispatch is decided by each role's `execution_mode`, **not** by its `provider`: `executor` goes
through the native `Agent` tool (it has FS, Bash and MCP), `llm-pure` goes through the router's
`rmv_invoke` (text to text). A role can be `provider: claude` and `execution_mode: llm-pure`.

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
| rmv-wireframe | HTML wireframes (self-contained) | Claude Sonnet |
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

> The source of truth for bindings is `rmv.config/rmv.models.yaml`; this table is only a readable
> summary. For each role's real state (provider, model, `execution_mode` and binding notes), see
> [docs/IA-Develop-Harness-RMV-status.md](docs/IA-Develop-Harness-RMV-status.md).

---

## Execution Profiles

One config file, two profiles. Each role declares under `profiles:` **only what changes** from its
base binding; anything undeclared is inherited. The file is not duplicated: duplicating it is the
root cause of silent drift between copies (finding H-01).

| Profile | Optimizes for | When to use it |
|---|---|---|
| `local` | Zero cost and privacy — Ollama models wherever the role tolerates them | No delivery pressure; slow by design (on an 8 GB GPU, 12B models run partly on CPU) |
| `fast` | Latency and quality — local `llm-pure` roles move to a remote provider | Projects with a time commitment |

The active profile is set in `profiles.default` in `rmv.config/rmv.models.yaml` (currently:
`fast`). The router resolves it per invocation in `resolveBinding()`, and when a profile switches
provider it re-derives `endpoint`, `api_key_env` and `kind` from the new provider — this avoids
the silent bug of keeping the previous provider's endpoint.

**Three rules that govern profiles** (documented in `rmv.config/rmv.models.yaml`):

1. An `executor` role **never** switches provider by profile. It runs through the native `Agent`
   tool because it needs real Bash and filesystem access; sending it to a bare LLM does not speed
   it up, it breaks it (`rmv_invoke` rejects it with the `EXECUTOR_ROLE` code). These roles carry
   `profiles: {}` — explicit, not forgotten.
2. The independent-review gates (`rmv-security`, `rmv-code-review` and the `rmv-judgment-day`
   judges) do **not** change by profile. They sit on a non-Claude provider for **reviewer
   independence**, not for speed; moving them breaks the gate's guarantee.
3. The profile is set **once** in the project Charter. Changing it mid-cycle makes the artifacts of
   the same slice incomparable.

Resolution is backward compatible: if the config carries no `profiles:` block, the base binding
stays intact.

---

## Central Port Registry

`rmv.config/rmv.ports.yaml` is the source of truth for per-project ports. It solves the problem of
several apps defaulting to 8000 (backend) and 5173 (frontend), which caused collisions when
bringing two up at once and the risk of pointing at the wrong project.

Every app gets a **unique and persistent** port pair (backend + frontend, even if it does not use
one of the two layers), separated by workspace:

| Workspace | Backend | Frontend |
|---|---|---|
| Work | 8001–8050 (8000 is reserved by Docker Desktop) | 1300–1350 |
| Personal | 8100–8150 | 3300–3350 |

**Golden rule**, mandatory for both the agent and the human:

1. Before starting or creating any app, check the registry and use **its** port pair.
2. When creating a new app, claim the next free pair in its workspace, record it in the file
   (slug + path + ports) and pin it in the config (`uvicorn --port`, `vite strictPort`) so it
   always starts on its own port or fails with a clear error — never silently "hopping" to another
   port.
3. Never default to 8000/5173. If a port collides, this file wins.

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
| Kimi / Moonshot AI (OpenAI-compat) | cloud | `KIMI_API_KEY` |
| Ollama | local | *(no key required)* |

---

## Router Reliability

The router exposes three MCP tools (`rmv_invoke`, `rmv_list_models`, `rmv_health`) and two adapters
with explicit handling of timing and memory. What follows is measured against real endpoints, not
estimated.

### OpenAI-compatible adapter: SSE streaming

The request always goes out with `stream: true` and the adapter consumes the SSE stream,
accumulating the text. This is not a perceived-latency optimization: it is the fix for a real
failure.

Undici (Node's HTTP client) enforces a 300 s `headersTimeout` on the time to the **first header
byte**. That limit is independent of the `AbortSignal` and applies **before** it, so a longer
`AbortSignal.timeout` cannot raise it. Because `kimi-k2.7-code` reasons into `reasoning_content`
without emitting anything, every generation longer than five minutes died with an opaque
`TypeError: fetch failed`, indistinguishable from a network error. With streaming the server sends
headers immediately (2.2 s measured, versus more than 303 s before), `headersTimeout` stops
applying, and the real ceiling goes back to being the `AbortSignal`. No new dependency was needed.

SSE parsing is defensive by design: it buffers until it sees a newline (a chunk can cut a JSON in
half), ignores empty lines and SSE comments, discards a `data:` that fails to parse instead of
killing the run, and if a provider ignores `stream: true` and returns a single JSON, the adapter
degrades to non-stream parsing without breaking.

**Configurable timeout.** `params.timeout_ms` per role or binding; default 600,000 ms. When the
signal fires, the error is repacked with the role, the milliseconds and the endpoint, instead of
propagating a context-free `fetch failed`. It is also repacked if the abort happens mid-stream, not
only during the initial fetch.

**Explicit truncation.** If the response arrives with `finish_reason: "length"` and empty
`content`, the adapter **fails** instead of silently returning `""`: it means the model exhausted
`max_tokens` while reasoning, before emitting the final content. Any OpenAI-compatible provider
with reasoning output can truncate this way.

### Ollama adapter: forwarded `num_ctx`

The adapter forwards `num_ctx` to Ollama **only if the role declares it** in `params`; otherwise it
lets Ollama apply its own default. Measured on an 8 GB GPU with `ollama ps`: without an explicit
`num_ctx` the footprint rises to 8.5 GB with 43% on CPU; with `num_ctx: 16384` it drops to 8.0 GB
and 25% on CPU; with 262144 it reaches 9.0 GB with 56% on CPU and the router fails with
`fetch failed` while loading the model. The adapter does not invent a default of its own, because
the correct value depends on the hardware.

Ollama also accepts `params.timeout_ms` (default 600,000 ms) and repacks the timeout with the
endpoint.

### Tests

The router suite runs on Node's native test runner: **67 tests, all green**.

```bash
cd rmv.router && node --test
```

It covers profile resolution (field-by-field merge, `profiles: {}`, unknown profile, backward
compatibility with no `profiles:` block), `num_ctx` forwarding, timeout repacking in both adapters,
SSE consumption with chunk splits, and degradation to non-stream. It includes a regression test
guaranteeing the suite does not depend on `profiles.default`: an explicit profile always wins.

---

## External Integrations

| Integration | Env Var(s) | Purpose |
|---|---|---|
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
cd rmv.router && node --test # 67 tests should pass
```

> ⚠️ **Router code requires restarting Claude Code.** The MCP process loads `adapters/` and
> `config.mjs` once, at startup: until it is restarted, `rmv_invoke` keeps running the old code in
> memory. The **config** (`rmv.config/rmv.models.yaml`) *is* re-read on every invocation, so a
> binding or profile change applies instantly.

> ⚠️ **`rmv_health` reports reachability, not working behavior.** It confirms the endpoint responds;
> it does **not** validate binding parameters or real generation times. A short smoke test is no use
> for validating a timeout fix either, because it finishes far below the threshold. The only
> verification that counts is invoking the real adapter with the real binding and a generation
> representative of the use case.

---

## Documentation

| Document | Contents |
|---|---|
| [docs/HARNESS.md](docs/HARNESS.md) | Process document: SDD cycle, phase→agent matrix, DevSecOps gates, multi-LLM routing, memory |
| [docs/IA-Develop-Harness-RMV-status.md](docs/IA-Develop-Harness-RMV-status.md) | The harness **as it is today**: real bindings, provider health, local hardware, active hard rules and open findings |
| [docs/sdd/backlog.md](docs/sdd/backlog.md) | Prioritized backlog + ledger of harness changes |
| [docs/sdd/](docs/sdd/) | Per-slice SDD artifacts (Spec, threat model, Design, Tasks) |

**Work in progress: HRN-15 — harness observability and self-improvement.** It closes the
traceability blind spot: on four occasions delegated agents reported false root causes with high
confidence, and today no trace of those episodes remains in any artifact. It is partitioned into two
slices:

| Slice | Contents | Status |
|---|---|---|
| S01 | Append-only JSONL execution log written by every skill, plus its instrumentation | Spec approved |
| S02 | `rmv-audit` skill (audits the SDD cycle) and `rmv-improve` (audits the harness, proposes but never applies) | Blocked by S01 |

The S01 Spec (9 FR, 7 NFR, 28 AC) and its threat model (19 STRIDE threats) live in
[docs/sdd/hrn-15-observabilidad/](docs/sdd/hrn-15-observabilidad/).

---

## License

MIT
