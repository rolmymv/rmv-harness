// ============================================================================
// ES: Utilidades de seguridad del módulo de aprobaciones.
//       - sanitize(text) -> redacta tokens/secretos de cualquier texto (S3)
//     Nada que se loguee o escriba debe contener un token.
//     Nota (HRN-14): retirada la validación de identidad del cliente (era de la
//     superficie Notion, ya eliminada). El gate es de una firma (Tech Lead).
// EN: Security utilities for the approvals module.
//       - sanitize(text) -> redacts tokens/secrets from any text (S3)
//     Nothing logged or written may contain a token.
//     Note (HRN-14): client identity validation removed (it belonged to the
//     Notion surface, now deleted). The gate is single-signature (Tech Lead).
// ============================================================================

const REDACTED = "[REDACTED]";

// ES: Patrones de secreto conocidos: tokens GitHub (ghp_/gho_/github_pat_).
// EN: Known secret patterns: GitHub tokens (ghp_/gho_/github_pat_).
const SECRET_PATTERNS = [
  /\bghp_[A-Za-z0-9]{20,}\b/g,           // ES: GitHub PAT clásico / EN: classic GitHub PAT
  /\bgho_[A-Za-z0-9]{20,}\b/g,           // ES: GitHub OAuth / EN: GitHub OAuth
  /\bgithub_pat_[A-Za-z0-9_]{20,}\b/g,   // ES: GitHub fine-grained / EN: GitHub fine-grained
];

// ----------------------------------------------------------------------------
// ES: Redacta cualquier token conocido del texto. Idempotente y null-safe.
// EN: Redacts any known token from text. Idempotent and null-safe.
// ----------------------------------------------------------------------------
export function sanitize(text) {
  let out = String(text ?? "");
  for (const re of SECRET_PATTERNS) out = out.replace(re, REDACTED);
  return out;
}
