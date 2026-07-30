// ============================================================================
// ES: Cargador de configuración del router. Lee rmv.models.yaml y resuelve el
//     binding de un rol (proveedor + modelo + endpoint + api_key_env + params).
// EN: Router config loader. Reads rmv.models.yaml and resolves a role's
//     binding (provider + model + endpoint + api_key_env + params).
// ============================================================================
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { parse as parseYaml } from "yaml";

const __dirname = dirname(fileURLToPath(import.meta.url));

// ES: Ubicación por defecto de la config (../rmv.config/rmv.models.yaml).
// EN: Default config location (../rmv.config/rmv.models.yaml).
const DEFAULT_MODELS_PATH = resolve(__dirname, "..", "rmv.config", "rmv.models.yaml");

// ES: Sustituye ${VAR} por process.env.VAR (para endpoints configurables).
// EN: Replaces ${VAR} with process.env.VAR (for configurable endpoints).
export function expandEnv(value) {
  if (typeof value !== "string") return value;
  return value.replace(/\$\{([A-Z0-9_]+)\}/g, (_, name) => process.env[name] ?? "");
}

// ES: Carga y parsea el YAML de modelos. EN: Load and parse the models YAML.
export function loadModelsConfig(path = process.env.RMV_MODELS_PATH || DEFAULT_MODELS_PATH) {
  const raw = readFileSync(path, "utf-8");
  return parseYaml(raw);
}

// ES: Resuelve el binding completo de un rol mezclando defaults + proveedor + rol.
// EN: Resolve a role's full binding by merging defaults + provider + role.
export function resolveBinding(role, config = loadModelsConfig()) {
  const roleCfg = config.roles?.[role];
  if (!roleCfg) {
    throw new Error(`RMV: rol desconocido / unknown role: "${role}"`);
  }
  const provider = roleCfg.provider || config.defaults?.provider;
  const providerCfg = config.providers?.[provider];
  if (!providerCfg) {
    throw new Error(`RMV: proveedor no configurado / unconfigured provider: "${provider}"`);
  }
  // ES: execution_mode decide el despacho (llm-pure vs executor). Default llm-pure
  //     si el rol lo omite, para no romper configs previas.
  // EN: execution_mode drives dispatch (llm-pure vs executor). Defaults to llm-pure
  //     when a role omits it, to keep older configs working.
  const executionMode =
    roleCfg.execution_mode || config.defaults?.execution_mode || "llm-pure";
  return {
    role,
    provider,
    kind: providerCfg.kind,
    model: roleCfg.model || config.defaults?.model,
    executionMode,
    endpoint: expandEnv(providerCfg.endpoint),
    apiKeyEnv: providerCfg.api_key_env || null,
    params: { ...(config.defaults?.params || {}), ...(roleCfg.params || {}) },
  };
}

// ES: Lista todos los roles con su binding resuelto. EN: List all roles with resolved binding.
export function listBindings(config = loadModelsConfig()) {
  return Object.keys(config.roles || {}).map((role) => resolveBinding(role, config));
}
