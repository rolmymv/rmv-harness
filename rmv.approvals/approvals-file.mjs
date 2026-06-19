// ============================================================================
// ES: Espejo versionado en git: serializa el estado de firmas a `approvals.md`
//     (F5). Este archivo NO se edita a mano (HRN-07 DD-7); el orquestador lo
//     escribe leyendo las superficies. Es la fuente de verdad del estado.
// EN: Versioned git mirror: serializes signature state to `approvals.md` (F5).
//     This file is NOT hand-edited (HRN-07 DD-7); the orchestrator writes it from
//     the surfaces. It is the source of truth for the state.
// ============================================================================
import { sanitize } from "./security.mjs";

// ----------------------------------------------------------------------------
// ES: Renderiza una fila de firma. Sanea todo valor por si arrastró un token.
// EN: Renders a signature row. Sanitizes every value in case a token leaked in.
// ----------------------------------------------------------------------------
function row(role, sig) {
  const s = sig ?? {};
  const cell = (v) => sanitize(v ?? "—") || "—";
  return `| ${role} | ${cell(s.state)} | ${cell(s.actor)} | ${cell(s.version)} | ${cell(s.error)} |`;
}

// ----------------------------------------------------------------------------
// ES: Construye el contenido Markdown de approvals.md a partir del estado
//     evaluado. Determinista: misma entrada → mismo texto (apoya idempotencia F9).
// EN: Builds the approvals.md Markdown content from evaluated state. Deterministic:
//     same input → same text (supports idempotency F9).
// ----------------------------------------------------------------------------
export function renderApprovalsMarkdown({ slice, version, gate, techLead, client }) {
  return [
    `# Estado de aprobaciones — ${sanitize(slice)}`,
    "",
    `> Espejo versionado escrito por el orquestador. NO editar a mano (HRN-07 DD-7).`,
    `> Versión del documento: ${sanitize(version)} · Gate: **${sanitize(gate)}**`,
    "",
    `| Rol | Estado | Aprobado por | Versión | Nota |`,
    `|-----|--------|--------------|---------|------|`,
    row("Tech Lead", techLead),
    row("Cliente", client),
    "",
  ].join("\n");
}

// ----------------------------------------------------------------------------
// ES: Escribe el archivo usando un `fsWriter` inyectable (testeable sin disco).
//     `fsWriter.write(path, content)`.
// EN: Writes the file via an injectable `fsWriter` (testable without disk).
// ----------------------------------------------------------------------------
export async function writeApprovalsFile({ path, fsWriter, ...state }) {
  const content = renderApprovalsMarkdown(state);
  await fsWriter.write(path, content);
  return content;
}
