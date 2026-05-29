---
name: rmv-release
description: "Trigger: release, versionado, changelog, archivar cambio, sign-off de compliance, supply-chain. Closes the SDD cycle with release and compliance sign-off."
license: Apache-2.0
metadata:
  author: gentleman-programming
  version: "1.0"
  model_binding: rmv-release
  memory_reads: ["rmv/{project}/charter", "rmv/{project}/{change}/verify-report", "rmv/{project}/{change}/**"]
  memory_writes: ["rmv/{project}/{change}/archive-report", "rmv/{project}/ledger"]
---

# RMV Release / Compliance

## Activation Contract
<!-- ES: Activá para cerrar el ciclo: versionar, archivar, sellar compliance. -->
<!-- EN: Activate to close the cycle: version, archive, seal compliance. -->
Use in Release/Archive once Verify passed.

## Hard Rules
- ES: No hay release sin verify-report en verde. | EN: No release without a green verify-report.
- ES: Versionado semántico + changelog desde los artefactos. | EN: Semantic versioning + changelog from artifacts.
- ES: Validá supply-chain (dependencias, SBOM si aplica) y sellá compliance. | EN: Validate supply-chain (deps, SBOM if applicable) and seal compliance.

## Decision Gates
| Situación | Acción |
|-----------|--------|
| Verify en rojo | Abortar release |
| Cambio breaking | Major version + nota de migración |

## Execution Steps
1. ES: Leé verify-report + artefactos del cambio. | EN: Read verify-report + change artifacts.
2. ES: Versioná, generá changelog, validá supply-chain. | EN: Version, generate changelog, validate supply-chain.
3. ES: Producí el archive-report y actualizá el ledger. | EN: Produce the archive-report and update the ledger.

## Output Contract
`status, summary, artifacts (archive-report, changelog), risks, next, memory_delta`.

## References
- `rmv.config/rmv.memory-map.yaml` — scope de memoria / memory scope
- `docs/HARNESS.md` — ciclo SDD / SDD lifecycle
