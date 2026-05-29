// ============================================================================
// ES: Adaptador para Ollama local (endpoint /api/chat). No requiere API key.
// EN: Adapter for local Ollama (/api/chat endpoint). No API key required.
// ============================================================================

// ES: Invoca el modelo local. `deps.fetch` inyectable para tests.
// EN: Invoke the local model. `deps.fetch` injectable for tests.
export async function invoke(binding, { system, prompt }, deps = {}) {
  const fetchFn = deps.fetch || globalThis.fetch;

  // ES: Timeout configurable en ms; default 10 min para modelos locales grandes.
  // EN: Configurable timeout in ms; default 10 min for large local models.
  const ms = binding.params?.timeout_ms ?? 600_000;

  const messages = [];
  if (system) messages.push({ role: "system", content: system });
  messages.push({ role: "user", content: prompt });

  let res;
  try {
    res = await fetchFn(
      binding.endpoint,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          model: binding.model,
          messages,
          stream: false, // ES: respuesta completa, no streaming / EN: full response, no streaming
          options: { temperature: binding.params?.temperature ?? 0.2 },
        }),
        // ES: AbortSignal.timeout cancela el fetch si Ollama tarda más de `ms`.
        // EN: AbortSignal.timeout cancels the fetch if Ollama takes longer than `ms`.
        signal: AbortSignal.timeout(ms),
      },
    );
  } catch (err) {
    // ES: AbortError (Node < 17.3) o TimeoutError (Node >= 17.3) indican que el signal disparó.
    // EN: AbortError (Node < 17.3) or TimeoutError (Node >= 17.3) mean the signal fired.
    if (err.name === "AbortError" || err.name === "TimeoutError") {
      throw new Error(
        `RMV/ollama: timeout tras ${ms}ms en ${binding.endpoint}`,
      );
    }
    throw err;
  }

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`RMV/ollama: HTTP ${res.status} -> ${body}`);
  }
  const data = await res.json();
  // ES: Ollama devuelve message.content. EN: Ollama returns message.content.
  return { text: data.message?.content ?? "", raw: data };
}
