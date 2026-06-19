// ============================================================================
// ES: Utilidades de seguridad del módulo de aprobaciones.
//       - sanitize(text)              -> redacta tokens/secretos de cualquier texto (S3)
//       - validateSignerIdentity(...) -> rechaza firmas de actor no esperado (S2)
//     Nada que se loguee o escriba debe contener un token. Ninguna firma de un
//     actor distinto al cliente esperado se acepta (fail-closed).
// EN: Security utilities for the approvals module.
//       - sanitize(text)              -> redacts tokens/secrets from any text (S3)
//       - validateSignerIdentity(...) -> rejects signatures from an unexpected actor (S2)
//     Nothing logged or written may contain a token. No signature from an actor
//     other than the expected client is accepted (fail-closed).
// ============================================================================

const REDACTED = "[REDACTED]";

// ES: Patrones de secreto conocidos: tokens Notion (ntn_/secret_), GitHub (ghp_/gho_/
//     github_pat_), claves genéricas. EN: Known secret patterns.
const SECRET_PATTERNS = [
  /\bntn_[A-Za-z0-9]{20,}\b/g,            // ES: token Notion nuevo / EN: new Notion token
  /\bsecret_[A-Za-z0-9]{20,}\b/g,        // ES: token Notion legacy / EN: legacy Notion token
  /\bghp_[A-Za-z0-9]{20,}\b/g,           // ES: GitHub PAT clásico / EN: classic GitHub PAT
  /\bgho_[A-Za-z0-9]{20,}\b/g,           // ES: GitHub OAuth / EN: GitHub OAuth
  /\bgithub_pat_[A-Za-z0-9_]{20,}\b/g,   // ES: GitHub fine-grained / EN: GitHub fine-grained
];

// ----------------------------------------------------------------------------
// ES: Redacta cualquier token del texto. Primero el valor exacto de NOTION_TOKEN
//     (si está en env), luego los patrones conocidos. Idempotente y null-safe.
// EN: Redacts any token from text. First the exact NOTION_TOKEN value (if in env),
//     then known patterns. Idempotent and null-safe.
// ----------------------------------------------------------------------------
export function sanitize(text) {
  let out = String(text ?? "");
  const live = process.env.NOTION_TOKEN;
  // ES: redactar el valor literal del token solo si es no-trivial / EN: redact literal token only if non-trivial
  if (live && live.length >= 8) {
    out = out.split(live).join(REDACTED);
  }
  for (const re of SECRET_PATTERNS) out = out.replace(re, REDACTED);
  return out;
}

// ----------------------------------------------------------------------------
// ES: Valida la identidad del firmante (S2, RE-3). Una firma `approved` SOLO es
//     aceptable si el actor que la puso coincide con la identidad esperada del
//     cliente (declarada en notion-refs). Si no coincide → fail-closed: la firma
//     se degrada a pending con motivo IDENTITY_MISMATCH.
// EN: Validates signer identity (S2, RE-3). An `approved` signature is ONLY
//     acceptable if the actor matches the expected client identity (from
//     notion-refs). Otherwise → fail-closed: degraded to pending with
//     IDENTITY_MISMATCH.
// ----------------------------------------------------------------------------
export function validateSignerIdentity(signature, expectedActor) {
  // ES: solo nos importa validar identidad cuando la firma dice "approved" / EN: only validate identity when "approved"
  if (signature?.state !== "approved") return signature;
  if (!expectedActor || signature.actor !== expectedActor) {
    return { ...signature, state: "pending", error: "IDENTITY_MISMATCH" };
  }
  return signature;
}
