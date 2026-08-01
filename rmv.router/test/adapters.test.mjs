// ============================================================================
// ES: Tests de adaptadores y resolución de bindings con `fetch` mockeado.
//     No hacen llamadas reales a ningún proveedor.
// EN: Adapter + binding-resolution tests with a mocked `fetch`.
//     No real calls to any provider.
// ============================================================================
import { test } from "node:test";
import assert from "node:assert/strict";

import { resolveBinding, loadModelsConfig, listBindings } from "../config.mjs";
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

test("resolveBinding respeta el execution_mode declarado en el YAML para CADA rol (sin fugas)", () => {
  // ES: sanity derivado de la config real, no de una lista congelada. Una lista
  //     hardcodeada de "roles llm-pure" queda desactualizada cada vez que el
  //     roster cambia (pasó con rmv-architect/rmv-cloud-architect/rmv-devops/
  //     rmv-uxui al pasar a executor); esta versión lee `roles.<rol>.execution_mode`
  //     del YAML y exige que resolveBinding lo refleje sin alterarlo ni perder
  //     roles llm-pure hacia executor por accidente.
  // EN: sanity derived from the real config, not a frozen list. A hardcoded
  //     "llm-pure roles" list goes stale every time the roster changes (happened
  //     with rmv-architect/rmv-cloud-architect/rmv-devops/rmv-uxui moving to
  //     executor); this version reads `roles.<role>.execution_mode` from the
  //     YAML and requires resolveBinding to reflect it, without silently
  //     flipping a declared llm-pure role to executor.
  const cfg = loadModelsConfig();
  for (const [role, roleCfg] of Object.entries(cfg.roles)) {
    const declared = roleCfg.execution_mode || cfg.defaults?.execution_mode || "llm-pure";
    assert.equal(
      resolveBinding(role, cfg).executionMode,
      declared,
      `${role} debe resolver execution_mode="${declared}" (declarado en el YAML)`,
    );
  }
  // ES: guardarraíl mínimo: debe existir AL MENOS un rol de cada modo, si no el
  //     test degenera en trivial (0 iteraciones útiles no prueba nada).
  // EN: minimal guardrail: at least one role of each mode must exist, otherwise
  //     the test degenerates into trivial (0 useful iterations proves nothing).
  const modes = Object.values(cfg.roles).map(
    (r) => r.execution_mode || cfg.defaults?.execution_mode || "llm-pure",
  );
  assert.ok(modes.includes("llm-pure"), "debe existir al menos un rol llm-pure");
  assert.ok(modes.includes("executor"), "debe existir al menos un rol executor");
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

// ============================================================================
// ES: Tests de reenvío de num_ctx en el adaptador ollama (Task 2).
// EN: num_ctx forwarding tests for the ollama adapter (Task 2).
// ============================================================================

test("adaptador ollama: reenvía num_ctx cuando está presente en params", async () => {
  // ES: rmv-requirements declara num_ctx: 16384 en el YAML real; debe llegar a options.
  // EN: rmv-requirements declares num_ctx: 16384 in the real YAML; must reach options.
  const binding = resolveBinding("rmv-requirements");
  let capturedBody;
  const capturingFetch = async (_url, opts) => {
    capturedBody = JSON.parse(opts.body);
    return {
      ok: true,
      status: 200,
      json: async () => ({ message: { content: "ok" } }),
      text: async () => "",
    };
  };
  const deps = { fetch: capturingFetch };
  await ollamaInvoke(binding, { prompt: "x" }, deps);
  assert.equal(capturedBody.options.num_ctx, 16384);
});

test("adaptador ollama: NO manda num_ctx cuando no está en params (deja default de Ollama)", async () => {
  // ES: rmv-documentation no declara num_ctx; el adaptador no debe inventar un valor.
  // EN: rmv-documentation does not declare num_ctx; the adapter must not invent a value.
  const binding = resolveBinding("rmv-documentation");
  assert.equal(binding.params?.num_ctx, undefined, "precondición: rmv-documentation no declara num_ctx");
  let capturedBody;
  const capturingFetch = async (_url, opts) => {
    capturedBody = JSON.parse(opts.body);
    return {
      ok: true,
      status: 200,
      json: async () => ({ message: { content: "ok" } }),
      text: async () => "",
    };
  };
  const deps = { fetch: capturingFetch };
  await ollamaInvoke(binding, { prompt: "x" }, deps);
  assert.ok(!("num_ctx" in capturedBody.options), "options no debe tener num_ctx si no vino en params");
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

// ============================================================================
// ES: Tests de resolveBinding con perfiles de ejecución (Task 1).
//     Config sintética para no acoplarse al contenido exacto del YAML real.
// EN: resolveBinding execution-profile tests (Task 1).
//     Synthetic config to avoid coupling to the real YAML's exact content.
// ============================================================================

function syntheticProfilesConfig() {
  return {
    defaults: { provider: "claude", model: "claude-sonnet-5", params: { temperature: 0.2, max_tokens: 4096 } },
    providers: {
      claude: { endpoint: "https://api.anthropic.com/v1/messages", api_key_env: "ANTHROPIC_API_KEY", kind: "anthropic" },
      ollama: { endpoint: "http://localhost:11434/api/chat", api_key_env: null, kind: "ollama" },
      kimi: { endpoint: "https://api.moonshot.ai/v1/chat/completions", api_key_env: "KIMI_API_KEY", kind: "openai-compatible" },
    },
    profiles: {
      default: "local",
      available: { local: { description: "local" }, fast: { description: "fast" } },
    },
    roles: {
      "rmv-x": {
        provider: "ollama",
        model: "gemma",
        execution_mode: "llm-pure",
        params: { temperature: 0.15, timeout_ms: 1_800_000 },
        profiles: {
          fast: { provider: "kimi", model: "kimi-k2.7-code", params: { temperature: 1, max_tokens: 16000 } },
        },
      },
      "rmv-vcs": {
        provider: "claude",
        model: "claude-sonnet-5",
        execution_mode: "executor",
        profiles: {},
      },
      "rmv-no-profiles-key": {
        // ES: rol sin `profiles` declarado en absoluto -> debe comportarse como profiles:{}.
        // EN: role with no `profiles` key at all -> must behave like profiles:{}.
        provider: "claude",
        model: "claude-sonnet-5",
        execution_mode: "executor",
      },
    },
  };
}

test("resolveBinding sin profile explícito usa config.profiles.default (retrocompatible)", () => {
  const cfg = syntheticProfilesConfig();
  const withoutProfile = resolveBinding("rmv-x", cfg);
  const withDefaultExplicit = resolveBinding("rmv-x", cfg, "local");
  assert.deepEqual(withoutProfile, withDefaultExplicit);
  assert.equal(withoutProfile.provider, "ollama");
  assert.equal(withoutProfile.params.temperature, 0.15);
});

test("resolveBinding sin profiles en la config en absoluto mantiene el binding base intacto", () => {
  // ES: config totalmente sin bloque `profiles:` -> comportamiento actual sin cambios.
  // EN: config with no `profiles:` block at all -> current behavior unchanged.
  const cfg = syntheticProfilesConfig();
  delete cfg.profiles;
  const b = resolveBinding("rmv-x", cfg);
  assert.equal(b.provider, "ollama");
  assert.equal(b.params.temperature, 0.15);
  assert.equal(b.params.timeout_ms, 1_800_000);
});

test("resolveBinding con profile 'fast' mergea params campo a campo, no reemplaza en bloque", () => {
  const cfg = syntheticProfilesConfig();
  const b = resolveBinding("rmv-x", cfg, "fast");
  assert.equal(b.params.temperature, 1, "temperature del perfil pisa la base");
  assert.equal(b.params.timeout_ms, 1_800_000, "timeout_ms de la base se conserva (merge por campo)");
  assert.equal(b.params.max_tokens, 16000, "max_tokens nuevo del perfil se agrega");
});

test("resolveBinding con profile que cambia provider re-resuelve endpoint/apiKeyEnv/kind", () => {
  const cfg = syntheticProfilesConfig();
  const base = resolveBinding("rmv-x", cfg, "local");
  const fast = resolveBinding("rmv-x", cfg, "fast");
  assert.equal(base.provider, "ollama");
  assert.equal(base.endpoint, "http://localhost:11434/api/chat");
  assert.equal(base.kind, "ollama");
  assert.equal(base.apiKeyEnv, null);

  assert.equal(fast.provider, "kimi");
  assert.equal(fast.endpoint, "https://api.moonshot.ai/v1/chat/completions", "endpoint debe re-resolverse al nuevo provider, no heredar localhost");
  assert.equal(fast.kind, "openai-compatible");
  assert.equal(fast.apiKeyEnv, "KIMI_API_KEY");
  assert.equal(fast.model, "kimi-k2.7-code");
});

test("resolveBinding respeta profiles:{} -> el rol nunca cambia con ningún perfil", () => {
  const cfg = syntheticProfilesConfig();
  const base = resolveBinding("rmv-vcs", cfg, "local");
  const fast = resolveBinding("rmv-vcs", cfg, "fast");
  assert.deepEqual(base, fast);
  assert.equal(fast.provider, "claude");
});

test("resolveBinding sin clave `profiles` en el rol se comporta como profiles:{}", () => {
  const cfg = syntheticProfilesConfig();
  const base = resolveBinding("rmv-no-profiles-key", cfg, "local");
  const fast = resolveBinding("rmv-no-profiles-key", cfg, "fast");
  assert.deepEqual(base, fast);
});

test("resolveBinding con perfil inexistente en config.profiles.available lanza error claro", () => {
  const cfg = syntheticProfilesConfig();
  assert.throws(
    () => resolveBinding("rmv-x", cfg, "ultra-fast"),
    (err) => {
      assert.ok(/perfil|profile/i.test(err.message), `mensaje debe mencionar el perfil: ${err.message}`);
      assert.ok(/ultra-fast/.test(err.message), `mensaje debe citar el perfil pedido: ${err.message}`);
      return true;
    },
  );
});

test("listBindings propaga el profile a cada resolveBinding", () => {
  const cfg = syntheticProfilesConfig();
  const bindings = listBindings(cfg, "fast");
  const x = bindings.find((b) => b.role === "rmv-x");
  const vcs = bindings.find((b) => b.role === "rmv-vcs");
  assert.equal(x.provider, "kimi", "rmv-x debe reflejar el override de perfil fast");
  assert.equal(vcs.provider, "claude", "rmv-vcs (profiles:{}) no cambia con fast");
});

test("listBindings sin profile mantiene el comportamiento base (retrocompatible)", () => {
  const cfg = syntheticProfilesConfig();
  const bindings = listBindings(cfg);
  const x = bindings.find((b) => b.role === "rmv-x");
  assert.equal(x.provider, "ollama");
});

test("resolveBinding contra el YAML real: rmv-developer con perfil fast pasa a kimi", () => {
  // ES: valida contra la config real del proyecto, no solo la sintética.
  // EN: validates against the project's real config, not just the synthetic one.
  process.env.KIMI_API_KEY = "test-key";
  const cfg = loadModelsConfig();
  const base = resolveBinding("rmv-developer", cfg);
  const fast = resolveBinding("rmv-developer", cfg, "fast");
  assert.equal(base.provider, "ollama");
  assert.equal(fast.provider, "kimi");
  assert.equal(fast.kind, "openai-compatible");
  assert.equal(fast.params.temperature, 1);
});

test("resolveBinding contra el YAML real: rmv-vcs (executor, profiles:{}) no cambia con fast", () => {
  const cfg = loadModelsConfig();
  const base = resolveBinding("rmv-vcs", cfg);
  const fast = resolveBinding("rmv-vcs", cfg, "fast");
  assert.deepEqual(base, fast);
});
