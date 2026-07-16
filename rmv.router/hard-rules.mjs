// ============================================================================
// ES: Carga y composición de hard rules por rol (módulo PURO, sin efectos:
//     importable por server.mjs y por los tests sin arrancar el MCP).
//     Las reglas las genera tools/rmv-extract-musts.mjs de forma determinista.
// EN: Per-role hard-rule loading/composition (PURE module, no side effects:
//     importable by server.mjs and tests without starting the MCP).
//     Rules are generated deterministically by tools/rmv-extract-musts.mjs.
// ============================================================================
import { readFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

// ES: Rutas candidatas del JSON de reglas, en orden de prioridad:
//     (1) env explícita, (2) el PROYECTO desde donde corre el proceso (cwd) —
//     cubre el router instalado en el global sirviendo a un proyecto—, (3) junto
//     al router (repo del harness). Una sola ruta relativa al router fallaba
//     silenciosamente en el entorno instalado (~/.claude/rmv/ no tiene docs/sdd/).
// EN: Candidate rule-JSON paths, in priority order: (1) explicit env, (2) the
//     PROJECT the process runs from (cwd) — covers a globally-installed router
//     serving a project —, (3) next to the router (harness repo). A single
//     router-relative path failed silently in the installed environment.
export function hardRulesCandidates(env = process.env, cwd = process.cwd()) {
  const candidates = [];
  if (env.RMV_HARD_RULES_PATH) candidates.push(resolve(env.RMV_HARD_RULES_PATH));
  candidates.push(resolve(cwd, "docs", "sdd", "rmv-hard-rules.json"));
  candidates.push(resolve(__dirname, "..", "docs", "sdd", "rmv-hard-rules.json"));
  return candidates;
}

// ES: Carga el primer JSON existente y válido de la cadena; null si ninguno
//     (rmv_invoke degrada PERO reporta, ver server.mjs — nunca en silencio).
// EN: Load the first existing valid JSON in the chain; null when none
//     (rmv_invoke degrades BUT reports — never silently).
export function loadHardRules(paths = hardRulesCandidates()) {
  const list = Array.isArray(paths) ? paths : [paths];
  for (const p of list) {
    if (!existsSync(p)) continue;
    try { return JSON.parse(readFileSync(p, "utf-8")); } catch { /* siguiente / next */ }
  }
  return null;
}

// ES: Compone el bloque de reglas duras del rol para anteponer al prompt.
// EN: Build the role's hard-rules block to prepend to the prompt.
export function hardRulesBlock(role, rulesDoc) {
  const rules = rulesDoc?.roles?.[role];
  if (!rules || rules.length === 0) return "";
  return `# HARD RULES (${role})\n${rules.map((r) => `- ${r.text}`).join("\n")}\n\n`;
}
