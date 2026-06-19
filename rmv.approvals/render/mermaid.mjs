// ============================================================================
// ES: Render del diagrama Mermaid agnóstico (DD-6) a imagen para Notion (F2).
//     El renderer real es INYECTABLE (puerto). Si el render falla o no hay
//     renderer, degrada a un bloque de fallback con enlace al .md en git (R-1);
//     NUNCA rompe la publicación.
// EN: Renders the provider-agnostic Mermaid diagram (DD-6) to an image for Notion
//     (F2). The real renderer is INJECTABLE (port). If it fails or is absent,
//     degrades to a fallback block linking to the .md in git (R-1); NEVER breaks
//     publication.
// ============================================================================

// ----------------------------------------------------------------------------
// ES: Extrae el primer bloque ```mermaid ... ``` del markdown, si existe.
// EN: Extracts the first ```mermaid ... ``` block from markdown, if any.
// ----------------------------------------------------------------------------
export function extractMermaid(markdown) {
  const m = String(markdown ?? "").match(/```mermaid\s*([\s\S]*?)```/);
  return m ? m[1].trim() : null;
}

// ----------------------------------------------------------------------------
// ES: Produce un bloque de imagen Notion para el diagrama. `renderer.toImage(src)`
//     debe devolver una URL/ruta de imagen o lanzar. Sin renderer o ante error →
//     bloque de fallback (callout con enlace al doc en git). Fail-soft.
// EN: Produces a Notion image block for the diagram. `renderer.toImage(src)` must
//     return an image URL/path or throw. No renderer or on error → fallback block
//     (callout linking to the doc in git). Fail-soft.
// ----------------------------------------------------------------------------
export async function mermaidToBlock({ markdown, renderer, docGitUrl }) {
  const src = extractMermaid(markdown);
  if (!src) return null; // ES: no hay diagrama / EN: no diagram
  try {
    if (!renderer) throw new Error("NO_RENDERER");
    const imageUrl = await renderer.toImage(src);
    return { object: "block", type: "image", image: { type: "external", external: { url: imageUrl } } };
  } catch {
    // ES: fallback — nunca romper la publicación por el diagrama / EN: fallback — never break publication
    return fallbackCallout(docGitUrl);
  }
}

function fallbackCallout(docGitUrl) {
  const content = docGitUrl
    ? `Diagrama disponible en el documento técnico: ${docGitUrl}`
    : "Diagrama no disponible en esta vista; ver el documento técnico.";
  return {
    object: "block",
    type: "callout",
    callout: { rich_text: [{ type: "text", text: { content } }], icon: { type: "emoji", emoji: "🖼️" } },
  };
}
