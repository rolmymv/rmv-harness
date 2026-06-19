// ============================================================================
// ES: Valida la plantilla GCP SIN gastar en cloud: `terraform validate` (no
//     `apply`) + secret-scan del IaC. Si terraform no está → not-executable.
// EN: Validates the GCP template WITHOUT cloud cost: `terraform validate` (no
//     `apply`) + IaC secret-scan. If terraform is absent → not-executable.
// ============================================================================
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");

function terraformAvailable() {
  try { execFileSync("terraform", ["--version"], { cwd: root, stdio: "ignore" }); return true; }
  catch { return false; }
}

// ----------------------------------------------------------------------------
// ES: S1/S2/S3/S4 — siempre corren (no dependen de terraform).
// EN: S1/S2/S3/S4 — always run (no terraform dependency).
// ----------------------------------------------------------------------------
test("S1: main.tf no contiene secretos literales", () => {
  const tf = readFileSync(path.join(root, "main.tf"), "utf8");
  assert.ok(!/secret_data\s*=\s*"/.test(tf), "no debe haber secret_data literal");
  assert.ok(tf.includes("secret_environment_variables"), "secreto por referencia");
});

test("S2: usa service account dedicada y rol mínimo (no owner/editor)", () => {
  const tf = readFileSync(path.join(root, "main.tf"), "utf8");
  assert.ok(tf.includes("google_service_account"), "SA dedicada");
  assert.ok(tf.includes("roles/secretmanager.secretAccessor"), "rol mínimo");
  assert.ok(!/roles\/(owner|editor)/.test(tf), "no usa roles amplios");
});

test("S3: Firestore nativo (cifrado en reposo por default)", () => {
  const tf = readFileSync(path.join(root, "main.tf"), "utf8");
  assert.ok(tf.includes("FIRESTORE_NATIVE"), "Firestore nativo");
});

test("S4: límite de instancias presente", () => {
  const tf = readFileSync(path.join(root, "main.tf"), "utf8");
  assert.ok(tf.includes("max_instance_count"), "límite anti-runaway");
});

// ----------------------------------------------------------------------------
// ES: Q2 — terraform validate. Condicional. EN: Q2 — terraform validate. Conditional.
// ----------------------------------------------------------------------------
test("Q2: terraform validate pasa (o not-executable)", { skip: !terraformAvailable() ? "terraform no instalado → not-executable" : false }, () => {
  execFileSync("terraform", ["init", "-backend=false"], { cwd: root, stdio: "ignore" });
  const out = execFileSync("terraform", ["validate", "-json"], { cwd: root, encoding: "utf8" });
  assert.ok(JSON.parse(out).valid === true, "la configuración es válida");
});
