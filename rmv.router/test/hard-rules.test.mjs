// ============================================================================
// ES: Tests de la cadena de hard rules: extracción determinista (textual, sin
//     parafraseo), formato de la convención, e inyección en rmv_invoke.
//     Garantizan que el destilado de MUSTs es MECANISMO, no fe.
// EN: Hard-rules chain tests: deterministic extraction (verbatim, no
//     paraphrasing), convention format, and rmv_invoke injection.
//     They guarantee MUST distillation is a MECHANISM, not faith.
// ============================================================================
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";

import { extractRules, buildHardRules } from "../../tools/rmv-extract-musts.mjs";
import { loadHardRules, hardRulesBlock, hardRulesCandidates } from "../hard-rules.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = resolve(__dirname, "..", "..");
const SKILLS_DIR = join(PROJECT_ROOT, ".claude", "skills");
const RULES_JSON = join(PROJECT_ROOT, "docs", "sdd", "rmv-hard-rules.json");

test("extractRules reconoce MUST/NEVER/ALWAYS y conserva el texto TEXTUAL", () => {
  const md = [
    "- **MUST:** Rule one — because reasons.",
    "- **NEVER:** Rule two — dangerous otherwise.",
    "- **ALWAYS:** Rule three — keeps trace.",
    "- Regular bullet without prefix.",
    "Some prose MUST not match here.",
  ].join("\n");
  const rules = extractRules(md);
  assert.equal(rules.length, 3);
  assert.equal(rules[0].kind, "MUST");
  assert.equal(rules[0].text, "**MUST:** Rule one — because reasons.");
  assert.equal(rules[1].kind, "NEVER");
  assert.equal(rules[2].kind, "ALWAYS");
});

test("extractRules NO matchea prefijos fuera del formato de la convención", () => {
  const md = [
    "- MUST: sin negritas no cuenta",
    "- **must:** minúsculas no cuentan",
    "  texto **MUST:** en medio de línea no cuenta",
  ].join("\n");
  assert.equal(extractRules(md).length, 0);
});

test("buildHardRules recorre las skills del proyecto y encuentra las de rmv-architect", () => {
  const data = buildHardRules(SKILLS_DIR);
  assert.ok(data.roles["rmv-architect"], "rmv-architect debe tener hard rules");
  assert.ok(data.roles["rmv-architect"].length >= 5, "el piloto declara 5 reglas");
});

test("cada regla del JSON generado existe TEXTUAL en su SKILL.md (sin parafraseo)", () => {
  // ES: la garantía anti-lossy: lo persistido debe ser idéntico a la fuente.
  // EN: anti-lossy guarantee: persisted text must be identical to the source.
  if (!existsSync(RULES_JSON)) {
    assert.fail(`falta ${RULES_JSON}; corré tools/rmv-extract-musts.mjs`);
  }
  const data = JSON.parse(readFileSync(RULES_JSON, "utf-8"));
  for (const [role, rules] of Object.entries(data.roles)) {
    const skill = readFileSync(join(SKILLS_DIR, role, "SKILL.md"), "utf-8");
    for (const r of rules) {
      assert.ok(skill.includes(r.text), `regla de ${role} no textual: ${r.text.slice(0, 60)}...`);
    }
  }
});

test("hardRulesBlock compone el bloque para el prompt del rol", () => {
  const doc = { roles: { "rmv-x": [{ kind: "MUST", text: "**MUST:** Do X — why." }] } };
  const block = hardRulesBlock("rmv-x", doc);
  assert.ok(block.startsWith("# HARD RULES (rmv-x)"));
  assert.ok(block.includes("**MUST:** Do X — why."));
});

test("hardRulesBlock devuelve vacío para rol sin reglas o doc nulo (degrada sin romper)", () => {
  assert.equal(hardRulesBlock("rmv-nope", { roles: {} }), "");
  assert.equal(hardRulesBlock("rmv-nope", null), "");
});

test("loadHardRules devuelve null si el archivo no existe (no rompe rmv_invoke)", () => {
  assert.equal(loadHardRules("/ruta/inexistente/rules.json"), null);
});

test("hardRulesCandidates prioriza env > cwd del proyecto > junto al router", () => {
  // ES: cubre el bug del entorno instalado: el router en el global debe encontrar
  //     las reglas del PROYECTO desde el que corre (cwd), no solo junto a sí mismo.
  // EN: covers the installed-environment bug: a globally-installed router must find
  //     the PROJECT's rules via cwd, not only next to itself.
  const withEnv = hardRulesCandidates({ RMV_HARD_RULES_PATH: "/x/rules.json" }, "/proj");
  assert.equal(withEnv.length, 3);
  assert.ok(withEnv[0].endsWith("rules.json"), "env primero");
  assert.ok(withEnv[1].includes("proj"), "cwd del proyecto segundo");

  const noEnv = hardRulesCandidates({}, "/proj");
  assert.equal(noEnv.length, 2);
  assert.ok(noEnv[0].includes("proj"), "sin env: cwd del proyecto primero");
});

test("loadHardRules usa el PRIMER candidato existente de la cadena", () => {
  // ES: el JSON real del proyecto existe → la cadena con un inexistente delante lo encuentra.
  // EN: real project JSON exists → the chain finds it after a missing candidate.
  const chain = ["/no/existe/rules.json", RULES_JSON];
  const data = loadHardRules(chain);
  assert.ok(data?.roles, "debe cargar el JSON real del proyecto");
});
