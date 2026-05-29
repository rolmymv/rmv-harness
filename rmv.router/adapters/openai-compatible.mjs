// ============================================================================
// ES: Adaptador genérico OpenAI-compatible. Sirve para DeepSeek y cualquier
//     proveedor que exponga /chat/completions con Bearer token.
// EN: Generic OpenAI-compatible adapter. Works for DeepSeek and any provider
//     exposing /chat/completions with a Bearer token.
// ============================================================================

// ES: Invoca el modelo. `deps.fetch` inyectable para tests.
// EN: Invoke the model. `deps.fetch` injectable for tests.
export async function invoke(binding, { system, prompt }, deps = {}) {
  const fetchFn = deps.fetch || globalThis.fetch;
  const apiKey = binding.apiKeyEnv ? process.env[binding.apiKeyEnv] : null;
  if (binding.apiKeyEnv && !apiKey) {
    throw new Error(`RMV/openai-compatible: falta API key en / missing API key in ${binding.apiKeyEnv}`);
  }

  const messages = [];
  if (system) messages.push({ role: "system", content: system });
  messages.push({ role: "user", content: prompt });

  const headers = { "content-type": "application/json" };
  if (apiKey) headers["authorization"] = `Bearer ${apiKey}`;

  const res = await fetchFn(binding.endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model: binding.model,
      messages,
      temperature: binding.params.temperature ?? 0.2,
      max_tokens: binding.params.max_tokens ?? 4096,
      stream: false,
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`RMV/openai-compatible: HTTP ${res.status} -> ${body}`);
  }
  const data = await res.json();
  // ES: Texto en choices[0].message.content. EN: Text at choices[0].message.content.
  return { text: data.choices?.[0]?.message?.content ?? "", raw: data };
}
