from reportlab.graphics.shapes import Drawing, Rect, String
from reportlab.lib.colors import HexColor

PETROL = HexColor("#104A54")
INK = HexColor("#17363E")
TRACK = HexColor("#E5EFF0")
RISK_COLORS = ("#2A776B", "#8B670A", "#A04B1C", "#9E363C")


def risk_bars(values: tuple[tuple[str, int], ...], width: float) -> Drawing:
    height = 23 * len(values) + 8
    canvas = Drawing(width, height)
    maximum = max((value for _, value in values), default=0) or 1
    bar_width = width - 130
    for index, (label, count) in enumerate(values):
        y = height - 23 * (index + 1)
        canvas.add(String(0, y + 2, label, fontName="Helvetica", fontSize=9, fillColor=INK))
        canvas.add(Rect(88, y, bar_width, 11, fillColor=TRACK, strokeColor=None))
        if count:
            canvas.add(Rect(88, y, bar_width * count / maximum, 11,
                            fillColor=HexColor(RISK_COLORS[index]), strokeColor=None))
        canvas.add(String(width - 8, y + 2, str(count), textAnchor="end",
                          fontName="Helvetica-Bold", fontSize=9, fillColor=INK))
    return canvas
