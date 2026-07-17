// ============================================================================
// ES: Tests de adaptadores y resolución de bindings con `fetch` mockeado.
//     No hacen llamadas reales a ningún proveedor.
// EN: Adapter + binding-resolution tests with a mocked `fetch`.
//     No real calls to any provider.
// ============================================================================
import { test } from "node:test";
import assert from "node:assert/strict";

import { resolveBinding, loadModelsConfig } from "../config.mjs";
import { dispatch } from "../adapters/index.mjs";
import { invoke as anthropicInvoke } from "../adapters/anthropic.mjs";
import { invoke as ollamaInvoke } from "../adapters/ollama.mjs";
import { invoke as openaiInvoke } from "../adapters/openai-compatible.mjs";

// ES: helper para fabricar una respuesta fetch fake. EN: helper to build a fake fetch response.
function fakeFetch(jsonBody, ok = true, status = 200) {
  return async () => ({
    ok,
    status,
    json: async () => jsonBody,
    text: async () => JSON.stringify(jsonBody),
  });
}

test("resolveBinding mapea rmv-developer a ollama", () => {
  // ES: rmv-developer fue reconfigurado a ollama/gemma4 en esta branch.
  // EN: rmv-developer was reconfigured to ollama/gemma4 in this branch.
  const b = resolveBinding("rmv-developer");
  assert.equal(b.provider, "ollama");
  assert.equal(b.kind, "ollama");
});

test("resolveBinding mapea rmv-documentation a ollama", () => {
  const b = resolveBinding("rmv-documentation");
  assert.equal(b.provider, "ollama");
  assert.equal(b.kind, "ollama");
  assert.equal(b.apiKeyEnv, null);
});

test("resolveBinding lanza error con rol desconocido", () => {
  assert.throws(() => resolveBinding("rmv-noexiste"));
});

test("adaptador anthropic parsea content[].text", async () => {
  process.env.ANTHROPIC_API_KEY = "test-key";
  const binding = resolveBinding("rmv-orchestrator");
  const deps = { fetch: fakeFetch({ content: [{ type: "text", text: "hola mundo" }] }) };
  const { text } = await anthropicInvoke(binding, { prompt: "hi" }, deps);
  assert.equal(text, "hola mundo");
});

test("adaptador anthropic falla sin API key", async () => {
  delete process.env.ANTHROPIC_API_KEY;
  const binding = resolveBinding("rmv-orchestrator");
  await assert.rejects(() => anthropicInvoke(binding, { prompt: "hi" }, { fetch: fakeFetch({}) }));
});

test("adaptador ollama parsea message.content", async () => {
  const binding = resolveBinding("rmv-documentation");
  const deps = { fetch: fakeFetch({ message: { content: "doc generado" } }) };
  const { text } = await ollamaInvoke(binding, { prompt: "doc" }, deps);
  assert.equal(text, "doc generado");
});

test("adaptador openai-compatible parsea choices[0].message.content", async () => {
  process.env.DEEPSEEK_API_KEY = "test-key";
  const binding = resolveBinding("rmv-developer");
  const deps = { fetch: fakeFetch({ choices: [{ message: { content: "codigo" } }] }) };
  const { text } = await openaiInvoke(binding, { prompt: "code" }, deps);
  assert.equal(text, "codigo");
});

test("dispatch rutea por kind (ollama)", async () => {
  const binding = resolveBinding("rmv-documentation");
  const deps = { fetch: fakeFetch({ message: { content: "ok" } }) };
  const { text } = await dispatch(binding, { prompt: "x" }, deps);
  assert.equal(text, "ok");
});

test("adaptador propaga error HTTP no-ok", async () => {
  process.env.DEEPSEEK_API_KEY = "test-key";
  const binding = resolveBinding("rmv-developer");
  const deps = { fetch: fakeFetch({ error: "boom" }, false, 500) };
  await assert.rejects(() => openaiInvoke(binding, { prompt: "x" }, deps));
});

test("loadModelsConfig expone 20 roles", () => {
  // ES: 18 base + rmv-debugging (HRN, PR #10) + rmv-wireframe (HRN-13, reemplaza rmv-figma) = 20.
  // EN: 18 base + rmv-debugging + rmv-wireframe (replaces rmv-figma) = 20.
  const cfg = loadModelsConfig();
  assert.equal(Object.keys(cfg.roles).length, 20);
});

test("rmv-judgment-day es executor con jueces en modelos distintos", () => {
  // ES: dual-blind: executor + judge_a/judge_b en providers distintos (independencia real).
  // EN: dual-blind: executor + judge_a/judge_b on different providers (real independence).
  const cfg = loadModelsConfig();
  const jd = cfg.roles["rmv-judgment-day"];
  assert.equal(resolveBinding("rmv-judgment-day").executionMode, "executor");
  assert.ok(jd.judges?.judge_a && jd.judges?.judge_b, "debe declarar judge_a y judge_b");
  assert.notEqual(jd.judges.judge_a.provider, jd.judges.judge_b.provider, "jueces deben usar providers distintos");
});

// ============================================================================
// ES: Tests de execution_mode: distingue roles llm-pure (ruteables por rmv_invoke)
//     de executors (Agent tool nativo). Guardarraíl del despacho multi-LLM.
// EN: execution_mode tests: separates llm-pure roles (routable via rmv_invoke)
//     from executors (native Agent tool). Guardrail for multi-LLM dispatch.
// ============================================================================

