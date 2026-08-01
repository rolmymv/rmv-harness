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

  // ES: options base; solo lleva temperature siempre presente.
  // EN: base options; always carries temperature.
  const options = { temperature: binding.params?.temperature ?? 0.2 };
  // ES: num_ctx SOLO se reenvía si viene declarado en params. Medido en esta
  //     máquina (GPU 8GB) con `ollama ps`: sin num_ctx explícito Ollama usa su
  //     default de servicio (hoy 131072) -> huella 8.5GB / 43% CPU; con
  //     num_ctx:16384 -> 8.0GB / 25% CPU; con 262144 (default anterior del
  //     servicio) -> 9.0GB / 56% CPU y el router fallaba con `fetch failed`
  //     al cargar. No inventamos un default acá: si el rol no lo declara,
  //     dejamos que Ollama decida el suyo.
  // EN: num_ctx is ONLY forwarded if declared in params. Measured on this
  //     machine (8GB GPU) via `ollama ps`: without explicit num_ctx Ollama
  //     uses its service default (currently 131072) -> 8.5GB footprint / 43%
  //     CPU; with num_ctx:16384 -> 8.0GB / 25% CPU; with 262144 (previous
  //     service default) -> 9.0GB / 56% CPU and the router failed with
  //     `fetch failed` on load. We do not invent a default here: if the role
  //     omits it, Ollama's own default applies.
  if (binding.params?.num_ctx !== undefined) {
    options.num_ctx = binding.params.num_ctx;
  }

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
          options,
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
