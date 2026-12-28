# -*- coding: utf-8 -*-
"""Wolf's Fine Jewelry printable ring sizer -> assets/wolfs-ring-sizer.pdf (2026-12-28, the user: "a ring size check like
   this one, but our own"). Three Letter pages: true-size circles for a ring you own with a bank-card scale check, a cut-out
   band for the finger with a ruler, and the size chart. US sizes 4 to 13 in half sizes; the inside diameters are the standard
   table (size 7 = 17.32 mm, whole sizes 0.8128 mm apart), circumference = pi x diameter.
   Run:  PYTHONUTF8=1 python3 scripts/make-ring-sizer.py [--preview DIR]   (--preview also writes page-1.pdf.. page-3.pdf into DIR)
   Fonts: the Mac's Bodoni 72 and Baskerville from /System/Library/Fonts/Supplemental, embedded as subsets; Times if missing."""
import math, os, sys
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import letter
from reportlab.lib.units import mm
from reportlab.lib.colors import HexColor, white
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets", "wolfs-ring-sizer.pdf")
LOGO = os.path.join(ROOT, "assets", "brand", "logo.png")
LOGO_SMALL = "/tmp/wolfs-sizer-logo.jpg"  # a 480px copy, so the PDF stays small (the PNG alone is a megabyte)
SIZES = [(4, 14.88), (4.5, 15.29), (5, 15.70), (5.5, 16.10), (6, 16.51), (6.5, 16.92), (7, 17.32), (7.5, 17.73), (8, 18.14), (8.5, 18.54),
         (9, 18.95), (9.5, 19.35), (10, 19.76), (10.5, 20.17), (11, 20.57), (11.5, 20.98), (12, 21.39), (12.5, 21.79), (13, 22.20)]
UK = ["H", "I", "J½", "K½", "L½", "M½", "N½", "O½", "P½", "Q½", "R½", "S½", "T½", "U½", "V½", "W½", "X½", "Y½", "Z½"]
GREEN, BRASS, INK, MUTED, PALE, LINE = HexColor("#20291d"), HexColor("#b08a50"), HexColor("#2a2f27"), HexColor("#6f6a60"), HexColor("#f6f0e4"), HexColor("#d9cfbc")
W, H = letter
M = 18 * mm
PHONE, EMAIL, SITE = "(845) 667-1993", "Inquire@wolfsfinejewelry.com", "wolfsfinejewelry.com/ring-size"
ADDRESS = "103 NY-303, Tappan, New York 10983"

def register(name, path, idx):
    try:
        pdfmetrics.registerFont(TTFont(name, path, subfontIndex=idx)); return name
    except Exception:
        return None
SUP = "/System/Library/Fonts/Supplemental/"
SERIF = register("Bodoni72", SUP + "Bodoni 72.ttc", 0) or "Times-Roman"
SERIF_I = register("Bodoni72-Italic", SUP + "Bodoni 72.ttc", 1) or "Times-Italic"
SC = register("Bodoni72-SC", SUP + "Bodoni 72 Smallcaps Book.ttf", 0) or SERIF
BODY = register("Baskerville", SUP + "Baskerville.ttc", 0) or "Times-Roman"
BODY_I = register("Baskerville-Italic", SUP + "Baskerville.ttc", 2) or "Times-Italic"
BODY_B = register("Baskerville-SemiBold", SUP + "Baskerville.ttc", 4) or "Times-Bold"

def name_of(n):
    return str(int(n)) if float(n).is_integer() else "%d½" % int(n)
def around(d):
    return math.pi * d

def text(c, x, y, s, font, size, color=INK, align="left", track=0):
    c.setFillColor(color)
    t = c.beginText(); t.setFont(font, size); t.setCharSpace(track)
    w = pdfmetrics.stringWidth(s, font, size) + track * max(0, len(s) - 1)
    if align == "center": x -= w / 2
    elif align == "right": x -= w
    t.setTextOrigin(x, y); t.textOut(s); c.drawText(t)
    return w

