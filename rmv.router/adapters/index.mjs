// ============================================================================
// ES: Registro de adaptadores. Despacha según el `kind` del proveedor.
// EN: Adapter registry. Dispatches based on the provider `kind`.
// ============================================================================
import * as anthropic from "./anthropic.mjs";
import * as ollama from "./ollama.mjs";
import * as openaiCompatible from "./openai-compatible.mjs";

// ES: kind del proveedor -> función invoke del adaptador.
// EN: provider kind -> adapter invoke function.
const REGISTRY = {
  anthropic: anthropic.invoke,
  ollama: ollama.invoke,
  "openai-compatible": openaiCompatible.invoke,
};

// ES: Ejecuta el adaptador correcto para un binding resuelto.
// EN: Runs the correct adapter for a resolved binding.
export async function dispatch(binding, message, deps = {}) {
  const invoke = REGISTRY[binding.kind];
  if (!invoke) {
    throw new Error(`RMV: adaptador no encontrado para kind / no adapter for kind: "${binding.kind}"`);
  }
  return invoke(binding, message, deps);
}

export { REGISTRY };
