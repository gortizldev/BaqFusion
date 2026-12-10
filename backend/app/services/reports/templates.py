from datetime import datetime
from io import BytesIO
from xml.sax.saxutils import escape

from reportlab.lib.colors import HexColor, white
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import LongTable, PageBreak, Paragraph, SimpleDocTemplate, Spacer, TableStyle

from .charts import INK, PETROL, TRACK, risk_bars
from .models import NOTICE
from .sections import Section, display

MARGIN = 47
WIDTH, HEIGHT = A4
TABLE_WIDTH = WIDTH - 2 * MARGIN - 12

TITLE = ParagraphStyle("Report title", fontName="Helvetica-Bold", fontSize=34, leading=39, textColor=INK)
SECTION = ParagraphStyle("Report section", fontName="Helvetica-Bold", fontSize=15, leading=19,
                         textColor=PETROL, spaceBefore=15, spaceAfter=8, keepWithNext=True)
BODY = ParagraphStyle("Report text", fontName="Helvetica", fontSize=10, leading=15,
                      textColor=INK, spaceAfter=8)
CELL = ParagraphStyle("Report cell", fontName="Helvetica", fontSize=8.3, leading=11.5, textColor=INK)
HEADER = ParagraphStyle("Report table heading", parent=CELL, fontName="Helvetica-Bold", textColor=white)


def paragraph(value, style=BODY):
    return Paragraph(escape(display(value)).replace("\n", "<br/>"), style)


def section_flowables(section: Section):
    yield paragraph(section.title, SECTION)
    for value in section.paragraphs:
        yield paragraph(value)
    if section.bars:
        yield risk_bars(section.bars, TABLE_WIDTH)
    if section.headers and section.rows:
        cells = [[paragraph(value, HEADER) for value in section.headers]]
        cells.extend([paragraph(value, CELL) for value in row] for row in section.rows)
        yield LongTable(cells, colWidths=[TABLE_WIDTH * fraction for fraction in section.widths],
                        repeatRows=1, splitInRow=1, style=TableStyle([
                            ("BACKGROUND", (0, 0), (-1, 0), PETROL),
                            ("ROWBACKGROUNDS", (0, 1), (-1, -1), (white, TRACK)),
                            ("VALIGN", (0, 0), (-1, -1), "TOP"),
                            ("TOPPADDING", (0, 0), (-1, -1), 6),
                            ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                        ]))
    elif section.headers and not section.paragraphs:
        yield paragraph("Sin registros para este alcance.")


def render_pdf(title: str, scope: str, report_id: str, generated: datetime, snapshot: str,
               cutoff: str, sections: list[Section]) -> bytes:
    output = BytesIO()
    document = SimpleDocTemplate(output, pagesize=A4, title=title, author="BAQ Fusion",
                                 leftMargin=MARGIN, rightMargin=MARGIN, topMargin=61, bottomMargin=61)

    def page(canvas, doc):
        canvas.saveState()
        canvas.setFillColor(PETROL)
        canvas.setStrokeColor(PETROL)
        if doc.page == 1:
            canvas.rect(0, HEIGHT - 15, WIDTH, 15, stroke=0, fill=1)
            canvas.setFillColor(HexColor("#61A49D"))
            canvas.rect(MARGIN, HEIGHT - 164, 57, 4, stroke=0, fill=1)
        else:
            canvas.setFont("Helvetica-Bold", 10)
            canvas.drawString(MARGIN, HEIGHT - 38, "BAQ Fusion")
            canvas.setFont("Helvetica", 9)
            canvas.drawRightString(WIDTH - MARGIN, HEIGHT - 38, title)
            canvas.line(MARGIN, HEIGHT - 47, WIDTH - MARGIN, HEIGHT - 47)
        canvas.setFillColor(INK)
        canvas.setFont("Helvetica", 8)
        canvas.line(MARGIN, 51, WIDTH - MARGIN, 51)
        canvas.drawString(MARGIN, 37, NOTICE)
        canvas.drawString(MARGIN, 23, report_id)
        canvas.drawRightString(WIDTH - MARGIN, 23, f"Página {doc.page}")
        canvas.restoreState()

    cover = [
        Spacer(1, 46),
        paragraph("BAQ Fusion", SECTION),
        Spacer(1, 32),
        paragraph(title, TITLE),
        Spacer(1, 15),
        paragraph(scope),
        Spacer(1, 20),
        *section_flowables(Section("Identificación del informe", (), ("Referencia", "Valor"), (
            ("Informe", report_id),
            ("Generación", generated.strftime("%Y-%m-%d %H:%M:%S UTC")),
            ("Fecha de corte del snapshot", cutoff),
            ("Snapshot de Intelligence", snapshot),
            ("Acceso", "Operativo"),
        ), (0.32, 0.68))),
        Spacer(1, 17),
        paragraph(NOTICE),
        PageBreak(),
    ]
    document.build(cover + [item for section in sections for item in section_flowables(section)],
                   onFirstPage=page, onLaterPages=page)
    return output.getvalue()
