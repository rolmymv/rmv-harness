// ============================================================================
// ES: Markdown → bloques Notion, SANITIZADO (S4, RE-6). El contenido del
//     documento se trata como datos inertes: no se interpola, no se evalúa, no
//     se ejecuta nada activo. Conversión mínima y segura.
// EN: Markdown → Notion blocks, SANITIZED (S4, RE-6). The document content is
//     treated as inert data: nothing interpolated, evaluated or executed.
//     Minimal, safe conversion.
// ============================================================================

// ----------------------------------------------------------------------------
// ES: Convierte líneas Markdown en bloques Notion básicos. El texto va SIEMPRE
//     como rich_text plano (content), nunca como expresión ni HTML. Un payload
//     de inyección queda como texto literal visible, jamás ejecutado.
// EN: Converts Markdown lines into basic Notion blocks. Text ALWAYS goes as plain
//     rich_text (content), never as an expression or HTML. An injection payload
//     stays as visible literal text, never executed.
// ----------------------------------------------------------------------------
export function mdToBlocks(markdown) {
  const lines = String(markdown ?? "").split("\n");
  const blocks = [];
  for (const line of lines) {
    if (line.trim() === "") continue;
    if (line.startsWith("# ")) {
      blocks.push(heading(1, line.slice(2)));
    } else if (line.startsWith("## ")) {
      blocks.push(heading(2, line.slice(3)));
    } else if (line.startsWith("- ")) {
      blocks.push(bullet(line.slice(2)));
    } else {
      blocks.push(paragraph(line));
    }
  }
  return blocks;
}

// ES: text() encapsula el contenido como dato inerte. EN: text() wraps content as inert data.
function text(content) {
  return [{ type: "text", text: { content: String(content) } }];
}
function heading(level, content) {
  return { object: "block", type: `heading_${level}`, [`heading_${level}`]: { rich_text: text(content) } };
}
function bullet(content) {
  return { object: "block", type: "bulleted_list_item", bulleted_list_item: { rich_text: text(content) } };
}
function paragraph(content) {
  return { object: "block", type: "paragraph", paragraph: { rich_text: text(content) } };
}
