// ============================================================================
// ES: Adaptador para Claude (API de Anthropic, esquema Messages).
// EN: Adapter for Claude (Anthropic API, Messages schema).
// ============================================================================

// ES: Invoca el modelo. `deps.fetch` es inyectable para testear con mock.
// EN: Invoke the model. `deps.fetch` is injectable to test with a mock.
export async function invoke(binding, { system, prompt }, deps = {}) {
  const fetchFn = deps.fetch || globalThis.fetch;
  const apiKey = binding.apiKeyEnv ? process.env[binding.apiKeyEnv] : null;
  if (!apiKey) {
    throw new Error(`RMV/anthropic: falta API key en / missing API key in ${binding.apiKeyEnv}`);
  }

  const res = await fetchFn(binding.endpoint, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: binding.model,
      max_tokens: binding.params.max_tokens ?? 4096,
      temperature: binding.params.temperature ?? 0.2,
      system: system || undefined,
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`RMV/anthropic: HTTP ${res.status} -> ${body}`);
  }
  const data = await res.json();
  // ES: El texto vive en content[].text (bloques type=text).
  // EN: Text lives in content[].text (type=text blocks).
  const text = (data.content || [])
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("");
  return { text, raw: data };
}
