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

test("resolveBinding mapea rmv-developer a deepseek (openai-compatible)", () => {
  const b = resolveBinding("rmv-developer");
  assert.equal(b.provider, "deepseek");
  assert.equal(b.kind, "openai-compatible");
  assert.equal(b.model, "deepseek-chat");
  assert.equal(b.apiKeyEnv, "DEEPSEEK_API_KEY");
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

test("loadModelsConfig expone 14 roles", () => {
  const cfg = loadModelsConfig();
  assert.equal(Object.keys(cfg.roles).length, 14);
});
