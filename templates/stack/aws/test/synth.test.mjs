// ============================================================================
// ES: Valida la plantilla AWS SIN gastar en cloud: corre `cdk synth` (no `deploy`)
//     y verifica que no haya secretos literales ni políticas "*". Si cdk no está
//     instalado → not-executable (no finge pase), como rmv-uat.
// EN: Validates the AWS template WITHOUT cloud cost: runs `cdk synth` (no `deploy`)
//     and checks for no literal secrets nor "*" policies. If cdk is absent →
//     not-executable (never fakes a pass), like rmv-uat.
// ============================================================================
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");

function cdkAvailable() {
  try { execFileSync("npx", ["--no-install", "cdk", "--version"], { cwd: root, stdio: "ignore" }); return true; }
  catch { return false; }
}

// ----------------------------------------------------------------------------
// ES: S1/S2 — secret-scan + anti-"*" sobre el IaC. Estos corren SIEMPRE (no
//     dependen de cdk). EN: S1/S2 — secret-scan + anti-"*" over the IaC. Always run.
// ----------------------------------------------------------------------------
test("S1: el IaC no contiene secretos literales", () => {
  const iac = readFileSync(path.join(root, "lib", "api-stack.ts"), "utf8");
  // ES: el secreto se crea por referencia (new sm.Secret), nunca con un valor / EN: secret by reference, never a value
  assert.ok(!/secretStringValue|['"][A-Za-z0-9/+]{24,}['"]/.test(iac), "no debe haber valor de secreto literal");
  assert.ok(iac.includes("new sm.Secret("), "el secreto se crea por referencia");
});

test("S2: el IaC usa grant* y no políticas comodín", () => {
  const iac = readFileSync(path.join(root, "lib", "api-stack.ts"), "utf8");
  assert.ok(iac.includes("grantReadWriteData") || iac.includes("grantRead"), "usa grant* específico");
  // ES: política comodín real = actions/resources ['*'] o AnyPrincipal, NO imports ni comentarios.
  // EN: real wildcard policy = actions/resources ['*'] or AnyPrincipal, NOT imports nor comments.
  assert.ok(!/(actions|resources)\s*:\s*\[\s*['"]\*['"]/.test(iac), "no usa actions/resources comodín");
  assert.ok(!iac.includes("AnyPrincipal"), "no usa AnyPrincipal");
});

test("S3: la tabla está cifrada en reposo", () => {
  const iac = readFileSync(path.join(root, "lib", "api-stack.ts"), "utf8");
  assert.ok(iac.includes("TableEncryptionV2"), "cifrado en reposo activo");
});

// ----------------------------------------------------------------------------
// ES: Q1 — cdk synth. Condicional a que cdk exista. EN: Q1 — cdk synth. Conditional.
// ----------------------------------------------------------------------------
test("Q1: cdk synth produce template válido (o not-executable)", { skip: !cdkAvailable() ? "cdk no instalado → not-executable" : false }, () => {
  const out = execFileSync("npx", ["--no-install", "cdk", "synth"], { cwd: root, encoding: "utf8" });
  assert.ok(out.includes("AWS::Lambda::Function"), "el template incluye la Lambda");
});
