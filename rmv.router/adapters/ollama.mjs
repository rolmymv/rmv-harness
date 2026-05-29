// ============================================================================
// ES: Adaptador para Ollama local (endpoint /api/chat). No requiere API key.
// EN: Adapter for local Ollama (/api/chat endpoint). No API key required.
// ============================================================================

// ES: Invoca el modelo local. `deps.fetch` inyectable para tests.
// EN: Invoke the local model. `deps.fetch` injectable for tests.
export async function invoke(binding, { system, prompt }, deps = {}) {
  const fetchFn = deps.fetch || globalThis.fetch;

  const messages = [];
  if (system) messages.push({ role: "system", content: system });
  messages.push({ role: "user", content: prompt });

  const res = await fetchFn(binding.endpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      model: binding.model,
      messages,
      stream: false, // ES: respuesta completa, no streaming / EN: full response, no streaming
      options: { temperature: binding.params.temperature ?? 0.2 },
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`RMV/ollama: HTTP ${res.status} -> ${body}`);
  }
  const data = await res.json();
  // ES: Ollama devuelve message.content. EN: Ollama returns message.content.
  return { text: data.message?.content ?? "", raw: data };
}
