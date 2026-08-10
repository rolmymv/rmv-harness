// ============================================================================
// ES: Adaptador genérico OpenAI-compatible. Sirve para DeepSeek y cualquier
//     proveedor que exponga /chat/completions con Bearer token.
// EN: Generic OpenAI-compatible adapter. Works for DeepSeek and any provider
//     exposing /chat/completions with a Bearer token.
// ============================================================================

// ES: Consume un body de streaming SSE en formato OpenAI y acumula el texto.
//     Formato: líneas `data: {json}` separadas por líneas en blanco, terminador
//     `data: [DONE]`. Devuelve { text, finishReason }.
//     Decisiones de parseo, todas defensivas porque la red parte los chunks donde
//     se le antoja y los proveedores mandan ruido:
//       1. Bufferea hasta ver `\n`: un chunk puede cortar un JSON a la mitad.
//       2. Ignora líneas vacías y comentarios SSE (`: keep-alive`).
//       3. Un `data:` que no parsea como JSON se ignora en vez de tumbar la corrida.
//       4. `delta` sin `content` (p.ej. `reasoning_content`) no aporta texto.
//       5. Guarda el ÚLTIMO `finish_reason` no nulo visto.
// EN: Consumes an OpenAI-format SSE streaming body and accumulates the text.
//     Format: `data: {json}` lines separated by blank lines, `data: [DONE]` terminator.
//     Returns { text, finishReason }. Parsing decisions, all defensive because the
//     network splits chunks anywhere and providers emit noise:
//       1. Buffer until a `\n` is seen: a chunk can cut a JSON in half.
//       2. Ignore empty lines and SSE comments (`: keep-alive`).
//       3. A `data:` that fails to parse as JSON is skipped instead of killing the run.
//       4. A `delta` without `content` (e.g. `reasoning_content`) contributes no text.
//       5. Keep the LAST non-null `finish_reason` seen.
async function consumeSSE(body) {
  const decoder = new TextDecoder();
  let buffer = "";
  let text = "";
  let finishReason = null;
  let done = false;

  // ES: Procesa las líneas completas que ya estén en el buffer.
  // EN: Process whichever complete lines are already in the buffer.
  const drain = () => {
    let idx;
    while ((idx = buffer.indexOf("\n")) !== -1) {
      const line = buffer.slice(0, idx).trim();
      buffer = buffer.slice(idx + 1);
      if (!line || line.startsWith(":")) continue;
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (payload === "[DONE]") {
        done = true;
        return;
      }
      let chunk;
      try {
        chunk = JSON.parse(payload);
      } catch {
        continue;
      }
      const choice = chunk.choices?.[0];
      const piece = choice?.delta?.content;
      if (typeof piece === "string") text += piece;
      if (choice?.finish_reason) finishReason = choice.finish_reason;
    }
  };

  for await (const bytes of body) {
    buffer += decoder.decode(bytes, { stream: true });
    drain();
    if (done) break;
  }
  if (!done) {
    // ES: Cierre del decoder + última línea sin `\n` final.
    // EN: Flush the decoder + trailing line with no final `\n`.
    buffer += decoder.decode();
    buffer += "\n";
    drain();
  }
  return { text, finishReason };
}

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
        // ES: `stream: true` es el FIX. Undici tiene un `headersTimeout` (default
        //     300000ms) INDEPENDIENTE del AbortSignal y ANTERIOR a él: mide cuánto
        //     tarda el primer byte de CABECERAS. kimi-k2.7-code razona en
        //     `reasoning_content` sin emitir nada, así que sin stream las cabeceras
        //     llegaban a >303s y undici mataba la conexión con un `TypeError: fetch
        //     failed` (UND_ERR_HEADERS_TIMEOUT). Un AbortSignal NO puede subir
        //     headersTimeout. Con stream el servidor manda cabeceras de inmediato
        //     (medido contra el endpoint real: 2.2s vs >303s), así que headersTimeout
        //     deja de aplicar y el techo real vuelve a ser nuestro AbortSignal.
        // EN: `stream: true` is the FIX. Undici has a `headersTimeout` (default
        //     300000ms) INDEPENDENT of and PRIOR to the AbortSignal: it measures
        //     time-to-first-header-byte. kimi-k2.7-code reasons into
        //     `reasoning_content` emitting nothing, so without streaming headers
        //     arrived at >303s and undici killed the connection with a
        //     `TypeError: fetch failed` (UND_ERR_HEADERS_TIMEOUT). An AbortSignal
        //     CANNOT raise headersTimeout. With streaming the server sends headers
        //     immediately (measured against the real endpoint: 2.2s vs >303s), so
        //     headersTimeout stops applying and our AbortSignal is the real ceiling.
        stream: true,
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
  let text;
  let finishReason;
  let data;
  if (res.body && typeof res.body[Symbol.asyncIterator] === "function") {
    // ES: Camino normal: body streameable, se consume el SSE.
    // EN: Normal path: streamable body, consume the SSE.
    try {
      ({ text, finishReason } = await consumeSSE(res.body));
    } catch (err) {
      // ES: Con streaming el AbortSignal puede disparar MIENTRAS se consume el body,
      //     no solo durante el fetch. Reempacamos igual que arriba.
      // EN: With streaming the AbortSignal can fire WHILE consuming the body, not
      //     only during the fetch. Repack it the same way as above.
      if (err.name === "AbortError" || err.name === "TimeoutError") {
        throw new Error(
          `RMV/openai-compatible: timeout tras ${ms}ms para el rol ${binding.role ?? binding.model} en ${binding.endpoint}`,
        );
      }
      throw err;
    }
    // ES: En streaming no hay un objeto de respuesta único. Componemos un `raw` con
    //     la MISMA forma que la respuesta no-stream para no romper consumidores.
    // EN: In streaming there is no single response object. We compose a `raw` with
    //     the SAME shape as the non-stream response so consumers don't break.
    data = { choices: [{ message: { role: "assistant", content: text }, finish_reason: finishReason }] };
  } else {
    // ES: Degradación: un proveedor que ignore `stream:true` y devuelva un JSON
    //     único debe seguir funcionando.
    // EN: Degradation: a provider ignoring `stream:true` and returning a single
    //     JSON must keep working.
    data = await res.json();
    const choice = data.choices?.[0];
    text = choice?.message?.content ?? "";
    finishReason = choice?.finish_reason;
  }
  // ES: finish_reason="length" + content vacío = el modelo agotó max_tokens
  //     ANTES de emitir el content final (p.ej. razonando en reasoning_content,
  //     como hace kimi-k2.7-code). Fallar explícito en vez de devolver "" en
  //     silencio: cualquier proveedor openai-compatible con salida de razonamiento
  //     puede truncarse así, no es un caso puntual de un proveedor.
  // EN: finish_reason="length" + empty content = the model exhausted max_tokens
  //     BEFORE emitting the final content (e.g. reasoning into reasoning_content,
  //     as kimi-k2.7-code does). Fail explicitly instead of returning "" silently:
  //     any openai-compatible provider with reasoning output can truncate this way.
  if (!text && finishReason === "length") {
    throw new Error(
      `RMV/openai-compatible: respuesta truncada por max_tokens (finish_reason=length) con content vacío — subí max_tokens para el rol/binding / response truncated by max_tokens (finish_reason=length) with empty content — raise max_tokens for the role/binding`
    );
  }
  return { text, raw: data };
}
