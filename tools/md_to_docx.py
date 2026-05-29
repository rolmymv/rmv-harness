# ES: Conversor liviano de Markdown a Word (.docx) para el plan del harness RMV.
# EN: Lightweight Markdown-to-Word (.docx) converter for the RMV harness plan.
import re
import sys
from docx import Document
from docx.shared import Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH


def add_runs_with_inline(paragraph, text):
    # ES: Interpreta **negrita** y `código en línea` dentro de un párrafo.
    # EN: Parse **bold** and `inline code` within a paragraph.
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
            run.font.color.rgb = RGBColor(0xB0, 0x30, 0x60)
        else:
            paragraph.add_run(tok)


def main(src, dst):
    with open(src, encoding="utf-8") as fh:
        lines = fh.read().splitlines()

    doc = Document()
    # ES: Fuente base del documento. EN: Document base font.
    doc.styles["Normal"].font.name = "Calibri"
    doc.styles["Normal"].font.size = Pt(11)

    i = 0
    in_code = False
    code_buffer = []

    while i < len(lines):
        line = lines[i]

        # ES: Bloques de código delimitados por ```. EN: Fenced code blocks.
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

        # ES: Tabla Markdown. EN: Markdown table.
        if line.strip().startswith("|") and i + 1 < len(lines) and re.match(r"^\s*\|[\s:|-]+\|\s*$", lines[i + 1]):
            header = [c.strip() for c in line.strip().strip("|").split("|")]
            i += 2  # ES: saltar encabezado y separador. EN: skip header + separator.
            rows = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                rows.append([c.strip() for c in lines[i].strip().strip("|").split("|")])
                i += 1
            table = doc.add_table(rows=1, cols=len(header))
            table.style = "Light Grid Accent 1"
            for idx, htext in enumerate(header):
                cell = table.rows[0].cells[idx]
                cell.paragraphs[0].text = ""
                add_runs_with_inline(cell.paragraphs[0], htext)
                for r in cell.paragraphs[0].runs:
                    r.bold = True
            for row in rows:
                cells = table.add_row().cells
                for idx, ctext in enumerate(row):
                    if idx < len(cells):
                        cells[idx].paragraphs[0].text = ""
                        add_runs_with_inline(cells[idx].paragraphs[0], ctext)
            doc.add_paragraph()
            continue

        # ES: Encabezados. EN: Headings.
        if line.startswith("### "):
            doc.add_heading(line[4:], level=3)
        elif line.startswith("## "):
            doc.add_heading(line[3:], level=2)
        elif line.startswith("# "):
            doc.add_heading(line[2:], level=1)
        elif line.strip() == "---":
            pass  # ES: regla horizontal -> separador visual. EN: horizontal rule -> skip.
        elif re.match(r"^\s*[-*] ", line):
            indent = len(line) - len(line.lstrip())
            p = doc.add_paragraph(style="List Bullet")
            if indent >= 2:
                p.paragraph_format.left_indent = Pt(24)
            add_runs_with_inline(p, re.sub(r"^\s*[-*] ", "", line))
        elif re.match(r"^\s*\d+\. ", line):
            p = doc.add_paragraph(style="List Number")
            add_runs_with_inline(p, re.sub(r"^\s*\d+\. ", "", line))
        elif line.strip() == "":
            pass
        else:
            p = doc.add_paragraph()
            add_runs_with_inline(p, line)

        i += 1

    doc.save(dst)
    print(f"OK -> {dst}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
