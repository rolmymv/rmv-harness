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

  // ES: Timeout configurable en ms; default 600s. Medido contra el endpoint real
  //     de Kimi: generación legítima de 226.5s en 200 OK; sin signal, el fetch
  //     de Node cae en el headersTimeout default de undici (300000ms) y falla
  //     con un TypeError `fetch failed` opaco, indistinguible de un error de red.
  // EN: Configurable timeout in ms; default 600s. Measured against the real Kimi
  //     endpoint: legit 226.5s generation returning 200 OK; without a signal,
  //     Node's fetch falls into undici's default headersTimeout (300000ms) and
  //     fails with an opaque `fetch failed` TypeError, indistinguishable from a
  //     network error.
  const ms = binding.params?.timeout_ms ?? 600_000;

  let res;
  try {
    res = await fetchFn(binding.endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: binding.model,
        messages,
        temperature: binding.params.temperature ?? 0.2,
        max_tokens: binding.params.max_tokens ?? 4096,
        stream: false,
      }),
      // ES: AbortSignal.timeout cancela el fetch si el proveedor tarda más de `ms`.
      // EN: AbortSignal.timeout cancels the fetch if the provider takes longer than `ms`.
      signal: AbortSignal.timeout(ms),
    });
  } catch (err) {
    // ES: AbortError (Node < 17.3) o TimeoutError (Node >= 17.3) indican que el signal disparó.
    // EN: AbortError (Node < 17.3) or TimeoutError (Node >= 17.3) mean the signal fired.
    if (err.name === "AbortError" || err.name === "TimeoutError") {
      throw new Error(
        `RMV/openai-compatible: timeout tras ${ms}ms para el rol ${binding.role ?? binding.model} en ${binding.endpoint}`,
      );
    }
    throw err;
  }

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`RMV/openai-compatible: HTTP ${res.status} -> ${body}`);
  }
  const data = await res.json();
  const choice = data.choices?.[0];
  // ES: Texto en choices[0].message.content. EN: Text at choices[0].message.content.
  const text = choice?.message?.content ?? "";
  // ES: finish_reason="length" + content vacío = el modelo agotó max_tokens
  //     ANTES de emitir el content final (p.ej. razonando en reasoning_content,
  //     como hace kimi-k2.7-code). Fallar explícito en vez de devolver "" en
  //     silencio: cualquier proveedor openai-compatible con salida de razonamiento
  //     puede truncarse así, no es un caso puntual de un proveedor.
  // EN: finish_reason="length" + empty content = the model exhausted max_tokens
  //     BEFORE emitting the final content (e.g. reasoning into reasoning_content,
  //     as kimi-k2.7-code does). Fail explicitly instead of returning "" silently:
  //     any openai-compatible provider with reasoning output can truncate this way.
  if (!text && choice?.finish_reason === "length") {
    throw new Error(
      `RMV/openai-compatible: respuesta truncada por max_tokens (finish_reason=length) con content vacío — subí max_tokens para el rol/binding / response truncated by max_tokens (finish_reason=length) with empty content — raise max_tokens for the role/binding`
    );
  }
  return { text, raw: data };
}
