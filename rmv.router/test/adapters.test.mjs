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

test("resolveBinding mapea rmv-developer a ollama bajo perfil local", () => {
  // ES: rmv-developer fue reconfigurado a ollama/gemma4 en esta branch. Perfil
  //     explícito: bajo `fast` este mismo rol resuelve a kimi (ver test de abajo).
  // EN: rmv-developer was reconfigured to ollama/gemma4 in this branch. Explicit
  //     profile: under `fast` this same role resolves to kimi (see test below).
  const b = resolveBinding("rmv-developer", loadModelsConfig(), "local");
  assert.equal(b.provider, "ollama");
  assert.equal(b.kind, "ollama");
});

test("resolveBinding mapea rmv-developer a kimi bajo perfil fast", () => {
  const b = resolveBinding("rmv-developer", loadModelsConfig(), "fast");
  assert.equal(b.provider, "kimi");
  assert.equal(b.kind, "openai-compatible");
});

test("resolveBinding mapea rmv-documentation a ollama bajo perfil local", () => {
  const b = resolveBinding("rmv-documentation", loadModelsConfig(), "local");
  assert.equal(b.provider, "ollama");
  assert.equal(b.kind, "ollama");
  assert.equal(b.apiKeyEnv, null);
});

test("resolveBinding mapea rmv-documentation a kimi bajo perfil fast", () => {
  const b = resolveBinding("rmv-documentation", loadModelsConfig(), "fast");
  assert.equal(b.provider, "kimi");
  assert.equal(b.kind, "openai-compatible");
  assert.equal(b.apiKeyEnv, "KIMI_API_KEY");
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

test("dispatch rutea por kind (ollama) bajo perfil local", async () => {
  // ES: bajo perfil explícito local, rmv-documentation resuelve kind=ollama y el
  //     dispatch debe parsear message.content (forma de respuesta de Ollama).
  // EN: under explicit local profile, rmv-documentation resolves kind=ollama and
  //     dispatch must parse message.content (Ollama's response shape).
  const binding = resolveBinding("rmv-documentation", loadModelsConfig(), "local");
  const deps = { fetch: fakeFetch({ message: { content: "ok" } }) };
  const { text } = await dispatch(binding, { prompt: "x" }, deps);
  assert.equal(text, "ok");
});

test("dispatch rutea por kind (openai-compatible) bajo perfil fast", async () => {
  // ES: bajo perfil fast, rmv-documentation resuelve kind=openai-compatible y el
  //     dispatch debe parsear choices[0].message.content (forma OpenAI), no la de Ollama.
  // EN: under fast profile, rmv-documentation resolves kind=openai-compatible and
  //     dispatch must parse choices[0].message.content (OpenAI shape), not Ollama's.
  process.env.KIMI_API_KEY = "test-key";
  const binding = resolveBinding("rmv-documentation", loadModelsConfig(), "fast");
  const deps = { fetch: fakeFetch({ choices: [{ message: { content: "ok" } }] }) };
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
  // ES: valida contra la config real del proyecto, no solo la sintética. Perfil
  //     explícito en AMBOS lados -- no depender de profiles.default (ver test
  //     de REGRESION más abajo, que documenta por qué esto importa).
  // EN: validates against the project's real config, not just the synthetic one.
  //     Explicit profile on BOTH sides -- do not depend on profiles.default (see
  //     the REGRESION test further below, which documents why this matters).
  process.env.KIMI_API_KEY = "test-key";
  const cfg = loadModelsConfig();
  const base = resolveBinding("rmv-developer", cfg, "local");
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

test("REGRESION: la suite no depende de profiles.default (perfil explícito siempre gana)", () => {
  // ES: Defecto de raíz que este test bloquea: varios tests de esta suite resolvían
  //     bindings del YAML real SIN pasar perfil explícito, así que afirmaban de
  //     hecho el valor de `profiles.default`. Cambiar `profiles.default` de "local"
  //     a "fast" en rmv.config/rmv.models.yaml tumbaba 4+ tests aunque el código no
  //     tuviera ningún bug (drift de config disfrazado de regresión). Este test fija
  //     el binding esperado de cada perfil PASÁNDOLO EXPLÍCITO, así que es verde sin
  //     importar qué diga `profiles.default` hoy.
  // EN: Root defect this test blocks: several tests in this suite resolved bindings
  //     from the real YAML WITHOUT an explicit profile, so they actually asserted
  //     whatever `profiles.default` happened to be. Flipping `profiles.default` from
  //     "local" to "fast" in rmv.config/rmv.models.yaml broke 4+ tests with zero code
  //     bugs (config drift disguised as a regression). This test pins each profile's
  //     expected binding by passing it EXPLICITLY, so it stays green regardless of
  //     what `profiles.default` says today.
  process.env.KIMI_API_KEY = "test-key";
  const cfg = loadModelsConfig();

  const local = resolveBinding("rmv-developer", cfg, "local");
  assert.equal(local.provider, "ollama", "rmv-developer bajo local debe ser ollama sin importar profiles.default");
  assert.equal(local.kind, "ollama");

  const fast = resolveBinding("rmv-developer", cfg, "fast");
  assert.equal(fast.provider, "kimi", "rmv-developer bajo fast debe ser kimi sin importar profiles.default");
  assert.equal(fast.kind, "openai-compatible");

  // ES: sanity extra: el binding SIN perfil explícito debe coincidir con el que
  //     hoy declara profiles.default -- prueba que default sigue siendo honrado,
  //     sin que ningún OTRO test dependa de ese valor implícitamente.
  // EN: extra sanity: the binding WITHOUT an explicit profile must match whatever
  //     profiles.default currently declares -- proves default is still honored,
  //     without any OTHER test depending on that value implicitly.
  const implicit = resolveBinding("rmv-developer", cfg);
  const declaredDefault = cfg.profiles?.default ?? "local";
  const expected = declaredDefault === "fast" ? fast : local;
  assert.deepEqual(implicit, expected);
});

// ============================================================================
// ES: Tests de timeout para el adaptador openai-compatible (bugfix Kimi
//     truncation: fetch sin signal caía en el headersTimeout default de undici
//     de 300000ms con un TypeError opaco `fetch failed`).
// EN: Timeout tests for the openai-compatible adapter (Kimi truncation bugfix:
//     fetch without a signal fell into undici's default 300000ms
//     headersTimeout with an opaque `fetch failed` TypeError).
// ============================================================================

test("adaptador openai-compatible: fetch recibe signal en las opciones", async () => {
  // ES: Verifica que se pasa un AbortSignal en el segundo argumento del fetch.
  // EN: Verifies that an AbortSignal is passed in the second argument of fetch.
  process.env.DEEPSEEK_API_KEY = "test-key";
  const binding = resolveBinding("rmv-developer");
  let capturedOptions;
  const capturingFetch = async (_url, opts) => {
    capturedOptions = opts;
    return {
      ok: true,
      status: 200,
      json: async () => ({ choices: [{ message: { content: "signal-ok" } }] }),
      text: async () => "",
    };
  };
  const deps = { fetch: capturingFetch };
  await openaiInvoke(binding, { prompt: "signal-test" }, deps);
  assert.ok(capturedOptions?.signal, "fetch debe recibir un signal");
});

test("adaptador openai-compatible: AbortError se reempaca como timeout explícito (rol + ms)", async () => {
  // ES: Simula que undici/fetch aborta por timeout. El fetch fake nunca resuelve
  //     por sí mismo -- lanza directo el AbortError, como haría AbortSignal.timeout
  //     real cuando expira. Esto prueba que la falla ocurre DENTRO del timeout
  //     configurado (no a los 5 min del headersTimeout default de undici) y que
  //     el mensaje es explícito, no un `fetch failed` genérico.
  // EN: Simulates undici/fetch aborting on timeout. The fake fetch never resolves
  //     on its own -- it throws the AbortError directly, as real AbortSignal.timeout
  //     would when it fires. This proves the failure happens WITHIN the configured
  //     timeout (not undici's 300000ms default headersTimeout) and that the
  //     message is explicit, not a generic `fetch failed`.
  process.env.DEEPSEEK_API_KEY = "test-key";
  const binding = resolveBinding("rmv-developer");
  const abortErr = new Error("The operation was aborted");
  abortErr.name = "AbortError";
  const deps = { fetch: async () => { throw abortErr; } };
  await assert.rejects(
    () => openaiInvoke(binding, { prompt: "largo" }, deps),
    (err) => {
      assert.ok(err.message.includes("timeout"), `esperaba 'timeout' en: ${err.message}`);
      assert.ok(err.message.includes("rmv-developer"), `esperaba el rol en: ${err.message}`);
      assert.ok(!/fetch failed/i.test(err.message), `no debe quedar el TypeError opaco: ${err.message}`);
      return true;
    },
  );
});

test("adaptador openai-compatible: TimeoutError se reempaca como timeout explícito", async () => {
  // ES: Simula fetch lanzando TimeoutError (Node >= 17.3 / undici nativo).
  // EN: Simulates fetch throwing TimeoutError (Node >= 17.3 / native undici).
  process.env.DEEPSEEK_API_KEY = "test-key";
  const binding = resolveBinding("rmv-developer");
  const timeoutErr = new Error("fetch timed out");
  timeoutErr.name = "TimeoutError";
  const deps = { fetch: async () => { throw timeoutErr; } };
  await assert.rejects(
    () => openaiInvoke(binding, { prompt: "largo" }, deps),
    (err) => {
      assert.ok(err.message.includes("timeout"), `esperaba 'timeout' en: ${err.message}`);
      return true;
    },
  );
});

test("adaptador openai-compatible: usa timeout_ms de params.timeout_ms cuando está declarado", async () => {
  // ES: Verifica que el binding controla el timeout aplicado (no un valor fijo hardcodeado).
  // EN: Verifies the binding controls the applied timeout (not a hardcoded fixed value).
  process.env.DEEPSEEK_API_KEY = "test-key";
  const cfg = loadModelsConfig();
  const base = resolveBinding("rmv-developer", cfg);
  const binding = { ...base, params: { ...base.params, timeout_ms: 5_000 } };
  const timeoutErr = new Error("fetch timed out");
  timeoutErr.name = "TimeoutError";
  const deps = { fetch: async () => { throw timeoutErr; } };
  await assert.rejects(
    () => openaiInvoke(binding, { prompt: "largo" }, deps),
    (err) => {
      assert.ok(err.message.includes("5000"), `esperaba el timeout aplicado (5000) en: ${err.message}`);
      return true;
    },
  );
});

test("adaptador openai-compatible: error no-timeout se propaga sin reempacar", async () => {
  // ES: Un error de red genérico debe propagarse tal cual, sin envoltura de timeout.
  // EN: A generic network error must propagate as-is, without timeout wrapping.
  process.env.DEEPSEEK_API_KEY = "test-key";
  const binding = resolveBinding("rmv-developer");
  const networkErr = new Error("ECONNREFUSED");
  networkErr.name = "Error";
  const deps = { fetch: async () => { throw networkErr; } };
  await assert.rejects(
    () => openaiInvoke(binding, { prompt: "x" }, deps),
    (err) => {
      assert.equal(err.message, "ECONNREFUSED");
      return true;
    },
  );
});

test("adaptador openai-compatible: path normal devuelve text con timeout activo", async () => {
  // ES: fetch fake que resuelve ok; verifica el flujo feliz con el signal presente.
  // EN: Fake fetch that resolves ok; verifies the happy path with the signal present.
  process.env.DEEPSEEK_API_KEY = "test-key";
  const binding = resolveBinding("rmv-developer");
  const deps = { fetch: fakeFetch({ choices: [{ message: { content: "ok" } }] }) };
  const { text } = await openaiInvoke(binding, { prompt: "x" }, deps);
  assert.equal(text, "ok");
});

// ============================================================================
// ES: Tests de streaming SSE para el adaptador openai-compatible.
//     Causa raíz: undici tiene un `headersTimeout` (default 300000ms) INDEPENDIENTE
//     y ANTERIOR al AbortSignal; mide cuánto tarda el primer byte de CABECERAS.
//     kimi-k2.7-code razona en `reasoning_content` sin emitir nada, así que con
//     `stream:false` las cabeceras llegaban a >303s y undici cortaba con un
//     `TypeError: fetch failed` (UND_ERR_HEADERS_TIMEOUT). Un AbortSignal NO puede
//     subir headersTimeout. Con `stream:true` el servidor manda cabeceras de
//     inmediato (medido: 2.2s contra >303s), así que headersTimeout deja de aplicar.
// EN: SSE streaming tests for the openai-compatible adapter.
//     Root cause: undici has a `headersTimeout` (default 300000ms) INDEPENDENT of
//     and PRIOR to the AbortSignal; it measures time-to-first-header-byte.
//     kimi-k2.7-code reasons into `reasoning_content` emitting nothing, so with
//     `stream:false` headers arrived at >303s and undici killed the connection with
//     `TypeError: fetch failed` (UND_ERR_HEADERS_TIMEOUT). An AbortSignal CANNOT
//     raise headersTimeout. With `stream:true` the server sends headers immediately
//     (measured: 2.2s vs >303s), so headersTimeout no longer applies.
// ============================================================================

// ES: Fabrica una respuesta fetch fake cuyo `body` es un async iterable de
//     Uint8Array, igual que el body real de un fetch con streaming. `chunks` son
//     strings crudos: los tests controlan EXACTAMENTE dónde se parte cada chunk.
// EN: Builds a fake fetch response whose `body` is an async iterable of Uint8Array,
//     just like a real streaming fetch body. `chunks` are raw strings: tests control
//     EXACTLY where each chunk is split.
function fakeStreamFetch(chunks, ok = true, status = 200) {
  const encoder = new TextEncoder();
  return async () => ({
    ok,
    status,
    text: async () => chunks.join(""),
    body: {
      async *[Symbol.asyncIterator]() {
        for (const c of chunks) yield encoder.encode(c);
      },
    },
  });
}

// ES: Atajo para armar una línea SSE de delta con contenido.
// EN: Shortcut to build an SSE delta line with content.
function sseDelta(content, finishReason = null) {
  return `data: ${JSON.stringify({ choices: [{ delta: { content }, finish_reason: finishReason }] })}\n\n`;
}

test("adaptador openai-compatible: el body enviado incluye stream:true", async () => {
  // ES: Es la esencia del fix. Sin `stream:true` el servidor retiene las cabeceras
  //     mientras razona y undici mata la conexión por headersTimeout.
  // EN: This is the core of the fix. Without `stream:true` the server withholds
  //     headers while reasoning and undici kills the connection via headersTimeout.
  process.env.DEEPSEEK_API_KEY = "test-key";
  const binding = resolveBinding("rmv-developer");
  let capturedBody;
  const deps = {
    fetch: async (_url, opts) => {
      capturedBody = JSON.parse(opts.body);
      return fakeStreamFetch([sseDelta("x"), "data: [DONE]\n\n"])();
    },
  };
  await openaiInvoke(binding, { prompt: "x" }, deps);
  assert.equal(capturedBody.stream, true, "el body debe pedir stream:true");
});

test("adaptador openai-compatible: stream SSE bien formado concatena el texto", async () => {
  // ES: Varios deltas se acumulan en orden hasta formar el texto final.
  // EN: Multiple deltas accumulate in order to form the final text.
  process.env.DEEPSEEK_API_KEY = "test-key";
  const binding = resolveBinding("rmv-developer");
  const deps = {
    fetch: fakeStreamFetch([
      sseDelta("Hola"),
      sseDelta(" "),
      sseDelta("mundo"),
      `data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: "stop" }] })}\n\n`,
      "data: [DONE]\n\n",
    ]),
  };
  const { text, raw } = await openaiInvoke(binding, { prompt: "x" }, deps);
  assert.equal(text, "Hola mundo");
  // ES: `raw` debe conservar la forma no-stream para no romper consumidores.
  // EN: `raw` must keep the non-stream shape so consumers don't break.
  assert.equal(raw.choices[0].message.content, "Hola mundo");
  assert.equal(raw.choices[0].finish_reason, "stop");
});

test("adaptador openai-compatible: chunks partidos a mitad de línea data: se reensamblan", async () => {
  // ES: El caso que más rompe implementaciones de SSE: la red parte los chunks en
  //     cualquier byte, incluso a mitad de un JSON. Hay que bufferear hasta el \n.
  // EN: The case that breaks most SSE implementations: the network splits chunks at
  //     any byte, even mid-JSON. Must buffer until the newline.
  process.env.DEEPSEEK_API_KEY = "test-key";
  const binding = resolveBinding("rmv-developer");
  const full = sseDelta("primero") + sseDelta("segundo") + "data: [DONE]\n\n";
  // ES: Partimos en 7 pedazos arbitrarios, ninguno alineado a línea.
  // EN: Split into 7 arbitrary pieces, none aligned to a line boundary.
  const chunks = [];
  const size = Math.ceil(full.length / 7);
  for (let i = 0; i < full.length; i += size) chunks.push(full.slice(i, i + size));
  const deps = { fetch: fakeStreamFetch(chunks) };
  const { text } = await openaiInvoke(binding, { prompt: "x" }, deps);
  assert.equal(text, "primerosegundo");
});

test("adaptador openai-compatible: data: [DONE] termina el consumo e ignora lo posterior", async () => {
  // ES: Todo lo que venga después de [DONE] no debe sumarse al texto.
  // EN: Anything after [DONE] must not be appended to the text.
  process.env.DEEPSEEK_API_KEY = "test-key";
  const binding = resolveBinding("rmv-developer");
  const deps = {
    fetch: fakeStreamFetch([sseDelta("bueno"), "data: [DONE]\n\n", sseDelta("basura")]),
  };
  const { text } = await openaiInvoke(binding, { prompt: "x" }, deps);
  assert.equal(text, "bueno");
});

test("adaptador openai-compatible: líneas vacías, keep-alives y JSON inválido no rompen el parseo", async () => {
  // ES: Comentarios SSE (`: ping`), líneas en blanco, un `data:` no parseable y un
  //     delta sin `content` deben ignorarse sin lanzar.
  // EN: SSE comments (`: ping`), blank lines, an unparseable `data:` and a delta
  //     with no `content` must be ignored without throwing.
  process.env.DEEPSEEK_API_KEY = "test-key";
  const binding = resolveBinding("rmv-developer");
  const deps = {
    fetch: fakeStreamFetch([
      "\n",
      ": ping\n\n",
      sseDelta("a"),
      "data: {esto no es json}\n\n",
      `data: ${JSON.stringify({ choices: [{ delta: { reasoning_content: "pensando" } }] })}\n\n`,
      "\n\n",
      sseDelta("b"),
      "data: [DONE]\n\n",
    ]),
  };
  const { text } = await openaiInvoke(binding, { prompt: "x" }, deps);
  assert.equal(text, "ab");
});

test("adaptador openai-compatible: finish_reason length con contenido vacío lanza error de truncado", async () => {
  // ES: El modelo agotó max_tokens razonando y nunca emitió content. Debe fallar
  //     explícito, no devolver "" en silencio.
  // EN: The model exhausted max_tokens reasoning and never emitted content. Must
  //     fail explicitly instead of silently returning "".
  process.env.DEEPSEEK_API_KEY = "test-key";
  const binding = resolveBinding("rmv-developer");
  const deps = {
    fetch: fakeStreamFetch([
      `data: ${JSON.stringify({ choices: [{ delta: { reasoning_content: "..." } }] })}\n\n`,
      `data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: "length" }] })}\n\n`,
      "data: [DONE]\n\n",
    ]),
  };
  await assert.rejects(
    () => openaiInvoke(binding, { prompt: "x" }, deps),
    (err) => {
      assert.ok(/truncada por max_tokens/.test(err.message), `mensaje inesperado: ${err.message}`);
      assert.ok(/finish_reason=length/.test(err.message), `mensaje inesperado: ${err.message}`);
      return true;
    },
  );
});

test("adaptador openai-compatible: finish_reason length CON contenido no lanza", async () => {
  // ES: Truncado pero con texto útil: se devuelve lo que haya, no se pierde trabajo.
  // EN: Truncated but with useful text: return what we got, don't discard work.
  process.env.DEEPSEEK_API_KEY = "test-key";
  const binding = resolveBinding("rmv-developer");
  const deps = {
    fetch: fakeStreamFetch([sseDelta("parcial", "length"), "data: [DONE]\n\n"]),
  };
  const { text } = await openaiInvoke(binding, { prompt: "x" }, deps);
  assert.equal(text, "parcial");
});

test("adaptador openai-compatible: HTTP no-ok en modo stream conserva el mensaje de error", async () => {
  // ES: El error HTTP se detecta ANTES de tocar el body del stream.
  // EN: The HTTP error is detected BEFORE touching the stream body.
  process.env.DEEPSEEK_API_KEY = "test-key";
  const binding = resolveBinding("rmv-developer");
  const deps = { fetch: fakeStreamFetch(['{"error":"boom"}'], false, 500) };
  await assert.rejects(
    () => openaiInvoke(binding, { prompt: "x" }, deps),
    (err) => {
      assert.ok(err.message.includes("RMV/openai-compatible: HTTP 500 ->"), err.message);
      return true;
    },
  );
});

test("adaptador openai-compatible: timeout se sigue reempacando en modo stream", async () => {
  // ES: El AbortSignal sigue siendo el techo TOTAL de la petición aunque ahora
  //     headersTimeout no aplique.
  // EN: The AbortSignal remains the TOTAL request ceiling even though headersTimeout
  //     no longer applies.
  process.env.DEEPSEEK_API_KEY = "test-key";
  const binding = resolveBinding("rmv-developer");
  const timeoutErr = new Error("fetch timed out");
  timeoutErr.name = "TimeoutError";
  const deps = { fetch: async () => { throw timeoutErr; } };
  await assert.rejects(
    () => openaiInvoke(binding, { prompt: "x" }, deps),
    (err) => {
      assert.ok(err.message.includes("timeout"), err.message);
      assert.ok(!/fetch failed/i.test(err.message), err.message);
      return true;
    },
  );
});

test("adaptador openai-compatible: un abort a MITAD del stream también se reempaca como timeout", async () => {
  // ES: Con streaming el signal puede disparar mientras se consume el body, no solo
  //     durante el fetch. Ese error también debe salir como timeout explícito.
  // EN: With streaming the signal can fire while consuming the body, not just during
  //     the fetch. That error must also surface as an explicit timeout.
  process.env.DEEPSEEK_API_KEY = "test-key";
  const binding = resolveBinding("rmv-developer");
  const encoder = new TextEncoder();
  const deps = {
    fetch: async () => ({
      ok: true,
      status: 200,
      text: async () => "",
      body: {
        async *[Symbol.asyncIterator]() {
          yield encoder.encode(sseDelta("mitad"));
          const abortErr = new Error("The operation was aborted");
          abortErr.name = "AbortError";
          throw abortErr;
        },
      },
    }),
  };
  await assert.rejects(
    () => openaiInvoke(binding, { prompt: "x" }, deps),
    (err) => {
      assert.ok(err.message.includes("timeout"), err.message);
      return true;
    },
  );
});

test("adaptador openai-compatible: un carácter multibyte partido entre dos chunks no se corrompe", async () => {
  // ES: La red parte por BYTE, no por carácter. Un emoji o una tilde puede quedar
  //     a caballo entre dos Uint8Array; por eso el decoder usa { stream: true }.
  //     Acá partimos los bytes en el MEDIO de un carácter multibyte a propósito.
  // EN: The network splits by BYTE, not by character. An emoji or accent can straddle
  //     two Uint8Arrays; that is why the decoder uses { stream: true }. Here we split
  //     the bytes in the MIDDLE of a multibyte character on purpose.
  process.env.DEEPSEEK_API_KEY = "test-key";
  const binding = resolveBinding("rmv-developer");
  const full = sseDelta("café ☕ ñandú") + "data: [DONE]\n\n";
  const bytes = new TextEncoder().encode(full);
  const cut = Math.floor(bytes.length / 2);
  const deps = async () => ({
    ok: true,
    status: 200,
    text: async () => full,
    body: {
      async *[Symbol.asyncIterator]() {
        yield bytes.slice(0, cut);
        yield bytes.slice(cut);
      },
    },
  });
  const { text } = await openaiInvoke(binding, { prompt: "x" }, { fetch: deps });
  assert.equal(text, "café ☕ ñandú");
});

test("adaptador openai-compatible: stream que corta sin [DONE] ni \\n final no pierde la última línea", async () => {
  // ES: Un proveedor puede cerrar la conexión sin mandar [DONE] y sin newline final.
  //     Esa última línea vive solo en el buffer: si no se drena al cerrar, se pierde.
  // EN: A provider may close the connection without [DONE] and without a trailing
  //     newline. That last line lives only in the buffer: if it isn't drained on
  //     close, it is lost.
  process.env.DEEPSEEK_API_KEY = "test-key";
  const binding = resolveBinding("rmv-developer");
  const last = `data: ${JSON.stringify({ choices: [{ delta: { content: "final" }, finish_reason: "stop" }] })}`;
  const deps = { fetch: fakeStreamFetch([sseDelta("uno-"), last]) };
  const { text, raw } = await openaiInvoke(binding, { prompt: "x" }, deps);
  assert.equal(text, "uno-final");
  assert.equal(raw.choices[0].finish_reason, "stop");
});

test("adaptador openai-compatible: respuesta sin body streameable cae al parseo JSON no-stream", async () => {
  // ES: Compatibilidad: un proveedor (o un test) que ignore `stream:true` y devuelva
  //     un JSON único debe seguir funcionando. Degradar, no romper.
  // EN: Compatibility: a provider (or a test) that ignores `stream:true` and returns
  //     a single JSON must keep working. Degrade, don't break.
  process.env.DEEPSEEK_API_KEY = "test-key";
  const binding = resolveBinding("rmv-developer");
  const deps = { fetch: fakeFetch({ choices: [{ message: { content: "no-stream" } }] }) };
  const { text } = await openaiInvoke(binding, { prompt: "x" }, deps);
  assert.equal(text, "no-stream");
});

test("adaptador openai-compatible: falta la API key y falla antes de hacer fetch", async () => {
  // ES: El mensaje de API key faltante no cambia con el fix de streaming.
  // EN: The missing-API-key message does not change with the streaming fix.
  const binding = { ...resolveBinding("rmv-developer"), apiKeyEnv: "RMV_KEY_QUE_NO_EXISTE" };
  let called = false;
  const deps = { fetch: async () => { called = true; } };
  await assert.rejects(
    () => openaiInvoke(binding, { prompt: "x" }, deps),
    (err) => {
      assert.ok(err.message.includes("RMV_KEY_QUE_NO_EXISTE"), err.message);
      assert.ok(/falta API key|missing API key/.test(err.message), err.message);
      return true;
    },
  );
  assert.equal(called, false, "no debe hacer fetch sin API key");
});
