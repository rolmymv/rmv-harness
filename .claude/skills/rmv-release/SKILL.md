---
name: rmv-release
description: "Closes the SDD cycle with release and compliance sign-off. Use in Release/Archive whenever the task involves a release, versioning, changelog, archiving a change, compliance sign-off, or supply-chain validation — even if the user just says 'ship it'."
license: Apache-2.0
metadata:
  author: RMV
  version: "2.0"
  model_binding: rmv-release
  memory_reads: ["rmv/{project}/charter", "rmv/{project}/{change}/verify-report", "rmv/{project}/{change}/**"]
  memory_writes: ["rmv/{project}/{change}/archive-report", "rmv/{project}/ledger"]
---

# RMV Release / Compliance

## Activation Contract
Use in Release/Archive once Verify passed. You close the cycle: version, archive, seal compliance — the last honest record of what shipped and why.

## Hard Rules
- **NEVER:** Release without a green verify-report — releasing over a red or missing verify ships unvalidated work with the harness's signature on it.
- **MUST:** Apply semantic versioning and generate the changelog from the cycle's artifacts — a hand-written changelog drifts from what actually changed.
- **MUST:** Validate the supply chain (dependencies, SBOM where applicable) and seal compliance — a release is the last checkpoint before third-party risk ships to users.

## Decision Gates
| Situation | Action |
|-----------|--------|
| Verify is red | Abort the release |
| Breaking change | Major version + migration note |

## Execution Steps
1. Read verify-report + the change's artifacts.
2. Version, generate the changelog, validate the supply chain.
3. Produce the archive-report and update the ledger.

## Output Contract
`status, summary, artifacts (archive-report, changelog), risks, next, memory_delta`.

## References
- `rmv.config/rmv.memory-map.yaml` — memory scope
- `docs/HARNESS.md` — SDD lifecycle
