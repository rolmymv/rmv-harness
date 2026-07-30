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
