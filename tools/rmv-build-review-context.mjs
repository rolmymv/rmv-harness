// ============================================================================
// ES: Armador determinista del contexto para rmv-code-review / rmv-judgment-day.
//     Ensambla charter + spec/design + apply-verify más reciente del slice +
//     diff real de git en un único bloque de texto, SIN juicio editorial: no
//     resume, no selecciona qué mostrar, no interpreta. El orquestador invoca
//     este script y pasa su salida TAL CUAL como `context` a rmv_invoke — así
//     deja de ser quien decide qué ve el revisor, cerrando el sesgo de
//     selección de contexto (ver memoria rmv-router-dual-copy-deploy y el
//     incidente de auto-verificación en ERNEST).
// EN: Deterministic context builder for rmv-code-review / rmv-judgment-day.
//     Assembles charter + spec/design + the slice's latest apply-verify + the
//     real git diff into one text block, with NO editorial judgment: it does
//     not summarize, select what to show, or interpret. The orchestrator runs
//     this script and passes its output AS-IS as `context` to rmv_invoke — so
//     it stops being the one deciding what the reviewer sees, closing the
//     context-selection bias (see the ERNEST self-verification incident).
//
// Uso / Usage:
//   node tools/rmv-build-review-context.mjs --sdd-dir DIR --slice SLICE [--base-ref REF] [--head-ref REF] [--paths glob...]
//   Defaults: base-ref = HEAD~1 ; head-ref = HEAD (diff del último commit / diff of the last commit)
//
// ES: `--slice` es el fragmento que aparece en el nombre de archivo del SDD
//     (ej. "e5-s6b"), no un ID de engram — el harness ya usa ese patrón en
//     docs/sdd/NN-tipo-slice-descripcion.md.
// EN: `--slice` is the fragment that appears in the SDD filename
//     (e.g. "e5-s6b"), not an engram ID — the harness already uses that
//     pattern in docs/sdd/NN-type-slice-description.md.
// ============================================================================
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";

// ES: Parseo simple de argumentos, sin dependencias. EN: Simple arg parsing, no deps.
function parseArgs(argv) {
  const args = { sddDir: null, slice: null, baseRef: "HEAD~1", headRef: "HEAD", paths: [] };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--sdd-dir") args.sddDir = resolve(argv[++i]);
    else if (a === "--slice") args.slice = argv[++i];
    else if (a === "--base-ref") args.baseRef = argv[++i];
    else if (a === "--head-ref") args.headRef = argv[++i];
    else if (a === "--paths") { while (argv[i + 1] && !argv[i + 1].startsWith("--")) args.paths.push(argv[++i]); }
  }
  if (!args.sddDir || !args.slice) {
    throw new Error("RMV: --sdd-dir y --slice son obligatorios / --sdd-dir and --slice are required");
  }
  return args;
}

// ES: Encuentra el artefacto más reciente de un tipo para un slice dado, por
//     convención de nombre docs/sdd/NN-tipo-slice-....md (NN ordena versión).
// EN: Finds the latest artifact of a given type for a slice, following the
//     docs/sdd/NN-type-slice-....md naming convention (NN orders version).
function findLatestArtifact(sddDir, slice, type) {
  if (!existsSync(sddDir)) throw new Error(`RMV: sdd dir not found: ${sddDir}`);
  // ES: El slice debe matchear como TOKEN completo entre guiones (ej. "e5-s6b"),
  //     nunca como substring libre — si no, un slice corto ("e6") hace match
  //     falso con cualquier archivo de otro slice del mismo epic ("e6-s4e").
  //     Esto fue verificado reproduciendo el falso match contra ERNEST real.
  // EN: The slice must match as a FULL token between hyphens (e.g. "e5-s6b"),
  //     never as a free substring — otherwise a short slice ("e6") false-
  //     matches any file from a different slice of the same epic ("e6-s4e").
  //     Verified by reproducing the false match against real ERNEST data.
  const sliceRe = new RegExp(`(^|-)${slice.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(-|\\.)`);
  const matches = readdirSync(sddDir)
    .filter((f) => f.endsWith(".md"))
    .filter((f) => f.includes(`-${type}-`) && sliceRe.test(f.toLowerCase()))
    .sort(); // ES: prefijo NN- ordena cronológicamente / EN: NN- prefix sorts chronologically
  return matches.length ? matches[matches.length - 1] : null;
}

function readArtifact(sddDir, filename) {
  return filename ? readFileSync(join(sddDir, filename), "utf-8") : null;
}

// ES: Diff real de git; nunca un resumen. Falla ruidoso si git no está
//     disponible — no hay fallback silencioso a "sin diff".
// EN: Real git diff; never a summary. Fails loud if git is unavailable — no
//     silent fallback to "no diff".
function getGitDiff(baseRef, headRef, paths) {
  const args = ["diff", `${baseRef}..${headRef}`, "--", ...(paths.length ? paths : ["."])];
  return execFileSync("git", args, { encoding: "utf-8", maxBuffer: 1024 * 1024 * 20 });
}

// ES: Ensambla el bloque final con secciones fijas, en orden fijo. Ningún
//     campo se omite por criterio propio: si un artefacto no existe, se
//     declara ausente en vez de saltarlo en silencio.
// EN: Assembles the final block with fixed sections, fixed order. No field
//     is dropped by editorial choice: a missing artifact is declared absent
//     instead of silently skipped.
export function buildReviewContext({ sddDir, slice, baseRef, headRef, paths }) {
  const charterFile = readdirSync(sddDir).find((f) => f.includes("charter"));
  const specFile = findLatestArtifact(sddDir, slice, "spec");
  const designFile = findLatestArtifact(sddDir, slice, "design");
  const applyFile = findLatestArtifact(sddDir, slice, "apply-verify");
  const diff = getGitDiff(baseRef, headRef, paths);

  const section = (title, content) => `# ${title}\n${content ?? "(ausente / absent)"}\n`;

  return [
    section("CHARTER", readArtifact(sddDir, charterFile)),
    section(`SPEC (${specFile ?? "not found"})`, readArtifact(sddDir, specFile)),
    section(`DESIGN (${designFile ?? "not found"})`, readArtifact(sddDir, designFile)),
    section(`APPLY-VERIFY (${applyFile ?? "not found"})`, readArtifact(sddDir, applyFile)),
    section(`DIFF (${baseRef}..${headRef})`, diff),
  ].join("\n---\n\n");
}

function main() {
  const { sddDir, slice, baseRef, headRef, paths } = parseArgs(process.argv);
  process.stdout.write(buildReviewContext({ sddDir, slice, baseRef, headRef, paths }));
}

// ES: Solo corre el CLI si se invoca directo (permite importar en tests).
// EN: Run CLI only when invoked directly (importable by tests).
import { fileURLToPath } from "node:url";
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