def para(c, x, y, width, s, font=BODY, size=10.5, leading=14.5, color=INK, align="left"):
    """Word-wrapped paragraph from the top line's baseline at y; returns the baseline below the last line."""
    words, lines, cur = s.split(), [], ""
    for w in words:
        trial = (cur + " " + w).strip()
        if pdfmetrics.stringWidth(trial, font, size) <= width or not cur: cur = trial
        else: lines.append(cur); cur = w
    if cur: lines.append(cur)
    for ln in lines:
        text(c, x + (width / 2 if align == "center" else 0), y, ln, font, size, color, align)
        y -= leading
    return y

def rule(c, x1, x2, y, color=BRASS, width=0.3):
    c.setStrokeColor(color); c.setLineWidth(width); c.line(x1, y, x2, y)

def header(c, title, kicker="Wolf’s Fine Jewelry  ·  Ring sizer"):
    text(c, W / 2, H - M - 2 * mm, kicker, SC, 10, BRASS, "center", 1.6)
    text(c, W / 2, H - M - 14 * mm, title, SERIF_I, 27, GREEN, "center")
    rule(c, W / 2 - 22 * mm, W / 2 + 22 * mm, H - M - 19 * mm)
    return H - M - 27 * mm

def footer(c, page):
    rule(c, M, W - M, M - 1 * mm, LINE, 0.4)
    text(c, M, M - 5.5 * mm, "Wolf’s Fine Jewelry  ·  %s  ·  %s  ·  %s" % (ADDRESS, PHONE, EMAIL), BODY, 7.5, MUTED)
    text(c, W - M, M - 5.5 * mm, "%s  ·  page %d of 3" % (SITE, page), BODY, 7.5, MUTED, "right")

def ruler_mm(c, x, y, length):
    """A millimetre ruler along y, from x, length in mm, numbered every 10."""
    c.setStrokeColor(GREEN); c.setLineWidth(0.3); c.line(x, y, x + length * mm, y)
    for i in range(0, int(length) + 1):
        h = 3.2 if i % 10 == 0 else 2.2 if i % 5 == 0 else 1.2
        c.setLineWidth(0.3 if i % 5 == 0 else 0.2); c.line(x + i * mm, y, x + i * mm, y + h * mm)
        if i % 10 == 0: text(c, x + i * mm, y + 4.4 * mm, str(i), BODY, 6.5, INK, "center")
    text(c, x + length * mm + 2 * mm, y + 0.6 * mm, "mm", BODY, 7, MUTED)

