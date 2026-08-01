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

// ES: Resuelve el binding completo de un rol mezclando defaults + proveedor + rol,
//     y aplica el override del perfil de ejecución si corresponde.
//     `profile` es OPCIONAL: si se omite, se usa config.profiles.default; si ese
//     tampoco existe, el binding base queda intacto (retrocompatibilidad con
//     configs sin bloque `profiles:`).
// EN: Resolve a role's full binding by merging defaults + provider + role, then
//     apply the execution-profile override when applicable.
//     `profile` is OPTIONAL: if omitted, config.profiles.default is used; if that
//     is also absent, the base binding stays intact (backward-compatible with
//     configs that have no `profiles:` block).
export function resolveBinding(role, config = loadModelsConfig(), profile) {
  const roleCfg = config.roles?.[role];
  if (!roleCfg) {
    throw new Error(`RMV: rol desconocido / unknown role: "${role}"`);
  }

  const effectiveProfile = profile ?? config.profiles?.default;

  let provider = roleCfg.provider || config.defaults?.provider;
  let mergedParams = { ...(config.defaults?.params || {}), ...(roleCfg.params || {}) };

  // ES: `profiles: {}` (u ausencia de la clave) significa "este rol no cambia con
  //     ningún perfil" -> se ignora el override. Si el rol SÍ declara overrides,
  //     solo se aplican cuando hay un perfil efectivo y la config define bloque
  //     `profiles:` a nivel raíz (si no hay bloque raíz, no hay perfiles que resolver).
  // EN: `profiles: {}` (or the key being absent) means "this role never changes
  //     with any profile" -> the override is skipped. If the role DOES declare
  //     overrides, they only apply when there is an effective profile and the
  //     config defines a root-level `profiles:` block (no root block, nothing to resolve).
  if (effectiveProfile && config.profiles) {
    const available = config.profiles.available || {};
    if (!(effectiveProfile in available)) {
      throw new Error(
        `RMV: perfil desconocido / unknown profile: "${effectiveProfile}" (disponibles / available: ${Object.keys(available).join(", ") || "ninguno/none"})`,
      );
    }
    const roleProfiles = roleCfg.profiles || {};
    const override = roleProfiles[effectiveProfile];
    if (override) {
      if (override.provider) provider = override.provider;
      if (override.params) mergedParams = { ...mergedParams, ...override.params };
    }
  }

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

  // ES: el `model` del override de perfil pisa el del rol/defaults si está presente.
  // EN: the profile override's `model` wins over role/defaults when present.
  const profileOverride =
    effectiveProfile && config.profiles ? (roleCfg.profiles || {})[effectiveProfile] : null;
  const model = profileOverride?.model || roleCfg.model || config.defaults?.model;

  return {
    role,
    provider,
    kind: providerCfg.kind,
    model,
    executionMode,
    // ES: endpoint/apiKeyEnv/kind SIEMPRE se derivan del `provider` ya resuelto
    //     (base o de perfil) -> evita el bug silencioso de conservar el endpoint
    //     de un proveedor viejo cuando el perfil cambia de provider.
    // EN: endpoint/apiKeyEnv/kind are ALWAYS derived from the already-resolved
    //     `provider` (base or profile) -> avoids the silent bug of keeping an
    //     old provider's endpoint when the profile switches provider.
    endpoint: expandEnv(providerCfg.endpoint),
    apiKeyEnv: providerCfg.api_key_env || null,
    params: mergedParams,
  };
}

// ES: Lista todos los roles con su binding resuelto, propagando el perfil.
// EN: List all roles with resolved binding, propagating the profile.
export function listBindings(config = loadModelsConfig(), profile) {
  return Object.keys(config.roles || {}).map((role) => resolveBinding(role, config, profile));
}
