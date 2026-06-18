// ============================================================================
// ES: Valida que cada skill RMV tenga frontmatter correcto y que su
//     model_binding coincida con un rol de rmv.models.yaml (y viceversa).
// EN: Validates each RMV skill has correct frontmatter and that its
//     model_binding matches a role in rmv.models.yaml (and vice versa).
// ============================================================================
import { readFileSync, readdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const skillsDir = resolve(root, ".claude", "skills");
const modelsPath = resolve(root, "rmv.config", "rmv.models.yaml");

// ES: roles declarados en models.yaml (parse simple de "  rmv-xxx:"). EN: roles from models.yaml.
const modelsRaw = readFileSync(modelsPath, "utf-8");
const rolesSection = modelsRaw.split(/^roles:/m)[1] || "";
const declaredRoles = [...rolesSection.matchAll(/^\s{2}(rmv-[a-z-]+):/gm)].map((m) => m[1]);

const required = ["name", "description", "license", "author", "version", "model_binding"];
const errors = [];
const seenBindings = new Set();

for (const dir of readdirSync(skillsDir).filter((d) => d.startsWith("rmv-"))) {
  const file = resolve(skillsDir, dir, "SKILL.md");
  const text = readFileSync(file, "utf-8");
  const fm = text.split("---")[1] || "";

  for (const key of required) {
    if (!new RegExp(`(^|\\n)\\s*${key}:`).test(fm)) {
      errors.push(`${dir}: falta/missing frontmatter "${key}"`);
    }
  }
  // ES: description en una sola línea y con "Trigger". EN: single-line description with "Trigger".
  const desc = (fm.match(/\n\s*description:\s*"(.+)"/) || [])[1] || "";
  if (!desc.includes("Trigger")) errors.push(`${dir}: description sin "Trigger"`);

  const binding = (fm.match(/\n\s*model_binding:\s*(rmv-[a-z-]+)/) || [])[1];
  if (binding) {
    seenBindings.add(binding);
    if (!declaredRoles.includes(binding)) {
      errors.push(`${dir}: model_binding "${binding}" no existe en rmv.models.yaml`);
    }
    if (binding !== dir) errors.push(`${dir}: model_binding "${binding}" != nombre de carpeta`);
  }
}

// ES: cada rol del modelo debe tener su skill. EN: every model role must have a skill.
for (const role of declaredRoles) {
  if (!seenBindings.has(role)) errors.push(`rol "${role}" sin skill correspondiente / role without matching skill`);
}

console.log(`Roles en models.yaml / roles: ${declaredRoles.length}`);
console.log(`Skills con binding / skills with binding: ${seenBindings.size}`);
if (errors.length) {
  console.error("FALLAS / FAILURES:");
  for (const e of errors) console.error("  - " + e);
  process.exit(1);
}
console.log(`OK: ${seenBindings.size} skills válidas y alineadas con los bindings. / ${seenBindings.size} valid skills aligned with bindings.`);