def ruler_in(c, x, y, inches):
    c.setStrokeColor(GREEN); c.setLineWidth(0.3); c.line(x, y, x + inches * 25.4 * mm, y)
    for k in range(0, inches * 8 + 1):
        h = 3.2 if k % 8 == 0 else 2.4 if k % 4 == 0 else 1.8 if k % 2 == 0 else 1.1
        c.setLineWidth(0.3 if k % 4 == 0 else 0.2); X = x + k / 8 * 25.4 * mm; c.line(X, y, X, y + h * mm)
        if k % 8 == 0: text(c, X, y + 4.4 * mm, str(k // 8), BODY, 6.5, INK, "center")
    text(c, x + inches * 25.4 * mm + 2 * mm, y + 0.6 * mm, "inches", BODY, 7, MUTED)

def page1(c):
    # the brand plate
    lw = 40 * mm; lh = lw * 690 / 1020
    try:
        from PIL import Image
        im = Image.open(LOGO).convert("RGB"); im.thumbnail((480, 480)); im.save(LOGO_SMALL, "JPEG", quality=86)
        c.drawImage(LOGO_SMALL, W / 2 - lw / 2, H - M - lh, width=lw, height=lh)
    except Exception: pass
    top = H - M - lh - 7 * mm
    text(c, W / 2, top, "Ring sizer", SC, 11, BRASS, "center", 2)
    text(c, W / 2, top - 11.5 * mm, "Find your ring size", SERIF_I, 28, GREEN, "center")
    y = para(c, W / 2 - 80 * mm, top - 20 * mm, 160 * mm,
             "Print at 100%, “actual size”, not “fit to page” or “shrink to fit”. Before you measure, lay a bank card on the outline below: "
             "if it matches exactly, everything on these pages is true to size.", BODY, 10.5, 14.5, INK, "center")
    # the scale check: a bank card and two rulers
    cy = y - 2 * mm
    cw, ch = 85.6 * mm, 53.98 * mm
    cx = M + 4 * mm
    c.setStrokeColor(GREEN); c.setLineWidth(0.4); c.setDash(2.2, 1.6); c.setFillColor(PALE)
    c.roundRect(cx, cy - ch, cw, ch, 3.18 * mm, stroke=1, fill=1); c.setDash()
    text(c, cx + cw / 2, cy - ch / 2 + 1.5 * mm, "Bank card", SC, 10, GREEN, "center", 1.4)
    text(c, cx + cw / 2, cy - ch / 2 - 3.5 * mm, "85.6 × 54 mm, the outline exactly", BODY, 7.5, MUTED, "center")
    rx = cx + cw + 12 * mm
    text(c, rx, cy - 3 * mm, "Check the scale", SC, 10, GREEN, "left", 1.4)
    ruler_mm(c, rx, cy - 15 * mm, 70)
    ruler_in(c, rx, cy - 31 * mm, 2)
    para(c, rx, cy - 40 * mm, 78 * mm, "A ruler laid along these should agree with them to the millimetre.", BODY_I, 8.5, 11, MUTED)
    # match a ring you own
    y = cy - ch - 11 * mm
    text(c, M, y, "Match a ring you already wear", SERIF, 15.5, GREEN)
    rule(c, M, W - M, y - 2.5 * mm, LINE, 0.4)
    y = para(c, M, y - 9 * mm, W - 2 * M,
             "Choose a ring that fits the finger the new ring is for. Lay it over the circles until one just fills the inside of the band, "
             "with no white showing between them. That is the size. Between two? Choose the larger.", BODY, 10.5, 14.5)
    cols, cell, rowh = 7, (W - 2 * M) / 7, 29.5 * mm
    gtop = y - 1 * mm
    for i, (n, d) in enumerate(SIZES):
        col, row = i % cols, i // cols
        x0 = M + (col + 0.5) * cell; y0 = gtop - (row + 0.5) * rowh
        c.setStrokeColor(GREEN); c.setLineWidth(0.3 * mm); c.setFillColor(white)
        c.circle(x0, y0, d / 2 * mm, stroke=1, fill=1)
        text(c, x0, y0 + 0.6 * mm, name_of(n), SERIF, 11.5, GREEN, "center")
        text(c, x0, y0 - 3.6 * mm, "%.1f mm" % d, BODY, 5.8, MUTED, "center")
    text(c, M, gtop - 3 * rowh - 4 * mm, "Sizes 4 to 13 in half sizes. The millimetres are the inside diameter.", BODY_I, 8.5, MUTED)
    footer(c, 1)

def band(c, x0, ymid):
    """The cut-out finger band: 14 mm tall at the slot end, tapering to a point; the sizes read at the slot."""
    def h(x): return 14.0 if x <= 14 else 14.0 - 8.0 * (x - 14) / 86.0  # mm, at x mm along the band
    pts = [(0, 7), (14, 7), (100, 3), (108, 0), (100, -3), (14, -7), (0, -7)]
    p = c.beginPath(); p.moveTo(x0, ymid + 7 * mm)
    for px, py in pts[1:]: p.lineTo(x0 + px * mm, ymid + py * mm)
    p.close()
    c.setStrokeColor(GREEN); c.setLineWidth(0.25 * mm); c.setFillColor(PALE); c.drawPath(p, stroke=1, fill=1)
    # the slot
    sx = x0 + 9 * mm
    c.setFillColor(white); c.setLineWidth(0.2 * mm); c.rect(sx, ymid - 5 * mm, 1.2 * mm, 10 * mm, stroke=1, fill=1)
    text(c, sx + 0.6 * mm, ymid + 9.2 * mm, "cut this slot", BODY, 6, MUTED, "center")
    c.setStrokeColor(MUTED); c.setLineWidth(0.2); c.line(sx + 0.6 * mm, ymid + 8.6 * mm, sx + 0.6 * mm, ymid + 7.4 * mm)
    text(c, x0 + 4.6 * mm, ymid - 1.2 * mm, "Wolf’s", SC, 5.5, GREEN, "center", 0.4)
    # the marks, measured from the slot's edge nearest the tip
    ref = sx + 1.2 * mm
    for n, d in SIZES:
        x = ref + around(d) * mm; xm = (x - x0) / mm; hh = h(xm) * mm
        c.setStrokeColor(GREEN)
        if float(n).is_integer():
            c.setLineWidth(0.22 * mm); c.line(x, ymid - hh / 2, x, ymid + hh / 2)
            top = ymid + hh / 2
            text(c, x, top - (2.5 * mm if int(n) % 2 == 0 else 5.0 * mm), name_of(n), SERIF, 6, GREEN, "center")
        else:
            c.setLineWidth(0.18 * mm); c.line(x, ymid - hh / 2, x, ymid - hh / 2 + 2.3 * mm)
    text(c, x0 + 96 * mm, ymid - 0.8 * mm, "through the slot", BODY_I, 4.8, MUTED, "center")
    text(c, x0 + 2 * mm, ymid - 10.5 * mm, "cut along the outline, and the slot", BODY_I, 6.5, MUTED)
    text(c, x0 + 60 * mm, ymid + 10.4 * mm, "the size reads at the slot", BODY_I, 6.5, MUTED, "center")

def page2(c):
    y = header(c, "Measure your finger")
    colw = (W - 2 * M - 12 * mm) / 2
    steps = ["Cut out the band along its outline, and cut the short slot near the wide end.",
             "With the numbers facing out, wrap the band around the base of the finger and push the pointed end through the slot.",
             "Pull it snug but not tight. It should slide back over the knuckle with a little resistance.",
             "Read the size at the edge of the slot. Between two marks? Choose the larger."]
    text(c, M, y, "With the cut-out band", SERIF, 15.5, GREEN)
    rule(c, M, W - M, y - 2.5 * mm, LINE, 0.4)
    yy = y - 10 * mm
    for i, s in enumerate(steps):
        x = M + (i % 2) * (colw + 12 * mm); yl = yy - (i // 2) * 15 * mm
        text(c, x, yl, "%d." % (i + 1), SERIF, 12, BRASS)
        para(c, x + 7 * mm, yl, colw - 7 * mm, s, BODY, 10.5, 14)
    band(c, M + 2 * mm, yy - 41 * mm)
    # with a strip of paper
    y = yy - 64 * mm
    text(c, M, y, "Or with a strip of paper", SERIF, 15.5, GREEN)
    rule(c, M, W - M, y - 2.5 * mm, LINE, 0.4)
    y = para(c, M, y - 9 * mm, W - 2 * M,
             "Wrap a strip of paper or a length of thread around the base of the finger, snug but not tight, and mark where it meets. "
             "Lay it along the ruler and read the millimetres to the mark, then find the size in the list. Between two, choose the larger.", BODY, 10.5, 14.5)
    ruler_mm(c, M, y - 6 * mm, 100)
    # the list: circumference to size, four columns
    ly = y - 18 * mm
    text(c, M, ly, "Around the finger", SC, 9.5, GREEN, "left", 1.2)
    text(c, M + 42 * mm, ly, "Size", SC, 9.5, GREEN, "left", 1.2)
    rows = 7
    for i, (n, d) in enumerate(SIZES):
        col, row = i // rows, i % rows
        x = M + col * 61 * mm; yl = ly - 6 * mm - row * 5.4 * mm
        text(c, x, yl, "%.1f mm" % around(d), BODY, 9.5, INK)
        text(c, x + 42 * mm, yl, name_of(n), SERIF, 10.5, GREEN)
        if col > 0 and row == 0:
            text(c, x, ly, "Around the finger", SC, 9.5, GREEN, "left", 1.2); text(c, x + 42 * mm, ly, "Size", SC, 9.5, GREEN, "left", 1.2)
    # tips
    ty = ly - 6 * mm - rows * 5.4 * mm - 6 * mm
    c.setFillColor(PALE); c.setStrokeColor(LINE); c.setLineWidth(0.4); c.rect(M, M + 6 * mm, W - 2 * M, ty - (M + 6 * mm), stroke=1, fill=1)
    tips = ["Measure at the end of the day, when fingers are at their largest, and not with cold hands.",
            "A band 6 mm or wider fits more snugly: go up a half size.",
            "A large knuckle decides the size: the ring must pass it with a little resistance.",
            "The two hands differ. Measure the finger the ring will live on."]
    ty -= 7 * mm
    text(c, M + 6 * mm, ty, "Good to know", SC, 10, GREEN, "left", 1.4)
    ty -= 6.5 * mm
    for s in tips:
        text(c, M + 6 * mm, ty, "·", SERIF, 11, BRASS)
        ty = para(c, M + 10 * mm, ty, W - 2 * M - 16 * mm, s, BODY, 9.8, 12.5) - 1.5 * mm
    footer(c, 2)

def page3(c):
    y = header(c, "Size chart")
    cols = [("US & Canada", 0), ("Inside diameter", 30 * mm), ("Inside circumference", 66 * mm), ("UK & Australia", 108 * mm), ("Europe", 142 * mm)]
    text(c, M, y, "Every ring we make, in every size", SERIF, 15.5, GREEN)
    rule(c, M, W - M, y - 2.5 * mm, LINE, 0.4)
    y = para(c, M, y - 9 * mm, W - 2 * M,
             "Our sizes are US sizes, 4 to 13 in half sizes. The letter and European sizes are the nearest equivalents; a European size is the inside "
             "circumference in millimetres. When in doubt, go by the millimetres.", BODY, 10.5, 14.5)
    hy = y - 3 * mm
    for label, dx in cols: text(c, M + dx, hy, label, SC, 8.5, MUTED, "left", 1.1)
    rule(c, M, W - M, hy - 2.6 * mm, GREEN, 0.5)
    rh = 7.6 * mm
    for i, (n, d) in enumerate(SIZES):
        ry = hy - 2.6 * mm - (i + 1) * rh
        if i % 2 == 0: c.setFillColor(PALE); c.rect(M, ry, W - 2 * M, rh, stroke=0, fill=1)
        base = ry + 2.3 * mm
        text(c, M + 2 * mm, base, name_of(n), SERIF, 11.5, GREEN)
        text(c, M + cols[1][1], base, "%.2f mm" % d, BODY, 10, INK)
        text(c, M + cols[2][1], base, "%.1f mm" % around(d), BODY, 10, INK)
        text(c, M + cols[3][1], base, UK[i], BODY, 10, INK)
        text(c, M + cols[4][1], base, str(int(round(around(d)))), BODY, 10, INK)
    rule(c, M, W - M, hy - 2.6 * mm - (len(SIZES) + 1) * rh, GREEN, 0.5)
    y = hy - 2.6 * mm - (len(SIZES) + 1) * rh - 10 * mm
    y = para(c, M, y, W - 2 * M, "Prices on the site cover sizes up to 7½; larger sizes take more gold and add a little, which the price shows as you choose. "
             "If the fit is not right, we size the ring for you.", BODY, 10, 13.5, INK)
    y = para(c, M, y - 2 * mm, W - 2 * M, "Or come in and we will measure you in a minute: %s, Monday to Friday 11 to 6, weekends by appointment. %s  ·  %s" % (ADDRESS, PHONE, EMAIL),
             BODY_I, 10, 13.5, MUTED)
    footer(c, 3)

def build(path, pages):
    c = canvas.Canvas(path, pagesize=letter)
    c.setTitle("Wolf’s Fine Jewelry ring sizer"); c.setAuthor("Wolf’s Fine Jewelry"); c.setSubject("Find your ring size: true-size circles, a cut-out band and the size chart")
    for i, fn in enumerate(pages):
        fn(c)
        if i < len(pages) - 1: c.showPage()
    c.save()

if __name__ == "__main__":
    build(OUT, [page1, page2, page3])
    print("wrote", OUT, os.path.getsize(OUT), "bytes; fonts", SERIF, SERIF_I, SC, BODY)
    if "--preview" in sys.argv:
        d = sys.argv[sys.argv.index("--preview") + 1]
        os.makedirs(d, exist_ok=True)
        for i, fn in enumerate([page1, page2, page3]): build(os.path.join(d, "page-%d.pdf" % (i + 1)), [fn])
        print("preview pages in", d)
