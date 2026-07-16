// ============================================================================
// ES: Extractor determinista de reglas duras (MUST/NEVER/ALWAYS) de las skills.
//     Recorre .claude/skills/*/SKILL.md, extrae las líneas con prefijo parseable
//     TEXTUALES (sin parafrasear) y genera rmv-hard-rules.json por rol.
//     Es la garantía de que el destilado del registry no pierde los MUSTs:
//     los extrae CÓDIGO, no un LLM.
// EN: Deterministic hard-rule extractor (MUST/NEVER/ALWAYS) for skills.
//     Walks .claude/skills/*/SKILL.md, extracts prefixed lines VERBATIM (no
//     paraphrasing) and emits rmv-hard-rules.json per role. This guarantees the
//     registry distillation never loses MUSTs: CODE extracts them, not an LLM.
//
// Uso / Usage:
//   node tools/rmv-extract-musts.mjs [--skills-dir DIR] [--out FILE]
//   Defaults: skills-dir = .claude/skills ; out = docs/sdd/rmv-hard-rules.json
// ============================================================================
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = resolve(__dirname, "..");

// ES: Prefijos de regla dura reconocidos (case-sensitive, formato de la convención).
// EN: Recognized hard-rule prefixes (case-sensitive, per convention).
const RULE_RE = /^\s*-\s+\*\*(MUST|NEVER|ALWAYS):\*\*\s+(.+)$/;

// ES: Parseo simple de argumentos. EN: Simple arg parsing.
function parseArgs(argv) {
  const args = { skillsDir: join(PROJECT_ROOT, ".claude", "skills"), out: join(PROJECT_ROOT, "docs", "sdd", "rmv-hard-rules.json") };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === "--skills-dir") args.skillsDir = resolve(argv[++i]);
    else if (argv[i] === "--out") args.out = resolve(argv[++i]);
  }
  return args;
}

// ES: Extrae las reglas duras de un SKILL.md, textuales.
// EN: Extract hard rules from a SKILL.md, verbatim.
export function extractRules(markdown) {
  const rules = [];
  for (const line of markdown.split(/\r?\n/)) {
    const m = line.match(RULE_RE);
    if (m) rules.push({ kind: m[1], text: `**${m[1]}:** ${m[2].trim()}` });
  }
  return rules;
}

// ES: Recorre las skills y arma el mapa rol -> reglas.
// EN: Walk skills and build the role -> rules map.
export function buildHardRules(skillsDir) {
  const result = { generated_at: new Date().toISOString(), source: skillsDir, roles: {} };
  if (!existsSync(skillsDir)) throw new Error(`RMV: skills dir not found: ${skillsDir}`);
  for (const entry of readdirSync(skillsDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const skillFile = join(skillsDir, entry.name, "SKILL.md");
    if (!existsSync(skillFile)) continue;
    const rules = extractRules(readFileSync(skillFile, "utf-8"));
    if (rules.length > 0) result.roles[entry.name] = rules;
  }
  return result;
}

// ES: CLI. EN: CLI entry point.
function main() {
  const { skillsDir, out } = parseArgs(process.argv);
  const data = buildHardRules(skillsDir);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(data, null, 2), "utf-8");
  const roleCount = Object.keys(data.roles).length;
  const ruleCount = Object.values(data.roles).reduce((a, r) => a + r.length, 0);
  console.log(`OK -> ${out}  [roles con reglas: ${roleCount}, reglas totales: ${ruleCount}]`);
}

// ES: Solo corre el CLI si se invoca directo (permite importar en tests).
// EN: Run CLI only when invoked directly (importable by tests).
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
