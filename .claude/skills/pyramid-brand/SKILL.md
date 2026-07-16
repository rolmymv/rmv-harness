---
name: pyramid-brand
description: "Trigger: pieza visual, one-pager, presentación PPT, documento Word, slide, mockup, dashboard, HTML, informe o entregable de Pyramid Consulting. Aplica la identidad de marca de Pyramid Consulting (color, tipografía, logo, uso)."
license: Apache-2.0
metadata:
  author: RMV
  version: "1.1"
---

# Pyramid Consulting — Identidad de Marca

## Activation Contract

Invoca esta skill ANTES de generar o modificar CUALQUIER pieza visual de Pyramid Consulting: one-pagers, presentaciones (PPT/slides), documentos Word, PDFs, HTML/artifacts, dashboards, wireframes, mockups, informes y entregables a cliente o interno. Es requisito de política organizacional para toda pieza visual.

## Hard Rules

- **Paleta fija** (de `assets/brand-tokens.css`): rojo Pyramid `#BC1E2D` (primario/acento), gris oscuro `#44474A` (titulares y cuerpo), gris medio `#808082` (secundario), gris claro `#E6E7E8` (fondos de bloque), blanco `#FFFFFF`. Éxito `#2E7D32` solo para indicadores positivos.
- **El rojo es acento, no cuerpo.** Úsalo en barras, titulares de sección, KPIs, CTAs y bordes. Nunca para párrafos largos (van en `#44474A`).
- **Tipografía sans-serif:** Calibri / Segoe UI / Arial. Titulares en bold; cuerpo regular. No uses serif ni fuentes decorativas. En el imagotipo, "Pyramid" va en gris `#44474A` y "Consulting" en rojo `#BC1E2D`.
- **Logo OFICIAL** = `assets/Imagotipo Pyramid Consulting.png` (triángulo rojo de esquinas redondeadas con notch + wordmark). Úsalo como imagen siempre que el formato lo permita (PPT, Word, Figma, HTML como `<img>`/data-URI). `assets/logo.svg` es solo un fallback vectorial. No deformes, recolorees ni rotes; área de protección ≥ 50% del alto.
- **Slides/headers:** barra lateral o superior roja + borde rojo de 3–4 px bajo el encabezado. Portadas sobre fondo gris oscuro `#4D4D4F` con acento rojo.
- **Documentos de calidad** (procedimientos, formatos con código MC-/XX-): incluye el pie "TODA COPIA IMPRESA DE ESTE DOCUMENTO ES NO CONTROLADA".
- **Accesibilidad:** contraste mínimo AA. Rojo sobre blanco solo para texto ≥ 14 px bold; blanco sobre rojo permitido.
- **No inventes** otros colores corporativos ni sub-logos. Si falta un valor, usa el más cercano de la paleta y decláralo.

## Decision Gates

| Pieza | Aplica |
|-------|--------|
| HTML / Artifact / dashboard | Importa tokens de `assets/brand-tokens.css`; embebe el PNG oficial como `<img>`/data-URI (o `logo.svg` si necesitas vector inline) |
| PPT (python-pptx) / Word (python-docx) | Define los RGB de la paleta como constantes; inserta el PNG oficial con `add_picture` (no recrees el logo con shapes salvo que no haya imagen) |
| Figma / wireframe | Usa la paleta y tipografía; coloca el PNG oficial en portada/header |

## Execution Steps

1. Lee `assets/brand-tokens.css` y carga la paleta y tipografía.
2. Aplica las Hard Rules según el tipo de pieza (Decision Gates).
3. Coloca el logo en portada/encabezado; cuerpo en `#4D4D4F`, acentos en `#C8102E`.
4. Verifica contraste y consistencia antes de entregar.

## Output Contract

Al terminar declara: paleta y tipografía aplicadas, dónde se colocó el logo, y si algún valor se aproximó por falta de dato.

> **Fuente:** colores extraídos del logo oficial `Imagotipo Pyramid Consulting.png`. Si Pyramid publica un brand book con más especificaciones (tipografía corporativa exacta, variantes de logo, usos prohibidos), incorpóralas aquí y sube la versión.

## References

- `assets/Imagotipo Pyramid Consulting.png` — logo oficial (fuente de verdad).
- `assets/brand-tokens.css` — variables de color y tipografía.
- `assets/logo.svg` — fallback vectorial del logo.
