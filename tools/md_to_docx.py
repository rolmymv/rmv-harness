# ES: Conversor de Markdown a Word (.docx) del harness RMV, brand-aware y configurable.
#     Lee tokens de marca desde un "brand pack" intercambiable (default: pyramid-brand)
#     y soporta dos perfiles: technical (sobrio) y executive (portada + marca completa).
# EN: RMV harness Markdown-to-Word (.docx) converter, brand-aware and configurable.
#     Reads brand tokens from a swappable "brand pack" (default: pyramid-brand) and
#     supports two profiles: technical (plain) and executive (cover + full branding).
#
# Uso / Usage:
#   python md_to_docx.py IN.md OUT.docx [--brand RUTA_BRAND_PACK] [--profile technical|executive]
#   # Retrocompatible: sin flags -> perfil technical con la marca por defecto.
#   # Backward-compatible: no flags -> technical profile with default brand.
import argparse
import re
import sys
from pathlib import Path

from docx import Document
from docx.shared import Pt, RGBColor, Inches
from docx.enum.text import WD_ALIGN_PARAGRAPH


# ES: Ubicación por defecto del brand pack (pyramid-brand versionada en el proyecto).
# EN: Default brand pack location (pyramid-brand versioned in the project).
DEFAULT_BRAND = Path(__file__).resolve().parent.parent / ".claude" / "skills" / "pyramid-brand"

# ES: Paleta de respaldo si el brand pack no trae tokens legibles.
# EN: Fallback palette if the brand pack has no readable tokens.
FALLBACK = {
    "red": (188, 30, 45), "ink": (68, 71, 74), "gray": (128, 128, 130),
    "light": (230, 231, 232), "white": (255, 255, 255), "success": (46, 125, 50),
    "font": "Calibri",
}


def load_brand(brand_dir):
    # ES: Lee la paleta desde brand-tokens.css del pack. Parsea los hex --pyramid-*.
    # EN: Reads the palette from the pack's brand-tokens.css. Parses --pyramid-* hex.
    brand = dict(FALLBACK)
    brand["dir"] = Path(brand_dir)
    tokens = Path(brand_dir) / "assets" / "brand-tokens.css"
    if tokens.exists():
        css = tokens.read_text(encoding="utf-8")
        keymap = {"red": "--pyramid-red", "ink": "--pyramid-ink", "gray": "--pyramid-gray",
                  "light": "--pyramid-light", "success": "--pyramid-success"}
        for key, var in keymap.items():
            m = re.search(rf"{re.escape(var)}:\s*#([0-9A-Fa-f]{{6}})", css)
            if m:
                h = m.group(1)
                brand[key] = (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))
        fm = re.search(r"--pyramid-font:\s*\"([^\"]+)\"", css)
        if fm:
            brand["font"] = fm.group(1)
    # ES: Logo: primer PNG en assets/ (fuente de verdad). EN: Logo: first PNG in assets/.
    logos = sorted(Path(brand_dir).glob("assets/*.png"))
    brand["logo"] = logos[0] if logos else None
    return brand


def rgb(brand, key):
    r, g, b = brand[key]
    return RGBColor(r, g, b)


def add_runs_with_inline(paragraph, text, brand):
    # ES: Interpreta **negrita** y `código en línea`. EN: Parse **bold** and `inline code`.
    tokens = re.split(r"(\*\*.+?\*\*|`.+?`)", text)
    for tok in tokens:
        if not tok:
            continue
        if tok.startswith("**") and tok.endswith("**"):
            run = paragraph.add_run(tok[2:-2])
            run.bold = True
        elif tok.startswith("`") and tok.endswith("`"):
            run = paragraph.add_run(tok[1:-1])
            run.font.name = "Consolas"
            run.font.color.rgb = rgb(brand, "red")  # ES: código en acento de marca / EN: code in brand accent
        else:
            paragraph.add_run(tok)


def style_headings(doc, brand):
    # ES: Titulares en color "ink" y H1 en rojo de marca (identidad). EN: Headings in brand ink; H1 in brand red.
    for level, key in ((1, "red"), (2, "ink"), (3, "ink")):
        style = doc.styles[f"Heading {level}"]
        style.font.name = brand["font"]
        style.font.color.rgb = rgb(brand, key)


def add_cover(doc, brand, title, subtitle):
    # ES: Portada ejecutiva: logo + título + barra de acento. EN: Executive cover: logo + title + accent bar.
    if brand["logo"] and brand["logo"].exists():
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.add_run().add_picture(str(brand["logo"]), width=Inches(2.2))
    doc.add_paragraph()
    h = doc.add_paragraph()
    h.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = h.add_run(title)
    run.bold = True
    run.font.size = Pt(26)
    run.font.name = brand["font"]
    run.font.color.rgb = rgb(brand, "ink")
    if subtitle:
        s = doc.add_paragraph()
        s.alignment = WD_ALIGN_PARAGRAPH.CENTER
        sr = s.add_run(subtitle)
        sr.font.size = Pt(13)
        sr.font.color.rgb = rgb(brand, "gray")
    # ES: Barra de acento roja bajo el título. EN: Red accent bar under the title.
    bar = doc.add_paragraph()
    bar.alignment = WD_ALIGN_PARAGRAPH.CENTER
    br = bar.add_run("____________________")
    br.font.color.rgb = rgb(brand, "red")
    br.bold = True
    doc.add_page_break()