test("resolveBinding expone execution_mode llm-pure para rmv-developer", () => {
  const b = resolveBinding("rmv-developer");
  assert.equal(b.executionMode, "llm-pure");
});

test("resolveBinding marca rmv-wireframe como executor", () => {
  const b = resolveBinding("rmv-wireframe");
  assert.equal(b.executionMode, "executor");
});

test("resolveBinding marca rmv-vcs, rmv-uat, rmv-orchestrator como executor", () => {
  for (const role of ["rmv-vcs", "rmv-uat", "rmv-orchestrator"]) {
    assert.equal(resolveBinding(role).executionMode, "executor", `${role} debe ser executor`);
  }
});

test("execution_mode default es llm-pure cuando el rol lo omite", () => {
  // ES: config sintética sin execution_mode -> default llm-pure. EN: synthetic config -> default.
  const cfg = {
    defaults: { provider: "claude", model: "m" },
    providers: { claude: { endpoint: "e", api_key_env: "K", kind: "anthropic" } },
    roles: { "rmv-x": { provider: "claude" } },
  };
  assert.equal(resolveBinding("rmv-x", cfg).executionMode, "llm-pure");
});

test("todos los llm-pure de la config real NO son executor", () => {
  // ES: sanity: los 14 roles llm-pure declarados no deben resolverse como executor.
  // EN: sanity: the 14 declared llm-pure roles must not resolve as executor.
  const llmPure = [
    "rmv-backlog", "rmv-requirements", "rmv-architect", "rmv-cloud-architect",
    "rmv-security", "rmv-developer", "rmv-testing", "rmv-qa", "rmv-devops",
    "rmv-code-review", "rmv-documentation", "rmv-release", "rmv-uxui", "rmv-data",
  ];
  for (const role of llmPure) {
    assert.equal(resolveBinding(role).executionMode, "llm-pure", `${role} debe ser llm-pure`);
  }
});

// ============================================================================
// ES: Tests de timeout para el adaptador ollama.
// EN: Timeout tests for the ollama adapter.
// ============================================================================

test("adaptador ollama: path normal devuelve text", async () => {
  // ES: fetch fake que resuelve ok; verifica el flujo feliz con timeout activo.
  // EN: Fake fetch that resolves ok; verifies the happy path with timeout active.
  const binding = resolveBinding("rmv-documentation");
  const deps = { fetch: fakeFetch({ message: { content: "respuesta ok" } }) };
  const { text } = await ollamaInvoke(binding, { prompt: "hola" }, deps);
  assert.equal(text, "respuesta ok");
});

test("adaptador ollama: AbortError se reempaca como timeout", async () => {
  // ES: Simula que undici/fetch aborta por timeout (Node < 17.3 lanza AbortError).
  // EN: Simulates undici/fetch aborting on timeout (Node < 17.3 throws AbortError).
  const binding = resolveBinding("rmv-documentation");
  const abortErr = new Error("The operation was aborted");
  abortErr.name = "AbortError";
  const deps = { fetch: async () => { throw abortErr; } };
  await assert.rejects(
    () => ollamaInvoke(binding, { prompt: "largo" }, deps),
    (err) => {
      assert.ok(err.message.includes("timeout"), `esperaba 'timeout' en: ${err.message}`);
      return true;
    },
  );
});

test("adaptador ollama: TimeoutError se reempaca como timeout", async () => {
  // ES: Simula que fetch lanza TimeoutError (Node >= 17.3 / undici nativo).
  // EN: Simulates fetch throwing TimeoutError (Node >= 17.3 / native undici).
  const binding = resolveBinding("rmv-documentation");
  const timeoutErr = new Error("fetch timed out");
  timeoutErr.name = "TimeoutError";
  const deps = { fetch: async () => { throw timeoutErr; } };
  await assert.rejects(
    () => ollamaInvoke(binding, { prompt: "largo" }, deps),
    (err) => {
      assert.ok(err.message.includes("timeout"), `esperaba 'timeout' en: ${err.message}`);
      return true;
    },
  );
});

test("adaptador ollama: fetch recibe signal en las opciones", async () => {
  // ES: Verifica que se pasa un AbortSignal en el segundo argumento del fetch.
  // EN: Verifies that an AbortSignal is passed in the second argument of fetch.
  const binding = resolveBinding("rmv-documentation");
  let capturedOptions;
  const capturingFetch = async (_url, opts) => {
    capturedOptions = opts;
    return {
      ok: true,
      status: 200,
      json: async () => ({ message: { content: "signal-ok" } }),
      text: async () => "",
    };
  };
  const deps = { fetch: capturingFetch };
  await ollamaInvoke(binding, { prompt: "signal-test" }, deps);
  assert.ok(capturedOptions?.signal, "fetch debe recibir un signal");
});

test("adaptador ollama: error no-timeout se propaga sin reempacar", async () => {
  // ES: Un error de red genérico debe propagarse tal cual, sin envoltura de timeout.
  // EN: A generic network error must propagate as-is, without timeout wrapping.
  const binding = resolveBinding("rmv-documentation");
  const networkErr = new Error("ECONNREFUSED");
  networkErr.name = "Error";
  const deps = { fetch: async () => { throw networkErr; } };
  await assert.rejects(
    () => ollamaInvoke(binding, { prompt: "x" }, deps),
    (err) => {
      assert.equal(err.message, "ECONNREFUSED");
      return true;
    },
  );
});
