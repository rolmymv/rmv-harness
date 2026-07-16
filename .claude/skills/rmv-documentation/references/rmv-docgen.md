<!--
ES: Cómo exportar docs .md a .docx con marca en el harness RMV. La escritura del
    contenido la hace rmv-documentation (llm-pure); la exportación la ejecuta un
    executor corriendo tools/md_to_docx.py. Separá cerebro (redacta) de manos (exporta).
EN: How to export .md docs to branded .docx. Content by rmv-documentation (llm-pure);
    export by an executor running tools/md_to_docx.py. Brain writes, hands export.
-->

# Exportación a .docx con marca / Branded .docx export

## Quién ejecuta / Who runs it
ES: `rmv-documentation` es `llm-pure` (no tiene herramientas): SOLO escribe el `.md`.
La exportación la corre un **executor** (orquestador o rol con Bash) invocando el script.
EN: rmv-documentation only writes .md; an executor runs the script.

## Comando / Command
```bash
python tools/md_to_docx.py IN.md OUT.docx [--brand RUTA_BRAND_PACK] [--profile technical|executive]
```

| Flag | Default | Qué hace |
|------|---------|----------|
| `--profile technical` | (default) | Sobrio: sin portada ni logo. Para docs técnicos exportados a pedido. |
| `--profile executive` | — | Portada con logo + título + barra de acento + marca completa. Para Client Pack. |
| `--brand <ruta>` | `.claude/skills/pyramid-brand` | Carpeta del brand pack a aplicar. **Intercambiable.** |

## Regla de export por tipo / Export rule by type
- **Técnico:** el `.md` es el entregable; generá `.docx` **solo si se invoca** (`--profile technical`).
- **Ejecutivo (Client Pack):** SIEMPRE `.docx` con `--profile executive`. Si el `.md` cambia, regenerá.

## Marca configurable / Configurable brand
ES: Un "brand pack" es una carpeta con `assets/brand-tokens.css` (paleta + tipografía) y un
logo `.png`. El script parsea los tokens `--pyramid-*` (o los de tu marca) — **nada hardcodeado**.
Para OTRA marca mañana: creá `.claude/skills/<otra-brand>/assets/` con la misma estructura y pasá
`--brand .claude/skills/<otra-brand>`. El `.md` no cambia; solo el pack.
EN: A brand pack = folder with assets/brand-tokens.css + a .png logo. Swap brands via --brand;
the .md stays the same.

## Verificación / Verification
```bash
# ES: confirmar que el ejecutivo embebió el logo. EN: confirm the executive embedded the logo.
python -c "import zipfile;print([n for n in zipfile.ZipFile('OUT.docx').namelist() if 'media' in n])"
```

## Requisitos / Requirements
- `python-docx` (ya instalado / already installed: 1.2.0).
- El brand pack debe existir; si falta `brand-tokens.css`, el script usa una paleta de respaldo y lo declara.