def convert(src, dst, brand, profile):
    lines = Path(src).read_text(encoding="utf-8").splitlines()
    doc = Document()
    doc.styles["Normal"].font.name = brand["font"]
    doc.styles["Normal"].font.size = Pt(11)
    style_headings(doc, brand)

    # ES: Perfil ejecutivo -> portada con marca a partir del primer H1. El subtítulo
    #     que va a la portada se SALTA del cuerpo (antes salía duplicado).
    # EN: Executive -> branded cover from first H1. The subtitle used on the cover
    #     is SKIPPED from the body (it used to appear twice).
    start = 0
    if profile == "executive":
        title, subtitle = "Documento", ""
        for idx, ln in enumerate(lines):
            if ln.startswith("# "):
                title = ln[2:].strip()
                start = idx + 1
                # ES: primer párrafo tras el H1 como subtítulo; avanzar start más
                #     allá de él para no repetirlo en el cuerpo.
                # EN: first paragraph after H1 as subtitle; advance start past it
                #     so it is not repeated in the body.
                for j in range(idx + 1, min(idx + 4, len(lines))):
                    if lines[j].strip() and not lines[j].startswith("#"):
                        subtitle = lines[j].strip()
                        start = j + 1
                        break
                break
        add_cover(doc, brand, title, subtitle)

    i = start
    in_code = False
    code_buffer = []

    while i < len(lines):
        line = lines[i]

        if line.strip().startswith("```"):
            if in_code:
                p = doc.add_paragraph()
                run = p.add_run("\n".join(code_buffer))
                run.font.name = "Consolas"
                run.font.size = Pt(9)
                p.paragraph_format.left_indent = Pt(12)
                code_buffer = []
                in_code = False
            else:
                in_code = True
            i += 1
            continue
        if in_code:
            code_buffer.append(line)
            i += 1
            continue

        if line.strip().startswith("|") and i + 1 < len(lines) and re.match(r"^\s*\|[\s:|-]+\|\s*$", lines[i + 1]):
            header = [c.strip() for c in line.strip().strip("|").split("|")]
            i += 2
            rows = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                rows.append([c.strip() for c in lines[i].strip().strip("|").split("|")])
                i += 1
            table = doc.add_table(rows=1, cols=len(header))
            table.style = "Light Grid Accent 1"
            for idx, htext in enumerate(header):
                cell = table.rows[0].cells[idx]
                cell.paragraphs[0].text = ""
                add_runs_with_inline(cell.paragraphs[0], htext, brand)
                for r in cell.paragraphs[0].runs:
                    r.bold = True
            for row in rows:
                cells = table.add_row().cells
                for idx, ctext in enumerate(row):
                    if idx < len(cells):
                        cells[idx].paragraphs[0].text = ""
                        add_runs_with_inline(cells[idx].paragraphs[0], ctext, brand)
            doc.add_paragraph()
            continue

        if line.startswith("### "):
            doc.add_heading(line[4:], level=3)
        elif line.startswith("## "):
            doc.add_heading(line[3:], level=2)
        elif line.startswith("# "):
            doc.add_heading(line[2:], level=1)
        elif line.strip() == "---":
            pass
        elif re.match(r"^\s*[-*] ", line):
            indent = len(line) - len(line.lstrip())
            p = doc.add_paragraph(style="List Bullet")
            if indent >= 2:
                p.paragraph_format.left_indent = Pt(24)
            add_runs_with_inline(p, re.sub(r"^\s*[-*] ", "", line), brand)
        elif re.match(r"^\s*\d+\. ", line):
            p = doc.add_paragraph(style="List Number")
            add_runs_with_inline(p, re.sub(r"^\s*\d+\. ", "", line), brand)
        elif line.strip() == "":
            pass
        else:
            p = doc.add_paragraph()
            add_runs_with_inline(p, line, brand)

        i += 1

    doc.save(dst)
    print(f"OK -> {dst}  [profile={profile}, brand={brand['dir'].name}]")


def main():
    ap = argparse.ArgumentParser(description="Markdown -> .docx brand-aware (harness RMV)")
    ap.add_argument("src")
    ap.add_argument("dst")
    ap.add_argument("--brand", default=str(DEFAULT_BRAND),
                    help="ES: carpeta del brand pack (con assets/brand-tokens.css). EN: brand pack folder.")
    ap.add_argument("--profile", choices=["technical", "executive"], default="technical",
                    help="ES: technical=sobrio; executive=portada+marca. EN: technical/plain or executive/branded.")
    args = ap.parse_args()
    brand = load_brand(args.brand)
    convert(args.src, args.dst, brand, args.profile)


if __name__ == "__main__":
    main()
