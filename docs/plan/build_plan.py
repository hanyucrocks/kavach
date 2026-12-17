# /// script
# requires-python = ">=3.11"
# dependencies = ["reportlab>=4.0", "matplotlib"]
# ///
"""Build docs/kavach-plan-v2.pdf, the revised Kavach plan (draft v2).

    uv run docs/plan/build_plan.py            # writes docs/kavach-plan-v2.pdf
    uv run docs/plan/build_plan.py out.pdf    # somewhere else

The style matches docs/kavach-plan.pdf (ReportLab, DejaVu fonts, A4). matplotlib is
only a dependency because it ships the DejaVu fonts; set KAVACH_FONT_DIR to use
another copy. Three diagrams are reused from the original PDF (docs/plan/img/);
the workflow, architecture, emergency and referral-lifecycle diagrams are drawn
here as vector graphics.

Keep the footer ("Kavach (working name) | ... Page N") and the section headings
("N. Title", numbered from 1) as they are: .claude/skills/plan-check/section.py
finds sections by them.
"""
import os
import sys
from pathlib import Path

from reportlab.graphics.shapes import Drawing, Group, Line, Polygon, Rect, String
from reportlab.lib.colors import HexColor, white
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (BaseDocTemplate, CondPageBreak, Frame, Image, KeepTogether, PageBreak,
                                PageTemplate, Paragraph, Spacer, Table, TableStyle)

HERE = Path(__file__).resolve().parent
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE.parent / "kavach-plan-v2.pdf"

# ---------------------------------------------------------------- fonts and colours
def font_dir() -> Path:
    if os.environ.get("KAVACH_FONT_DIR"):
        return Path(os.environ["KAVACH_FONT_DIR"])
    import matplotlib
    return Path(matplotlib.__file__).parent / "mpl-data" / "fonts" / "ttf"

FD = font_dir()
pdfmetrics.registerFont(TTFont("DejaVuSans", FD / "DejaVuSans.ttf"))
pdfmetrics.registerFont(TTFont("DejaVuSans-Bold", FD / "DejaVuSans-Bold.ttf"))
pdfmetrics.registerFont(TTFont("DejaVuSans-Oblique", FD / "DejaVuSans-Oblique.ttf"))
pdfmetrics.registerFont(TTFont("DejaVuSansMono", FD / "DejaVuSansMono.ttf"))
pdfmetrics.registerFontFamily("DejaVuSans", normal="DejaVuSans", bold="DejaVuSans-Bold",
                              italic="DejaVuSans-Oblique", boldItalic="DejaVuSans-Bold")

TEXT = HexColor("#1B1F24")
NAVY = HexColor("#1F4E79")
MUTED = HexColor("#5B6B7F")
RULE = HexColor("#C5D0DC")
HEAD_FILL = HexColor("#F3F6FA")
BLUE_FILL = HexColor("#E3F0FF")
RED = HexColor("#B03A2E")
RED_FILL = HexColor("#FDECEC")
AMBER = HexColor("#C8891A")
AMBER_FILL = HexColor("#FFF4E0")
GREEN = HexColor("#2E7D4F")
GREEN_FILL = HexColor("#E8F5EC")

PAGE_W, PAGE_H = A4
MARGIN = 18 * mm
FRAME_W = PAGE_W - 2 * MARGIN
FOOTER = ("Kavach (working name)  |  Winter Hacks 2026 plan, draft v2  |  "
          "proposed, not yet agreed by A and B")

# ---------------------------------------------------------------- paragraph styles
def style(name, **kw):
    base = dict(fontName="DejaVuSans", fontSize=10.5, leading=15, textColor=TEXT,
                alignment=TA_LEFT, leftIndent=6)
    base.update(kw)
    return ParagraphStyle(name, **base)

S = {
    "title": style("title", fontName="DejaVuSans-Bold", fontSize=26, leading=32,
                   textColor=NAVY, spaceAfter=6),
    "subtitle": style("subtitle", fontSize=13, leading=18, spaceAfter=12),
    "h1": style("h1", fontName="DejaVuSans-Bold", fontSize=17, leading=22, textColor=NAVY,
                spaceAfter=8, keepWithNext=1),
    "h2": style("h2", fontName="DejaVuSans-Bold", fontSize=12.5, leading=17, textColor=NAVY,
                spaceBefore=10, spaceAfter=4),
    "body": style("body", spaceAfter=6),
    "bullet": style("bullet", leftIndent=20, bulletIndent=9, spaceAfter=2),
    "note": style("note", fontSize=9, leading=12.5, textColor=MUTED, spaceBefore=2, spaceAfter=6),
    "caption": style("caption", fontSize=9, leading=12.5, textColor=MUTED, spaceBefore=4,
                     spaceAfter=6),
    "box": style("box", leftIndent=0, spaceAfter=4),
    "boxsmall": style("boxsmall", leftIndent=0, fontSize=9, leading=12, spaceAfter=0),
    "cell": style("cell", leftIndent=0, fontSize=9, leading=12),
    "cellb": style("cellb", leftIndent=0, fontSize=9, leading=12, fontName="DejaVuSans-Bold"),
    "small": style("small", leftIndent=0, fontSize=8.6, leading=11.2),
    "smallb": style("smallb", leftIndent=0, fontSize=8.6, leading=11.2,
                    fontName="DejaVuSans-Bold"),
    "mono": style("mono", leftIndent=0, fontName="DejaVuSansMono", fontSize=8.2, leading=11),
}

# ---------------------------------------------------------------- flowable helpers
def P(text, s="body"):
    return Paragraph(text, S[s])

def H1(text):
    return [PageBreak(), Paragraph(text, S["h1"])]

def H2(text):
    """A subheading that never sits alone at the foot of a page; the table after it may split."""
    return [CondPageBreak(110), Paragraph(text, S["h2"])]

def bullets(items):
    return [Paragraph(t, S["bullet"], bulletText="•") for t in items]

def note(text):
    return Paragraph(text, S["note"])

def table(rows, widths, small=False, header=True, zebra=None):
    """rows: list of lists of strings (markup allowed). widths: fractions of the frame."""
    body, head = ("small", "smallb") if small else ("cell", "cellb")
    data = []
    for i, row in enumerate(rows):
        st = S[head] if (header and i == 0) else S[body]
        data.append([c if not isinstance(c, str) else Paragraph(c, st) for c in row])
    t = Table(data, colWidths=[w * FRAME_W for w in widths], repeatRows=1 if header else 0)
    cmds = [
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 5),
        ("RIGHTPADDING", (0, 0), (-1, -1), 5),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("LINEBELOW", (0, 0), (-1, -1), 0.4, RULE),
    ]
    if header:
        cmds += [("BACKGROUND", (0, 0), (-1, 0), HEAD_FILL),
                 ("LINEBELOW", (0, 0), (-1, 0), 0.9, NAVY)]
    for r, colour in (zebra or {}).items():
        cmds.append(("BACKGROUND", (0, r), (-1, r), colour))
    t.setStyle(TableStyle(cmds))
    return t

def callout(paras, kind="blue", small=False):
    fill, line = {"blue": (BLUE_FILL, NAVY), "red": (RED_FILL, RED),
                  "amber": (AMBER_FILL, AMBER), "green": (GREEN_FILL, GREEN),
                  "grey": (HEAD_FILL, MUTED)}[kind]
    st = S["boxsmall"] if small else S["box"]
    cell = [p if not isinstance(p, str) else Paragraph(p, st) for p in paras]
    t = Table([[cell]], colWidths=[FRAME_W])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), fill), ("BOX", (0, 0), (-1, -1), 0.8, line),
        ("LEFTPADDING", (0, 0), (-1, -1), 10), ("RIGHTPADDING", (0, 0), (-1, -1), 10),
        ("TOPPADDING", (0, 0), (-1, -1), 7), ("BOTTOMPADDING", (0, 0), (-1, -1), 5)]))
    return t

def mono_box(lines):
    paras = [Paragraph(l.replace(" ", "&nbsp;") or "&nbsp;", S["mono"]) for l in lines]
    t = Table([[paras]], colWidths=[FRAME_W])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), HEAD_FILL), ("BOX", (0, 0), (-1, -1), 0.4, RULE),
        ("LEFTPADDING", (0, 0), (-1, -1), 8), ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6)]))
    return t

def picture(name, width):
    from reportlab.lib.utils import ImageReader
    path = HERE / "img" / name
    iw, ih = ImageReader(str(path)).getSize()
    img = Image(str(path), width=width, height=width * ih / iw)
    img.hAlign = "CENTER"
    return img

# ---------------------------------------------------------------- diagram helpers
KINDS = {  # fill, stroke, stroke width, dashed, text colour
    "n": (HEAD_FILL, MUTED, 0.8, False, TEXT),
    "key": (BLUE_FILL, NAVY, 1.3, False, TEXT),
    "warn": (AMBER_FILL, AMBER, 1.0, False, TEXT),
    "bad": (RED_FILL, RED, 1.0, False, TEXT),
    "ok": (GREEN_FILL, GREEN, 1.2, False, TEXT),
    "plain": (white, MUTED, 0.8, False, TEXT),
    "ext": (white, MUTED, 0.8, True, TEXT),
    "solid": (RED, RED, 1.0, False, white),
}

class Diagram:
    def __init__(self, w, h, scale=1.0):
        self.w, self.h, self.scale = w, h, scale
        self.g = Group()

    def text(self, x, y, s, size=7.2, colour=TEXT, anchor="middle", font="DejaVuSans"):
        self.g.add(String(x, y, s, fontName=font, fontSize=size, fillColor=colour,
                          textAnchor=anchor))

    def lines(self, cx, cy, text, size=7.2, colour=TEXT, anchor="middle"):
        rows = text.split("\n")
        lead = size * 1.22
        for i, row in enumerate(rows):
            y = cy + (len(rows) - 1) * lead / 2 - i * lead - size * 0.35
            self.text(cx, y, row, size, colour, anchor)

    def box(self, cx, cy, w, h, text, kind="n", size=7.2):
        fill, stroke, sw, dashed, tc = KINDS[kind]
        r = Rect(cx - w / 2, cy - h / 2, w, h, rx=5, ry=5, fillColor=fill, strokeColor=stroke,
                 strokeWidth=sw)
        if dashed:
            r.strokeDashArray = [3, 2]
        self.g.add(r)
        self.lines(cx, cy, text, size, tc)
        return dict(cx=cx, cy=cy, w=w, h=h)

    def diamond(self, cx, cy, w, h, text, size=7.2):
        self.g.add(Polygon([cx - w / 2, cy, cx, cy + h / 2, cx + w / 2, cy, cx, cy - h / 2],
                           fillColor=AMBER_FILL, strokeColor=AMBER, strokeWidth=1.0))
        self.lines(cx, cy, text, size)
        return dict(cx=cx, cy=cy, w=w, h=h)

    def cluster(self, x, y, w, h, label, colour=HexColor("#9FB3C8"), label_colour=NAVY):
        r = Rect(x, y, w, h, rx=6, ry=6, fillColor=None, strokeColor=colour, strokeWidth=0.8)
        r.strokeDashArray = [4, 3]
        self.g.add(r)
        self.text(x + 7, y + h - 10, label, 7.4, label_colour, "start")

    def arrow(self, p1, p2, dashed=False, colour=MUTED, label=None, at=None, lcolour=None,
              size=6.6, anchor="middle"):
        x1, y1 = p1
        x2, y2 = p2
        ln = Line(x1, y1, x2, y2, strokeColor=colour, strokeWidth=0.8)
        if dashed:
            ln.strokeDashArray = [3, 2]
        self.g.add(ln)
        dx, dy = x2 - x1, y2 - y1
        d = (dx * dx + dy * dy) ** 0.5 or 1
        ux, uy = dx / d, dy / d
        a, b = 5.0, 2.4
        self.g.add(Polygon([x2, y2, x2 - a * ux + b * uy, y2 - a * uy - b * ux,
                            x2 - a * ux - b * uy, y2 - a * uy + b * ux],
                           fillColor=colour, strokeColor=colour, strokeWidth=0.5))
        if label:
            lx, ly = at or ((x1 + x2) / 2 + 4, (y1 + y2) / 2)
            self.lines(lx, ly, label, size, lcolour or TEXT, anchor)

    def flowable(self):
        d = Drawing(self.w * self.scale, self.h * self.scale)
        self.g.scale(self.scale, self.scale)
        d.add(self.g)
        d.hAlign = "CENTER"
        return d

def top(b): return (b["cx"], b["cy"] + b["h"] / 2)
def bot(b): return (b["cx"], b["cy"] - b["h"] / 2)
def lft(b): return (b["cx"] - b["w"] / 2, b["cy"])
def rgt(b): return (b["cx"] + b["w"] / 2, b["cy"])
def at(b, fx, fy):  # a point on the box, as fractions of width and height from its centre
    return (b["cx"] + fx * b["w"] / 2, b["cy"] + fy * b["h"] / 2)

# ---------------------------------------------------------------- diagrams
def workflow_diagram():
    D = Diagram(493, 650, scale=0.95)
    # Evening
    D.cluster(4, 474, 485, 172, "EVENING (automatic, 6 PM)")
    n1 = D.box(200, 620, 270, 26, "EventBridge Scheduler runs watchlistFn per village\n"
               "Open-Meteo forecast; source and fetch time stored")
    d1 = D.diamond(200, 580, 150, 34, "Tomorrow's minimum?")
    nw = D.box(410, 592, 130, 26, "Above 10°C: no list tonight\nopen referrals continue", "plain")
    nf = D.box(410, 552, 130, 30, "No forecast: tier-1-only list\nlabelled “forecast unavailable”",
               "warn")
    n2 = D.box(200, 536, 270, 26, "Score four dimensions separately, with reasons:\n"
               "environment · vulnerability · health now · uncertainty")
    n3 = D.box(200, 496, 270, 36, "Watch list: tier 1 (acute) first, then tier 2 by score per\n"
               "walking minute within her time budget. Sent once on\n"
               "WhatsApp and shown in the app; every home UNVERIFIED", "key")
    nc = D.box(410, 500, 130, 26, "Homes that don't fit:\nblock view, “not covered”", "plain")
    D.arrow(bot(n1), top(d1))
    D.arrow(rgt(d1), lft(nw), label="above 10°C", at=(308, 593))
    D.arrow(at(d1, 0.55, -0.45), lft(nf), label="missing or stale", at=(292, 544))
    D.arrow(bot(d1), top(n2), label="10°C or lower", at=(232, 556))
    D.arrow(bot(n2), top(n3))
    D.arrow(rgt(n3), lft(nc), dashed=True)
    # Morning
    D.cluster(4, 158, 485, 308, "MORNING (ASHA home visit)")
    m1 = D.box(200, 440, 220, 20, "Visit the next home on the list")
    dr = D.diamond(200, 406, 120, 30, "Person seen?")
    mu = D.box(405, 398, 150, 52, "“Couldn't reach”: UNREACHABLE,\nattempt counted, caregiver asked?\n"
               "Carried to the next list; tier 1\nafter 2 attempts → block view", "warn")
    m2 = D.box(200, 366, 270, 28, "Consent, then winter-readiness check: shelter, bedding,\n"
               "heating, caregiver. Support needed is recorded")
    m3 = D.box(200, 328, 230, 26, "Camera breath count, 60 s\n“Camera on · video not saved”", "key")
    dq = D.diamond(200, 292, 130, 28, "Reading reliable?")
    mr = D.box(405, 300, 150, 30, "Retry with a plain instruction;\nafter 2 refusals: tap count",
               "plain")
    m4 = D.box(200, 255, 270, 28, "Danger-sign checklist (young infant, child or elder).\n"
               "Count alone raises triage → 60 s hand count")
    m5 = D.box(200, 218, 250, 26, "Triage: EMERGENCY / RED / YELLOW / GREEN\n"
               "(published guidelines; danger signs override)", "bad")
    mg = D.box(85, 176, 150, 28, "GREEN: Hindi home-care advice;\nvisit saved, home VERIFIED")
    mc = D.box(280, 176, 170, 28, "RED / YELLOW: case card saved;\nReferralFlow starts (once)", "key")
    D.arrow(bot(n3), top(m1))
    D.arrow(bot(m1), top(dr))
    D.arrow(rgt(dr), lft(mu), label="no", at=(300, 410))
    D.arrow(bot(dr), top(m2), label="yes", at=(212, 386))
    D.arrow(bot(m2), top(m3))
    D.arrow(bot(m3), top(dq))
    D.arrow(rgt(dq), lft(mr), label="no", at=(300, 296))
    D.arrow(top(mr), at(m3, 1, 0), dashed=True)
    D.arrow(bot(dq), top(m4), label="yes", at=(212, 274))
    D.arrow(bot(m4), top(m5))
    D.arrow(at(m5, -0.6, -1), top(mg))
    D.arrow(at(m5, 0.5, -1), top(mc))
    # Health centre and emergency
    D.cluster(4, 40, 330, 110, "HEALTH CENTRE (CHO)")
    h1 = D.box(170, 122, 300, 26, "Case alert on the CHO's WhatsApp (sent once)\n"
               "and in the block view, by triage and wait")
    h2 = D.box(95, 80, 170, 30, "CHO taps: bring today / home\ncare / send to doctor (pathway)")
    h3 = D.box(255, 80, 140, 30, "No reply within SLA?\nblock officer alerted", "warn")
    h4 = D.box(170, 18, 330, 30, "ASHA hears the reply in Hindi. 48 h follow-up visit:\n"
               "care received? COMPLETED, or NOT_COMPLETED with a reason", "ok")
    D.arrow(bot(mc), at(h1, 0.6, 1))
    D.arrow(at(h1, -0.5, -1), top(h2))
    D.arrow(at(h1, 0.5, -1), top(h3), dashed=True)
    D.arrow(bot(h2), at(h4, -0.45, 1))
    D.arrow(bot(h3), at(h4, 0.5, 1), dashed=True)
    D.cluster(342, 40, 147, 110, "EMERGENCY (skips the queue)", colour=HexColor("#E3A49C"),
              label_colour=RED)
    e1 = D.box(415, 112, 136, 30, "Full-screen emergency mode\n108 / 102 / 112 + first aid", "bad")
    e2 = D.box(415, 68, 136, 30, "CHO + block officer alerted\nat once; 2-hour check")
    D.arrow(rgt(m5), at(e1, 0.15, 1), colour=RED, label="emergency sign\nor button",
            at=(378, 196), lcolour=RED)
    D.arrow(bot(e1), top(e2))
    return D.flowable()

def architecture_diagram():
    D = Diagram(493, 330, scale=0.86)
    D.cluster(8, 250, 250, 76, "Clients on AWS Amplify (HTTPS)")
    app = D.box(80, 280, 130, 44, "ASHA app (PWA)\ncamera capture, Hindi,\n"
                "emergency mode, offline queue", "key", 6.9)
    blk = D.box(200, 280, 92, 34, "Block view\n(CHO, block officer)", "n", 6.9)
    wa = D.box(405, 305, 150, 28, "WhatsApp on ASHA, CHO\nand block officer phones", "ok", 6.9)
    meta = D.box(405, 250, 150, 28, "Meta WhatsApp Cloud API\n(external, test number)", "ext", 6.9)
    api = D.box(150, 215, 130, 28, "Amazon API Gateway\n(HTTP API)", "warn", 6.9)
    login = D.box(42, 215, 66, 28, "Login (Cognito)\nproposed: D1", "ext", 6.4)
    D.cluster(8, 98, 477, 92, "AWS Lambda (Python 3.13, arm64)")
    labels = [("measureFn\nbreath count\n+ quality gate", "key"),
              ("watchlistFn\n4 dimensions\n+ tiers", "n"),
              ("visitsFn\nvisits, triage,\nreadiness", "n"),
              ("referralsFn\nblock view,\noutcomes", "n"),
              ("emergencyFn\nalerts,\n2 h check", "bad"),
              ("waSendFn\nsend_whatsapp()\nsent once", "ok"),
              ("waWebhookFn\nbutton taps", "ok")]
    fns = []
    for i, (t, k) in enumerate(labels):
        fns.append(D.box(46 + i * 67.3, 142, 62, 44, t, k, 6.4))
    ddb = D.box(70, 42, 120, 38, "Amazon DynamoDB\nPeople, Staff, Visits, Referrals,\n"
                "WatchLists, WaEvents", "n", 6.6)
    om = D.box(172, 42, 66, 30, "Open-Meteo\n(external)", "ext", 6.6)
    sfn = D.box(272, 42, 110, 38, "AWS Step Functions\nReferralFlow (task\ntoken, SLA, 48 h wait)",
                "ok", 6.6)
    misc = D.box(378, 42, 80, 38, "Polly → S3\nParameter Store\nCloudWatch", "ext", 6.6)
    sch = D.box(452, 42, 62, 38, "EventBridge\nScheduler\n(6 PM IST)", "ok", 6.6)
    D.arrow(at(app, 0.2, -1), at(api, -0.3, 1), label="motion signal\n(no video)", at=(76, 238))
    D.arrow(bot(blk), at(api, 0.4, 1))
    D.arrow(lft(meta), rgt(api), dashed=True, label="webhook", at=(280, 240))
    D.arrow(bot(wa), top(meta), label="messages,\nbutton taps", at=(440, 278))
    D.arrow(top(meta), bot(wa))
    D.arrow(bot(api), (150, 190), label="all routes", at=(178, 196))
    D.arrow(top(fns[5]), at(meta, -0.1, -1), label="send", at=(395, 205))
    D.arrow((70, 98), top(ddb), label="all functions\nread/write", at=(102, 82))
    D.arrow(bot(fns[1]), top(om))
    D.arrow(bot(fns[2]), at(sfn, -0.4, 1), label="RED / YELLOW", at=(244, 86))
    D.arrow(at(sfn, 0.6, 1), bot(fns[5]), dashed=True, colour=GREEN, label="notify\n(task token)",
            at=(300, 84), lcolour=GREEN)
    D.arrow(bot(fns[6]), at(sfn, 0.95, 1), label="SendTaskSuccess", at=(430, 104), anchor="start")
    D.arrow(top(sch), (452, 98), label="6 PM: runs\nwatchlistFn", at=(446, 78), anchor="end")
    return D.flowable()

def emergency_diagram():
    D = Diagram(493, 240)
    btn = D.box(130, 220, 140, 28, "EMERGENCY button\n(always on screen)", "bad")
    sign = D.box(345, 220, 250, 36, "Emergency sign ticked: not breathing, struggling,\n"
                 "blue lips, cannot be woken, fitting now,\nvery cold and unresponsive", "bad")
    e1 = D.box(246, 170, 300, 24, "E1  Full-screen emergency mode (works offline)", "solid", 7.8)
    e2 = D.box(85, 117, 160, 40, "E2  Call buttons 108 / 102 / 112\n(per state; DEMO number in\n"
               "demo mode) open the dialer")
    e3 = D.box(246, 117, 150, 40, "E3  Hindi first aid\ncold: Delhi DGHS advisory\n"
               "other: First Aid Manual script")
    e4 = D.box(408, 117, 160, 40, "E4  WhatsApp alert to CHO +\nblock officer at once, sent\n"
               "once (skips queue and SLA)", "ok")
    e5 = D.box(170, 62, 170, 28, "E5  ASHA taps “Called 108”;\nthe time is stamped in the alert")
    e6 = D.box(395, 62, 150, 28, "Nearest 24-hour facility\n(cut for the MVP, cut #2)", "ext")
    e7 = D.box(170, 16, 260, 28, "E7  2 hours later: “Reached hospital?”\n"
               "no answer → CHO and block officer reminded", "warn")
    D.arrow(bot(btn), at(e1, -0.4, 1))
    D.arrow(bot(sign), at(e1, 0.4, 1))
    D.arrow(at(e1, -0.6, -1), top(e2))
    D.arrow(bot(e1), top(e3))
    D.arrow(at(e1, 0.6, -1), top(e4))
    D.arrow(bot(e2), at(e5, -0.5, 1))
    D.arrow(at(e4, -0.6, -1), rgt(e5), dashed=True, label="update", at=(300, 86))
    D.arrow(rgt(e5), lft(e6), dashed=True)
    D.arrow(bot(e5), top(e7))
    return D.flowable()

def referral_lifecycle_diagram():
    D = Diagram(493, 118)
    s0 = D.box(48, 78, 86, 30, "Case card saved\n(RED or YELLOW)", "key", 6.8)
    s1 = D.box(145, 78, 90, 30, "PENDING_CHO\nalert sent, token saved", "n", 6.6)
    s2 = D.box(243, 78, 90, 30, "ADVISED\npathway recorded", "n", 6.8)
    s3 = D.box(340, 78, 88, 30, "FOLLOW_UP_DUE\n48 h (demo: 2 min)", "n", 6.6)
    ok = D.box(440, 96, 94, 34, "COMPLETED\ncare confirmed at the\nfollow-up visit", "ok", 6.6)
    no = D.box(440, 40, 94, 34, "NOT_COMPLETED\n+ reason: transport, fog,\ncost, refused, other",
               "bad", 6.4)
    esc = D.box(193, 18, 112, 28, "ESCALATED_SLA\nblock officer alerted", "warn", 6.6)
    D.arrow(rgt(s0), lft(s1))
    D.arrow(rgt(s1), lft(s2), label="CHO taps", at=(194, 98))
    D.arrow(rgt(s2), lft(s3))
    D.arrow(at(s3, 1, 0.3), lft(ok))
    D.arrow(at(s3, 1, -0.3), lft(no))
    D.arrow(bot(s1), at(esc, -0.4, 1), dashed=True, label="no reply\nin SLA", at=(127, 46))
    D.arrow(at(esc, 0.5, 1), bot(s2), dashed=True, label="CHO or officer\nanswers", at=(278, 44))
    return D.flowable()

# ---------------------------------------------------------------- page furniture
def on_page(canvas, doc):
    canvas.saveState()
    canvas.setFillColor(MUTED)
    canvas.setFont("DejaVuSans", 8)
    canvas.drawString(MARGIN, 10 * mm, FOOTER)
    canvas.drawRightString(PAGE_W - MARGIN, 10 * mm, f"Page {doc.page}")
    canvas.setStrokeColor(RULE)
    canvas.setLineWidth(0.4)
    canvas.line(MARGIN, 14 * mm, PAGE_W - MARGIN, 14 * mm)
    canvas.restoreState()

class Doc(BaseDocTemplate):
    def __init__(self, path):
        super().__init__(str(path), pagesize=A4, leftMargin=MARGIN, rightMargin=MARGIN,
                         topMargin=MARGIN, bottomMargin=MARGIN,
                         title="Kavach: Winter Hacks 2026 plan, draft v2",
                         author="Team Kavach",
                         subject="Revised plan: v1 plus PLAN-CHANGES rows 1-27 and the 17 Dec "
                                 "product prompt. Proposed, not agreed.")
        frame = Frame(MARGIN, 16 * mm, FRAME_W, PAGE_H - MARGIN - 16 * mm, id="f",
                      leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0)
        self.addPageTemplates([PageTemplate("p", [frame], onPage=on_page)])
        self._n = 0

    def afterFlowable(self, f):
        if isinstance(f, Paragraph) and f.style.name == "h1":
            self._n += 1
            key = f"s{self._n}"
            self.canv.bookmarkPage(key)
            self.canv.addOutlineEntry(f.getPlainText(), key, level=0)

# ---------------------------------------------------------------- content
def cover():
    out = [P("Kavach", "title"),
           P("A winter shield for children and elders, run from the ASHA worker's phone. "
             "Revised plan (draft v2) for Winter Hacks 2026 (Dec 17–20), team of two.",
             "subtitle"),
           callout([
               "<b>Draft v2: proposed, not agreed.</b> Written on Thu 17 Dec, evening, in "
               "Member B's session. It folds in PLAN-CHANGES rows 1–16, A's PLAN-UPDATE.md "
               "(rows 17–27, branch a/plan-update) and the product prompt of 17 Dec. Until both "
               "members agree, the baseline stays kavach-plan.pdf and SPEC.md does not change. "
               "Section 16 lists every change and the decisions still open."], "amber", True),
           Spacer(1, 8),
           callout([
               "<b>Pitch.</b> Tonight drops to 5°C. At 6 PM the ASHA gets a WhatsApp list of the "
               "homes to check first, and why: acute cases first, then the most vulnerable homes "
               "she can reach. Next morning she checks each home's winter readiness, her phone "
               "camera counts each patient's breaths in 60 seconds, and a danger-sign checklist "
               "sets the triage. The case reaches the CHO on WhatsApp; one tap sends the advice "
               "back to her in Hindi, and Kavach follows the case until care is confirmed. A home "
               "nobody answered is never marked safe. In an emergency the app goes straight to "
               "the ambulance numbers and alerts the CHO and block officer at once.",
               "<b>The hard part.</b> Measuring breathing reliably from a shaky phone camera; "
               "deciding who is most at risk before a cold night when she only has a few hours; "
               "and making sure nobody drops out between the list, the visit and the care.",
               "<b>AWS.</b> Amplify, API Gateway, Lambda, DynamoDB, Step Functions, EventBridge "
               "Scheduler, Polly and Systems Manager Parameter Store, in ap-southeast-2 (Sydney). "
               "The account is on the Paid plan and runs on its credits, with a budget alert "
               "(rows 14 and 16). WhatsApp runs through Meta's Cloud API on a free test number "
               "[19]."]),
           Spacer(1, 6),
           *H2("Why this wins attention")]
    out += bullets([
        "<b>Real winter problem, real users.</b> Pneumonia causes 16.31% of deaths in Indian "
        "children under five [2]; UP, Bihar, MP and Rajasthan account for over half of reported "
        "cases [17]. The government's SAANS campaign runs every November to February, with ASHAs "
        "doing home visits [1], and India has more than 10.40 lakh ASHAs [7]. Cold-wave "
        "advisories name the elderly and children among the most vulnerable [9].",
        "<b>The first mile is broken, not the doctor link.</b> eSanjeevani has passed 50 crore "
        "teleconsultations through 1.42 lakh+ village health centres [12], where a community "
        "health officer (CHO) does the first assessment [13]. Kavach fixes the doorstep step "
        "before the centre, and does not duplicate teleconsultation.",
        "<b>Counting breaths by eye is unreliable.</b> Health workers' counts matched the "
        "reference within ±3 breaths only 47% of the time (median) [3]. Automated counters such "
        "as UNICEF ARIDA [5] have not solved it: in a trial of four devices, none agreed well "
        "with the reference [6].",
        "<b>It closes the loop.</b> Every listed home ends VERIFIED or stays visible as "
        "UNVERIFIED or UNREACHABLE; every referral ends COMPLETED or NOT_COMPLETED with a "
        "reason. Silence never counts as safe.",
        "<b>A demo with real people.</b> The team plays the roles, captioned as a recreated "
        "scene, so every screen is real software on a real body. No child is filmed.",
    ])
    return out

def s1():
    build_cut = [*H2("What we build vs what we cut"),
             table([
                 ["Building (must work end to end)", "Not building (cut or planned)"],
                 ["Breath counter: consent, quality gate, live wave, tap count to retry or confirm",
                  "Pulse from the camera; AI summaries of voice notes"],
                 ["Danger signs + 4-level triage from published guidelines",
                  "Diagnosis of any kind; doctor booking or teleconsultation"],
                 ["Cold-night watch list: four risk dimensions, tiers, forecast freshness",
                  "eSanjeevani, 108 or IMD integrations (no API is assumed)"],
                 ["Home check status: UNVERIFIED, VERIFIED, UNREACHABLE",
                  "Distributing blankets or medicine (Kavach records requests only)"],
                 ["Winter-readiness check and “support needed”", "Languages other than Hindi"],
                 ["Case card → CHO on WhatsApp → Hindi reply → follow-up to completion",
                  "SMS, IVR and missed calls (SMS needs TRAI DLT registration)"],
                 ["Step Functions referral flow: SLA escalation + 48 h follow-up",
                  "Map of the block (only if ahead: P2)"],
                 ["Emergency mode: call buttons, first aid, alerts, 2-hour check",
                  "Nearest-facility route (cut #2)"],
                 ["Block view: counts and lists for the CHO and block officer",
                  "Heatwave and flood modules (the design leaves room; not built)"],
             ], [0.53, 0.47], small=True)]
    out = H1("1. The idea in full")
    out += [P("Kavach links the person who is sick at home to the doctor through the person who "
              "already visits every home: the ASHA worker. It covers the illnesses that rise in "
              "winter in the two groups hit hardest, young children (pneumonia and other chest "
              "infections) and elders (chest infections and cold injury such as hypothermia). "
              "It works one step before the health centre: it decides who to check, checks the "
              "home and the person, and follows each case until care is confirmed.")]
    out += build_cut
    out += [
            *H2("Who uses it"),
            table([
                ["Person", "What they do in Kavach", "Where"],
                ["ASHA worker", "Gets the cold-night watch list, checks homes, counts breaths, "
                 "ticks danger signs, sends case cards, marks homes she couldn't reach, hears "
                 "the CHO's reply, records follow-ups, starts an emergency",
                 "Kavach app (PWA) + WhatsApp"],
                ["CHO at the health centre", "Receives case alerts, chooses the care pathway with "
                 "one tap, sees unreached and uncovered homes",
                 "WhatsApp + block view"],
                ["Block officer", "Gets SLA escalations and emergency alerts; sees counts, "
                 "unreached homes and referral outcomes", "WhatsApp + block view"],
                ["Families", "Get a measured count, a clear decision and Hindi advice. They need "
                 "no phone: the ASHA brings Kavach to the door", "In person, through the ASHA"],
                ["Partners (panchayat, NGOs, departments)", "Act on “support needed” requests "
                 "outside Kavach. Kavach records the request; it never distributes anything",
                 "Planned: a shared list"],
            ], [0.2, 0.55, 0.25]),
            *H2("The eight features"),
            table([
                ["#", "Feature", "What it does"],
                ["1", "Cold-night watch list", "At 6 PM, if tomorrow's minimum is 10°C or lower, "
                 "scores four risk dimensions separately, puts acute cases first and fills her "
                 "time budget, with reasons; shows the forecast's source and age"],
                ["2", "Home check status", "Every listed home is UNVERIFIED until someone sees "
                 "the person; “Couldn't reach” records UNREACHABLE and carries the home forward"],
                ["3", "Winter-readiness check", "Shelter, bedding and warm clothes, heating "
                 "safety, outdoor exposure, caregiver; “support needed” is recorded"],
                ["4", "Camera breath counter", "Consent, then 60 s of video becomes a motion "
                 "signal on the phone; the cloud counts two ways and refuses with a reason when "
                 "unsure; tap count to retry or confirm"],
                ["5", "Danger signs and triage", "Young-infant, child and elder checklists from "
                 "SAANS, F-IMNCI and the DGHS advisory; EMERGENCY / RED / YELLOW / GREEN; any "
                 "danger sign at least RED"],
                ["6", "Referral loop to completion", "Case card → CHO on WhatsApp → one-tap "
                 "pathway → ASHA hears it in Hindi; SLA escalation; the 48-hour follow-up "
                 "records whether care was received"],
                ["7", "Emergency path", "Full-screen mode, 108 / 102 / 112 call buttons, Hindi "
                 "first aid, instant alert to CHO and block officer, 2-hour check"],
                ["8", "Block view", "Counts and lists for the CHO and block officer: verified, "
                 "unreached, open and completed referrals, support needed, ASHA workload"],
            ], [0.05, 0.25, 0.70]),
            note("WhatsApp carries the watch list, case alerts, replies, reminders and emergency "
                 "alerts. The camera stays in the app."),
            *H2("What Kavach is not")]
    out += bullets([
        "<b>Not a diagnosis.</b> It is a counting aid for the WHO fast-breathing method plus a "
        "checklist. Its rules come from published guidelines and have not been reviewed by a "
        "clinician; danger signs always win.",
        "<b>Not new telemedicine.</b> The CHO and eSanjeevani already exist. When a doctor is "
        "needed, the CHO arranges it outside Kavach and Kavach records it. No API is assumed.",
        "<b>Not a replacement for 108.</b> In an emergency the app's first job is to get the "
        "ambulance called, not to send data.",
        "<b>Not a distributor.</b> It records that a home needs blankets or warm clothes; "
        "partners deliver.",
        "<b>No video leaves the phone.</b> Only about 1,800 numbers per reading are sent; "
        "messages carry first names and household codes only.",
    ])
    return out

def s2():
    out = H1("2. Improvements from the reviews")
    out += [P("The 13 changes made after judging the idea against the Winter Hacks criteria. "
              "They still stand; v2 amends #6 and #13 (marked), and section 16 lists the v2 "
              "changes."),
            table([
                ["#", "Improvement", "What changes", "Why it helps"],
                ["1", "Referral SLA and escalation", "Step Functions pauses on a task token "
                 "until the CHO replies; no reply in time escalates to the block officer. A "
                 "48 h wait then creates a follow-up.", "Closes the loop; a visible, AWS-native "
                 "showpiece."],
                ["2", "Danger signs override the count", "Any danger sign makes the case RED "
                 "whatever the breath count.", "Safety first; matches how health workers are "
                 "trained."],
                ["3", "Validation matched to the human benchmark", "Report the share of readings "
                 "within ±2, ±3 and ±5 breaths, the measure used for health workers (39%, 47%, "
                 "67%) [3].", "One headline number judges remember."],
                ["4", "Watch list as a time-budgeted route", "Only on cold nights; ranked by risk "
                 "per minute of walking within 3 hours; reasons shown per home.",
                 "Realistic for one ASHA; avoids alert fatigue."],
                ["5", "Phone sends a signal, not video", "The phone turns frames into ~1,800 "
                 "numbers; the Python Lambda does the maths.", "Privacy; AWS doing real work."],
                ["6", "Quality gate with reasons + fallback", "Refuse with a reason (phone "
                 "moving, person moving, weak signal). <b>v2:</b> the camera stays whatever the "
                 "Fri 12:00 go/no-go shows; tap counting is the fallback for one bad reading and "
                 "the way to confirm a count (row 17).", "No confident wrong numbers."],
                ["7", "API contract on Day 1 at 9 AM", "Freeze request and response shapes "
                 "before splitting up.", "Both build in parallel."],
                ["8", "Demo mode for timers", "48 h wait becomes 2 min, SLA becomes 1 min, "
                 "through one setting.", "The whole loop fits on camera."],
                ["9", "Accessible triage", "Colour + icon + word, Hindi audio for every result, "
                 "3-screen ASHA flow.", "Design and usability; colour-blind safe."],
                ["10", "Name check", "“Kavach” is also Indian Railways' train-safety system. "
                 "Still open (row 5).", "Avoids confusion."],
                ["11", "EMERGENCY tier above RED", "Always-visible button plus auto-trigger on "
                 "emergency signs: call buttons, first aid, instant alerts, 2-hour check "
                 "(section 9).", "A safety story judges will ask about."],
                ["12", "WhatsApp for every alert and reply", "Watch list, case alerts with 3 "
                 "buttons, replies, reminders and emergency alerts on WhatsApp (section 10).",
                 "Zero install for CHOs; the strongest demo moment."],
                ["13", "CHO dashboard becomes read-only", "The CHO replies from WhatsApp. "
                 "<b>v2:</b> the dashboard becomes the block view: lists and counts for the CHO "
                 "and block officer, still with the backup reply button (section 16).",
                 "Saves hours that pay for WhatsApp."],
            ], [0.05, 0.22, 0.45, 0.28], small=True)]
    return out

def s3():
    out = H1("3. Workflow at a glance")
    out += [P("One loop: a cold-night forecast decides who to visit, the visit checks the home "
              "and the person, and the referral comes back answered and followed up. "
              "Emergencies leave the loop at once."),
            workflow_diagram(),
            P("Dashed arrows are fallbacks: a retry when the reading is unreliable, an escalation "
              "when the CHO does not reply in time, and homes that don't fit tonight's time.",
              "caption")]
    return out

def s4():
    out = H1("4. Workflow, step by step")
    out += [P("What happens, who sees it and which part of the system does it, in order."),
            table([
                ["#", "When / who", "What happens", "Under the hood"],
                ["1", "6:00 PM, automatic", "The nightly check starts for each village",
                 "EventBridge Scheduler → watchlistFn"],
                ["2", "6 PM, automatic", "Reads tomorrow's minimum, with source and fetch time; "
                 "continues at 10°C or lower; no forecast → tier-1-only list",
                 "Open-Meteo forecast API"],
                ["3", "6 PM, automatic", "Scores four dimensions; tier 1 (acute) first, then tier 2 "
                 "within her time budget; the rest → “not covered”",
                 "watchlistFn → DynamoDB WatchLists"],
                ["4", "6 PM, ASHA", "WhatsApp, once: “Kal raat 5°C. Pehle in gharon mein "
                 "jaayein…” with a link to open Kavach", "waSendFn → Meta Cloud API (template; "
                 "waSentAt)"],
                ["5", "Morning, ASHA", "Opens the list (every home UNVERIFIED) and goes to the "
                 "first home", "Amplify PWA; GET /watchlist, /people"],
                ["6", "ASHA", "Nobody there or refused: “Couldn't reach” → UNREACHABLE, attempt "
                 "counted", "POST /visits (UNREACHABLE)"],
                ["7", "ASHA", "Consent; winter-readiness check; support needed recorded",
                 "ASHA app → People.homeRisk"],
                ["8", "ASHA", "Taps the tummy, holds the phone 60 s; “Camera on · video not "
                 "saved”; a live wave shows the breathing", "Phone: frames → motion signal "
                 "(no video)"],
                ["9", "Cloud", "Counts two ways: a count, or a refusal with an instruction; after "
                 "2 refusals, tap counting", "POST /measure → measureFn"],
                ["10", "ASHA", "Ticks the danger-sign checklist (young infant, child or elder)",
                 "ASHA app"],
                ["11", "App", "Triage. If the count alone raises it, a 60 s hand count "
                 "confirms; the higher count wins", "Rules in visitsFn, mirrored offline"],
                ["12", "GREEN", "Home-care advice played in Hindi; visit saved; home VERIFIED",
                 "Polly clip from S3; POST /visits"],
                ["13", "RED / YELLOW", "Case card saved; the referral workflow starts, once per "
                 "visit", "visitsFn → Step Functions"],
                ["14", "CHO", "Case alert on WhatsApp with 3 buttons; also in the block view",
                 "NotifyCHO → waSendFn (task token saved)"],
                ["15", "CHO", "Taps Aaj laayein, Ghar par dekhbhaal or Doctor ko bhejein; the "
                 "pathway is recorded",
                 "Meta webhook → waWebhookFn → SendTaskSuccess"],
                ["16", "If no reply", "SLA runs out (2 h RED, 12 h YELLOW; 1 min in demo "
                 "mode): block officer alerted", "Timeout branch → waSendFn"],
                ["17", "ASHA", "Gets the reply on WhatsApp and hears it in Hindi",
                 "RecordAdvice; Polly"],
                ["18", "48 h later", "Follow-up reminder; the recheck visit records COMPLETED, "
                 "or NOT_COMPLETED with a reason", "FollowUpDue; POST /visits"],
            ], [0.05, 0.15, 0.5, 0.3], small=True),
            Spacer(1, 4),
            callout(["<b>Emergency branch, at any step.</b> The EMERGENCY button or an emergency "
                     "sign opens full-screen emergency mode (works offline) → call buttons for "
                     "108 / 102 / 112 → Hindi first aid → CHO and block officer alerted at once "
                     "→ “Called 108” time-stamped → 2-hour “Reached hospital?” check (section 9)."
                     ], "red", True),
            note("Offline: steps 6, 7, 10–12 and emergency mode work without a connection; visits "
                 "wait in the queue. The camera count needs one; offline, the app offers tap "
                 "counting.")]
    return out

def s5():
    out = H1("5. System architecture")
    out += [P("Serverless and event-driven: nothing runs unless an ASHA, a CHO, a WhatsApp button "
              "tap or the nightly schedule triggers it. v2 adds fields, not services."),
            architecture_diagram(),
            table([
                ["Service", "Job in Kavach", "Why it is needed (not decoration)"],
                ["Amplify Hosting", "Serves the ASHA app and the block view over HTTPS",
                 "Phone cameras only work in the browser over HTTPS"],
                ["API Gateway (HTTP API)", "One front door for both apps and the WhatsApp "
                 "webhook", "Routing, throttling, a public HTTPS URL for Meta"],
                ["Lambda (Python 3.13, arm64)", "measureFn, watchlistFn, visitsFn, referralsFn, "
                 "emergencyFn, waSendFn, waWebhookFn", "The breath maths and all logic; pay only "
                 "per call"],
                ["DynamoDB", "People, Staff, Visits, Referrals, WatchLists, WaEvents",
                 "Fast key lookups by person, village, status"],
                ["Step Functions (Standard)", "ReferralFlow state machine", "Waits for the CHO, "
                 "enforces the SLA, waits 48 h, reminds"],
                ["EventBridge Scheduler", "Runs the cold-night check at 6 PM IST (the time is a "
                 "template setting)", "The list must exist before she plans her morning"],
                ["Polly → S3", "Hindi audio for instructions, results, replies, first aid",
                 "Low-literacy users hear every result"],
                ["Systems Manager Parameter Store", "Meta token, phone number ID, app secret, "
                 "verify token", "Secrets never sit in the repo"],
                ["CloudWatch", "Logs and metrics; never request bodies or phone numbers",
                 "Debugging; webhook checks"],
                ["Meta WhatsApp Cloud API (external)", "Sends templates and buttons; posts taps "
                 "to the webhook", "Free test number"],
            ], [0.27, 0.4, 0.33], small=True),
            note("Not used: Amazon Location (cut #2), SNS (WhatsApp covers notifications), Node.js "
                 "or Express (the Python stack is deployed). Cognito is decision D1. Usage comes "
                 "out of the account's credits; budget alert at about $10 (row 16).")]
    return out

def s6():
    out = H1("6. Hard part A: counting breaths from a shaky phone")
    out += [P("The breath is a few millimetres of movement; the hand shake is bigger. The pipeline "
              "cancels the shake on the phone, then the cloud counts two independent ways and "
              "refuses to answer when they disagree. The camera stays in the MVP whatever "
              "happens (row 17)."),
            picture("breath_pipeline.png", FRAME_W),
            *H2("What v2 adds around the counter (rows 17–19)"),
            table([
                ["Step", "What happens", "Where"],
                ["Consent", "The family agrees before the camera opens; the time is saved",
                 "Capture module (A)"],
                ["Indicator", "“Camera on · video not saved” while recording. Frames are "
                 "processed in memory and dropped", "Capture module (A)"],
                ["Preflight", "2 s check of light and texture: “turn the torch on”, “show the "
                 "tummy's edge”. These reasons stay on the phone", "Capture module (A)"],
                ["Retry", "Each refusal comes with a plain instruction; after 2 refusals the app "
                 "offers tap counting", "Measure screen (B)"],
                ["Verify", "If the count alone would raise the triage, a 60 s hand count; the "
                 "higher count wins and the CHO sees both", "Tap counter (A), result (B)"],
            ], [0.14, 0.6, 0.26], small=True),
            *H2("Classification after a reliable count"),
            table([
                ["ageGroup", "Who", "Fast breathing", "Source"],
                ["lt2m", "Young infant, under 2 months", "60 or more per minute",
                 "SAANS [2]; F-IMNCI [30]"],
                ["2to12m", "Child, 2–12 months", "50 or more", "SAANS; F-IMNCI"],
                ["1to5y", "Child, 1–5 years", "40 or more", "SAANS; F-IMNCI"],
                ["60to74y, 75plus", "Elder, 60 and over", "30 or more", "CRB-65 (NICE) [31]"],
            ], [0.17, 0.3, 0.2, 0.33], small=True),
            Spacer(1, 4),
            table([
                ["Triage", "Rule (from published guidelines; not reviewed by a clinician)",
                 "What the ASHA hears"],
                ["EMERGENCY", "Any emergency sign (not breathing, struggling, blue lips, cannot be "
                 "woken, fitting now, very cold and unresponsive), or the EMERGENCY button",
                 "Call the ambulance now; first aid (section 9)"],
                ["RED", "Any danger sign for the age group; or under 2 months with fast "
                 "breathing; or a child over 70 per minute", "Go to the health centre now"],
                ["YELLOW", "Fast breathing for age, no danger sign", "Go to the health centre "
                 "today. The CHO has the case"],
                ["GREEN", "Normal count, no danger sign", "Home-care advice; come back if worse, "
                 "or in 5 days if not better"],
            ], [0.13, 0.57, 0.30], small=True,
                zebra={1: RED_FILL}),
            Spacer(1, 6),
            callout(["<b>Fri 12:00 go/no-go, redefined (row 17).</b> A live count within ±3/min "
                     "of the metronome makes the camera the main method in the demo. If it "
                     "fails, the demo loop runs on tap counting so nothing waits; the camera "
                     "stays in the app and the video, labelled experimental, and camera work "
                     "continues until Sat 14:00. Never: remove the camera, or claim accuracy the "
                     "validation table doesn't show."], "amber", True),
            note("A camera count never triggers EMERGENCY on its own, and is never the only "
                 "evidence for a referral. Each reading stores consentAt, method, quality, "
                 "refusals[] (the retry count), manualBpm, verification and algoVersion, with "
                 "the worker's id (section 11).")]
    return out

def s7():
    out = H1("7. Hard part B: who to check first before a cold night")
    out += [P("One rural ASHA covers about 1,000 people [8] and has a few morning hours. The "
              "watch list picks the homes she can actually reach, puts acute cases first, and "
              "says why."),
            *H2("Trigger and forecast")]
    out += bullets([
        "At 6 PM IST, EventBridge Scheduler runs watchlistFn for every village.",
        "watchlistFn reads tomorrow's forecast from Open-Meteo [32] and stores its source, fetch "
        "time and place. The app shows them, and says a home can be colder than the forecast.",
        "A list is made on cold nights only: minimum 10°C or lower in the plains, the IMD "
        "cold-wave reference as summarised in [11]. Maximum, apparent temperature, wind, "
        "humidity and consecutive cold nights are shown as context, not scored: no source gives "
        "thresholds for them (P2, A).",
        "No forecast is not a warm night: a tier-1-only list is made, labelled “forecast "
        "unavailable”. In demo mode a forecast can be passed in, labelled “Simulated forecast”.",
    ])
    out += [*H2("Four risk dimensions, kept apart (row 20)"),
            table([
                ["Dimension", "Inputs", "What it does"],
                ["Environment", "Tomorrow's minimum; official IMD warnings are planned (no API "
                 "assumed)", "Decides whether a list is made; sets the cold multiplier"],
                ["Vulnerability", "Age band, chronic illness; shelter, bedding, heating, outdoor "
                 "exposure, caregiver", "Points × the cold multiplier"],
                ["Health now", "Fast breathing or a danger sign in the last 7 days; open "
                 "referral or follow-up due; last triage RED or YELLOW", "Puts the person in "
                 "tier 1"],
                ["Uncertainty", "Not seen for 7+ days; missing details; last attempt "
                 "UNREACHABLE; a refused or disputed reading; stale forecast",
                 "Adds a “check” reason and a few points. Never lowers priority"],
            ], [0.17, 0.5, 0.33], small=True),
            *H2("Scoring (weights are the team's choice, labelled as such; rules.json)"),
            table([
                ["Risk factor", "Points", "Risk factor", "Points"],
                ["Age under 2 months", "+5", "Lives alone, or no caregiver (counted once)", "+3"],
                ["Age 2–12 months", "+4", "Fast breathing or danger sign in last 7 days",
                 "tier 1"],
                ["Age 1–5 years", "+2", "Chronic breathing illness (COPD, asthma)", "+3"],
                ["Age 75+", "+4", "Heart disease", "+2"],
                ["Age 60–74", "+2", "Unsafe heating in a closed room (DGHS)", "+2"],
                ["Not visited in 7+ days", "+1", "Kutcha or temporary shelter", "+2"],
                ["Outdoor exposure at night", "+2", "No warm bedding or warm clothes", "+2"],
                ["Cold multiplier", "", "≤10°C ×1.0, ≤7°C ×1.3, ≤4°C ×1.6", ""],
            ], [0.3, 0.1, 0.48, 0.12], small=True),
            *H2("Order of the list")]
    out += bullets([
        "<b>Emergencies never wait for the list</b> (section 9).",
        "<b>Tier 1, acute health concern:</b> always listed and always first, by last triage, "
        "then walking. If tier 1 alone overruns her time, it is still listed in full and flagged "
        "to the CHO.",
        "<b>Tier 2:</b> repeatedly pick the home with the highest (vulnerability × cold + "
        "uncertainty) per minute of walking, until her budget is used: Staff.availableMin, 180 by "
        "default, counting 15 minutes per visit. A greedy pass is enough for 30–100 homes.",
        "<b>Homes that don't fit</b> go to the block view as “not covered tonight”: "
        "information, not a WhatsApp task. Walking time is straight-line distance at walking "
        "pace from demo coordinates, an assumption the app labels (row 26).",
    ])
    out += [*H2("Home check status (row 22)"),
            table([
                ["Status", "Meaning"],
                ["UNVERIFIED", "On the list, no visit yet. The default. It does not mean safe"],
                ["VERIFIED", "Seen, and a visit with a triage saved. It means seen, not safe: "
                 "the triage says how they are"],
                ["UNREACHABLE", "Tried but not seen (nobody home, refused, other); attempts "
                 "counted. Tier 1 after 2 attempts, or still UNVERIFIED at noon next day, "
                 "appears on the block view as “unreached, high risk”"],
            ], [0.18, 0.82], small=True),
            note("UNVERIFIED and UNREACHABLE homes carry over to the next list with a reason. "
                 "The prompt's FOLLOW-UP REQUIRED and ESCALATED map to “follow-up due” on the "
                 "referral and “unreached, high risk” on the block view."),
            *H2("Example output the ASHA sees"),
            mono_box([
                "Kal raat 5°C  |  Open-Meteo, aaj 18:00, gaon ka centre  |  score x1.3",
                "T1  1. Baby of Sunita (6 wk)  fast breathing Mon, follow-up due  RED    3 min",
                "T2  2. Ramdeen (82)    lives alone, COPD, kutcha    12 x 1.3 = 15.6     4 min",
                "T2  3. Kamla Devi (77) heart, unsafe heating        8 x 1.3 + 1 = 11.4  5 min",
                "        check: not seen for 9 days",
                "T2  4. Ramesh (68)     asthma; couldn't reach Wed   5 x 1.3 + 1 = 7.5   6 min",
                "    (tier 2 ordered by score per minute of walking: 3.9, 2.3, 1.3)",
                "    All homes UNVERIFIED until seen.",
            ]),
            note("No machine learning here on purpose: there is no training data, and a "
                 "transparent score is easier to defend to judges and to health staff. The "
                 "rules are kept per hazard, so a heatwave module would add a rules file and a "
                 "trigger, not a new engine.")]
    return out

def s8():
    out = H1("8. Referral workflow (Step Functions)")
    out += [P("Each RED or YELLOW case starts one execution, named after the visit, so a retry "
              "cannot start a second one. The task-token pattern lets the workflow pause until "
              "the CHO taps a reply button, with a timeout that becomes the escalation rule."),
            picture("referral_flow.png", 300),
            P("“Escalate to eSanjeevani doctor (logged)” means the CHO arranges the doctor "
              "outside Kavach and Kavach records it. The button now reads “Doctor ko bhejein” "
              "(row 11).", "caption")]
    out += bullets([
        "NotifyCHO calls waSendFn with the task token; waSendFn stores it on the referral and "
        "sends the WhatsApp case alert. The tap (or the block view's button) calls "
        "SendTaskSuccess.",
        "SLA timeout (2 h for RED, 12 h for YELLOW: the team's choice, as no guideline sets a "
        "reply time) catches States.Timeout and alerts the block officer.",
        "Demo mode shortens the SLA to 1 minute and the 48 h wait to 2 minutes so the full loop "
        "is filmable.",
    ])
    out += [*H2("From advice to care: pathways and completion (v2)"),
            referral_lifecycle_diagram(),
            table([
                ["CHO's choice", "Care pathway", "Complete when"],
                ["Aaj laayein (BRING)", "Physical visit to the health centre",
                 "The follow-up visit records “seen at the centre”"],
                ["Ghar par dekhbhaal (HOME)", "Home care, recheck in 48 h",
                 "The follow-up visit records a recount and a triage"],
                ["Doctor ko bhejein (ESC)", "Doctor teleconsult arranged by the CHO outside "
                 "Kavach (for example eSanjeevani, ASHA-assisted)", "The follow-up visit records "
                 "“consultation happened” (manual; no API)"],
                ["Emergency (section 9)", "Ambulance", "The 2-hour “Reached hospital?” answer"],
            ], [0.24, 0.43, 0.33], small=True)]
    out += bullets([
        "<b>A referral is never complete because it was sent.</b> Only a follow-up visit sets "
        "COMPLETED, or NOT_COMPLETED with a reason (no transport, fog, cost, refused, other).",
        "<b>Families who can use eSanjeevani themselves</b> are told so on the result screen: an "
        "information card for the ASHA to pass on, with no integration. The ASHA is not a "
        "mandatory step for them.",
        "Each status change stores who made it and when (Referrals.statusHistory[]), which with "
        "the Step Functions history is the audit trail.",
    ])
    return out

def s9():
    out = H1("9. Emergency path")
    out += [P("Some cases cannot wait for a referral. EMERGENCY sits above RED: the app's only job "
              "is to get the ambulance called, keep the person safe until it arrives, and make "
              "sure someone senior knows."),
            emergency_diagram(),
            *H2("Emergency signs (auto-trigger; F-IMNCI Chart 2.1 [30] and the DGHS advisory [10])")]
    out += bullets([
        "Not breathing, gasping or airway blocked; struggling to breathe; blue lips or tongue; "
        "cannot be woken; fitting now.",
        "Very cold and unresponsive, or no pulse or breathing can be felt (severe hypothermia). "
        "The EMERGENCY button is always on screen for anything else.",
        "A camera count never opens emergency mode by itself: a child over 70 per minute is "
        "RED, and the ASHA ticks “struggling” if the child is visibly struggling.",
    ])
    out += [*H2("Ambulance numbers stored per state"),
            table([
                ["Number", "What it is", "Source"],
                ["108", "Universal NHM ambulance number; mainly critical care, trauma and "
                 "accident cases", "[24], [25]"],
                ["102 (104 in Rajasthan)", "NHM patient transport, mainly for pregnant women "
                 "and sick children", "[24], [25]"],
                ["112", "Integrated emergency number (Emergency Response Support System)",
                 "[26]"],
            ], [0.22, 0.6, 0.18], small=True),
            *H2("Hindi first aid for cold (from the Delhi DGHS cold-wave advisory [10])")]
    out += bullets([
        "Get medical help quickly: hypothermia is a medical emergency. Move the person to a warm "
        "room and remove wet clothes.",
        "Warm with skin-to-skin contact and dry blankets; warm drinks only if fully alert; no "
        "alcohol, and nothing by mouth if unconscious.",
        "Once warm, keep the body wrapped including head and neck; handle a severely "
        "hypothermic, unconscious person gently.",
        "Do not rub frostbitten skin. Do not burn wood or coal in a closed room (carbon "
        "monoxide).",
        "First aid for other emergencies (fits, breathing) follows the Indian First Aid Manual "
        "2016 [33], labelled as such, instead of a doctor's approval (row 13).",
    ])
    out += [*H2("Rules")]
    out += bullets([
        "The call comes first: the dial buttons open the phone dialer, which works without data; "
        "the WhatsApp alert is queued and sent when the phone is online.",
        "Demo and testing never dial a real 108 or 112. Demo mode points the buttons at a dummy "
        "number and shows a DEMO banner; the alert reports the number actually dialled.",
        "One open emergency per person: a second tap reuses it, so the CHO is alerted once.",
        "Effort: Member B about 1.5 hours (screen, dial buttons, timestamp, 2-hour check); "
        "Member A about 1 hour (helpline table, first-aid script, trigger rules).",
    ])
    return out

def s10():
    out = H1("10. WhatsApp integration")
    out += [P("ASHAs and health-centre staff already use WhatsApp every day, so alerts reach them "
              "without a new app. Two things stay out of WhatsApp: the camera breath count (a "
              "message only carries the link to the app) and the emergency call (always the "
              "phone dialer). Families get no messages: WhatsApp goes to staff only."),
            *H2("What goes on WhatsApp"),
            table([
                ["#", "To", "Message", "Class", "Type"],
                ["1", "ASHA, 6 PM", "Cold-night watch list with reasons and a link", "Task",
                 "Template, once a night"],
                ["2", "CHO", "Case card: first name and household code, age, breath count, "
                 "triage, plus 3 buttons", "Action", "Template with quick-reply buttons"],
                ["3", "ASHA", "The CHO's reply; Hindi audio clip when her 24-hour window is "
                 "open", "Task", "Template, or free-form in the window"],
                ["4", "ASHA", "Follow-up due after 48 hours", "Task", "Template"],
                ["5", "CHO + block officer", "EMERGENCY: patient, signs, number dialled and "
                 "time, location pin", "Action", "Template"],
                ["6", "Block officer", "SLA missed: the case and the time missed (row 2)",
                 "Action", "Template"],
                ["7", "Kavach (incoming)", "ASHA voice note (stretch; cut #1)", "—",
                 "Incoming message"],
            ], [0.04, 0.15, 0.47, 0.1, 0.24], small=True),
            note("Information (tonight's forecast, homes not covered, forecast unavailable) stays "
                 "in the app and block view and is never pushed (row 23)."),
            *H2("Two ways to connect"),
            table([
                ["", "Route A: AWS End User Messaging Social", "Route B: Meta WhatsApp Cloud API "
                 "directly"],
                ["AWS plan", "Possible now that the account is on the Paid plan (row 16)",
                 "Works on any plan"],
                ["Incoming", "Published to an SNS topic, then Lambda [23]", "Meta calls the "
                 "webhook: API Gateway → Lambda"],
                ["Setup", "Link a WhatsApp Business Account through AWS's embedded sign-up [23]",
                 "Free test number created by Meta [19]"],
                ["Judges' view", "More visibly AWS", "Fastest and lowest risk"],
                ["Decision", "Planned, if time allows after the freeze", "Build with B. All "
                 "sends go through one send_whatsapp() function, so switching to A changes only "
                 "that function."],
            ], [0.15, 0.42, 0.43], small=True),
            *H2("Rules to design around")]
    out += bullets([
        "<b>24-hour window.</b> When a user messages the business, a 24-hour window opens for "
        "free-form messages [20]; outside it, only approved templates can be sent [21]. So the "
        "watch list, follow-ups and alerts are templates.",
        "<b>Buttons.</b> A template holds at most three quick-reply buttons [29]. A tap arrives "
        "at the webhook as type “button” with the payload you set [22]; free-form reply buttons "
        "arrive as an interactive button_reply with your id [27]. Handle both.",
        "<b>Sent once.</b> WaEvents skips repeated webhook messages; waSentAt guards the watch "
        "list; the execution name guards the referral; one open emergency per person (row 23).",
        "<b>Test number.</b> Messages up to 5 verified recipient phones [19], and test numbers "
        "need no payment method to send templates [21]. Five phones cover the demo.",
        "<b>Opt-in and privacy.</b> Each ASHA, CHO and officer opts in when registered. Messages "
        "carry first name, household code, triage and count only; details stay in the app.",
        "<b>Tokens.</b> The dashboard's temporary token expires quickly; create a system-user "
        "permanent token [19] and keep it in Parameter Store.",
    ])
    out += [*H2("Templates (category Utility, language Hindi)"),
            table([
                ["Template", "To", "What it says (summary)", "Buttons"],
                ["kavach_watchlist", "ASHA", "Tonight's minimum, the homes in order, a link to "
                 "the app", "—"],
                ["kavach_case_alert", "CHO", "Name and code, age, breaths/min, triage, the ASHA; "
                 "footer “counting aid, not a diagnosis”", "Aaj laayein / Ghar par dekhbhaal / "
                 "Doctor ko bhejein"],
                ["kavach_cho_reply", "ASHA", "The CHO's advice for the person", "—"],
                ["kavach_followup", "ASHA", "Today is the person's follow-up; recount and record",
                 "—"],
                ["kavach_emergency", "CHO + block officer", "Person, signs, time, number "
                 "dialled, location", "—"],
                ["kavach_sla_escalation", "Block officer", "Case, triage, count, the SLA "
                 "missed, the ASHA", "—"],
            ], [0.24, 0.16, 0.38, 0.22], small=True),
            note("The exact Devanagari text, variables and samples are in docs/TEMPLATES.md "
                 "(row 11). No body starts or ends on a variable, and the app is not named in "
                 "the bodies."),
            *H2("How a button tap moves the referral"),
            picture("button_tap.png", 340),
            P("The third button now reads “Doctor ko bhejein”; its payload stays ESC.",
              "caption"),
            *H2("Setup steps"),
            table([
                ["When", "Step"],
                ["Done or due now", "1. Meta developer app (type Business) + WhatsApp product. "
                 "2. Verify up to 5 recipient phones. 3. Send hello_world; reply “Hi” from each "
                 "phone."],
                ["Thu evening (B)", "4. System-user permanent token; store token, phone number "
                 "ID, app secret and verify token in Parameter Store. 5. Submit the 6 templates. "
                 "6. waWebhookFn behind GET/POST /whatsapp/webhook: verify handshake, check "
                 "X-Hub-Signature-256, reply 200 at once, skip duplicate ids. 7. Register the "
                 "URL; subscribe to messages; check CloudWatch. 8. send_whatsapp()."],
                ["Fri (B)", "9. Buttons → Step Functions. 10. CHO reply to the ASHA. "
                 "11. Watch list at 6 PM. 12. Emergency and SLA alerts."],
                ["Cut", "13. Voice notes (cut #1)."],
            ], [0.2, 0.8], small=True),
            note("Shooting tip: tap buttons in the WhatsApp phone app. Developers on Meta's forum "
                 "report button replies from WhatsApp Web or Desktop arriving as webhook errors "
                 "[28]. Before filming, have every phone send “Hi” so the 24-hour windows are "
                 "open, and blur all phone numbers in the video.")]
    return out

def s11():
    out = H1("11. Data model and API contract")
    out += [P("The v1 shapes are frozen in SPEC.md. The v2 additions below are proposed: they "
              "need one spec: commit agreed by both, together with the triage draft. They add "
              "fields, not tables, and settle SPEC §6 items 2, 3, 4, 8 and 9."),
            *H2("DynamoDB tables"),
            table([
                ["Table", "Key", "v1 fields", "v2 additions (proposed)"],
                ["People", "personId", "householdId, village, firstName, ageGroup, livesAlone, "
                 "conditions[], homeRisk, lastVisitAt, lastTriage",
                 "lat, lon; homeRisk {shelter, warmBedding, heating, outdoorExposure, caregiver, "
                 "recordedAt}; supportNeeded[] {kind, status: REQUESTED, at}"],
                ["Staff", "staffId", "role (ASHA | CHO | BLOCK), name, waPhone, village or "
                 "block, state, optedInAt", "availableMin (default 180)"],
                ["Visits", "visitId (GSI: personId)", "ashaId, ts, breathsPerMin, confidence, "
                 "method (camera | tap), dangerSigns[], triage",
                 "outcome (SEEN | UNREACHABLE), attemptNote, caregiverAsked; consentAt, quality, "
                 "refusals[], manualBpm, verification, algoVersion; referralId and careReceived "
                 "on a follow-up"],
                ["Referrals", "referralId (GSI: status + createdAt)", "kind, visitId, personId, "
                 "status, taskToken, executionArn, choAction, choNote, slaDueAt, waMessageIds[], "
                 "ambulanceCalledAt, reachedHospital",
                 "ashaId; pathway; status PENDING_CHO | ADVISED | ESCALATED_SLA | FOLLOW_UP_DUE | "
                 "COMPLETED | NOT_COMPLETED; notCompletedReason; statusHistory[] {status, at, "
                 "actorId}"],
                ["WatchLists", "villageId#date", "forecastMinC, multiplier, items[] {personId, "
                 "score, reasons[], walkMin}, generatedAt, waSentAt",
                 "forecast {source, fetchedAt, place, simulated}; uncovered[]; per item tier, "
                 "dimensions, status, attempts (worked out when read)"],
                ["WaEvents", "messageId (TTL 7 days)", "Seen webhook message ids", "—"],
            ], [0.13, 0.17, 0.31, 0.39], small=True),
            *H2("API endpoints (API Gateway → Lambda)"),
            table([
                ["Method and path", "Owner", "Purpose"],
                ["POST /measure", "A", "Motion signal in → breaths/min, confidence, or a retry "
                 "reason (unchanged)"],
                ["GET /watchlist?village=&amp;date=", "A", "Tonight's list: tiers, dimensions, "
                 "reasons, status, forecast label"],
                ["GET /people?village=", "B", "Household register for the ASHA app"],
                ["POST /visits", "B", "Save a visit (SEEN or UNREACHABLE) and triage; starts "
                 "ReferralFlow on RED or YELLOW; a follow-up visit closes the referral"],
                ["GET /referrals?status=PENDING_CHO", "B", "Block view list, sorted by triage "
                 "and wait time"],
                ["POST /referrals/{id}/reply", "B", "Backup for the WhatsApp buttons → "
                 "SendTaskSuccess"],
                ["GET /referrals?asha=", "B", "Replies and follow-ups for the ASHA"],
                ["GET /summary?block= (v2, P1b)", "B", "Block view counts: registered, verified, "
                 "unreachable, high priority, open and completed referrals, support needed, per "
                 "ASHA load; served by referralsFn"],
                ["POST /emergency", "B", "Start an emergency: alert CHO and block officer, return "
                 "the state's numbers"],
                ["POST /emergency/{id}/called", "B", "Record the number dialled and the time; "
                 "update the alert"],
                ["GET and POST /whatsapp/webhook", "B", "Meta verify handshake; incoming button "
                 "taps and messages"],
                ["(internal) waSendFn", "B", "Invoked by Step Functions, watchlistFn and "
                 "emergencyFn; never public"],
            ], [0.33, 0.1, 0.57], small=True),
            *H2("POST /measure contract (unchanged)"),
            mono_box([
                'Request:  {"personId": "P-017", "ageGroup": "2to12m", "fps": 29.7, "durationS": 60,',
                '           "signal": [0.12, 0.15, ...], "background": [0.01, -0.02, ...]}',
                'Success:  {"ok": true, "breathsPerMin": 46, "confidence": 0.82,',
                '           "estimates": {"fft": 46.2, "peaks": 45}, "fastForAge": false}',
                'Refusal:  {"ok": false, "reason": "phone_moving" | "person_moving" | "weak_signal"}',
            ]),
            note("ageGroup: lt2m | 2to12m | 1to5y | 60to74y | 75plus (triage draft). Preflight "
                 "reasons stay on the phone; a third estimate, if added, goes in the logs.")]
    return out

def s12():
    out = H1("12. Workload split, re-planned from Thu 20:00")
    out += [P("Hours still to do before the Sat 18:00 freeze, as of Thursday evening. Each member "
              "has about 28 working hours until then (Thu 20–23, Fri 8–23, Sat 8–18). Both are "
              "over, so the P-levels and the cut order decide what lands."),
            table([
                ["Member A: signals, watch list, content", "Hours", "Member B: cloud, app, "
                 "WhatsApp", "Hours"],
                ["Record clips, tune measureFn, merge a/measure", "2", "Amplify over HTTPS", "0.5"],
                ["Capture module: camera, boxes, shake cancel", "8", "API: people, visits, "
                 "referrals + seed (lat, lon, homeRisk)", "6"],
                ["Quality-gate instructions, live wave", "3", "ASHA app: 3 screens on the API, "
                 "audio, offline triage", "6"],
                ["Consent, indicator, preflight", "1.5", "Block view: lists + backup reply", "1"],
                ["Tap counter", "1.5", "ReferralFlow: token, SendTaskSuccess, demo timers",
                 "3.5"],
                ["Validation: 30+ clips, table with refusal rate", "4", "Send-when-online queue "
                 "(now core, row 25)", "2"],
                ["watchlistFn: forecast, scoring, route, reasons", "5", "Emergency screen, "
                 "2-hour check", "1.5"],
                ["v2 watch list: dimensions, tiers, statuses, freshness, rules.json", "2",
                 "WhatsApp: Meta, webhook, send_whatsapp(), buttons", "4"],
                ["Audio script, emergency content", "2", "Watch-list, emergency and SLA sends; "
                 "Polly clips", "2.5"],
                ["E2E scenario and tests", "1", "A's v2 items for B: visit fields, “Couldn't "
                 "reach”, verification step, idempotency, lists", "3.5"],
                ["Integration and bug bash", "2", "Integration and bug bash", "2"],
                ["<b>Before the freeze</b>", "<b>32</b>", "<b>Before the freeze</b>",
                 "<b>32.5</b>"],
                ["", "", "P1b, only if Fri 23:00 passes: pathway and completion 1, support "
                 "needed 1, block-view counts 1, audit fields 0.5", "3.5"],
                ["After the freeze: video script, shooting, README accuracy and integration "
                 "table", "5.5", "After the freeze: video shooting and editing, README "
                 "architecture, writeup", "8.5"],
            ], [0.37, 0.08, 0.47, 0.08], small=True),
            *H2("Priorities")]
    out += bullets([
        "<b>P0, the demo loop:</b> live camera count with the quality gate and tap fallback; "
        "danger signs and triage; case card → CHO tap → Hindi reply; watch list with reasons; "
        "emergency mode.",
        "<b>P1, cheap and visible:</b> consent, indicator and preflight; measurement record and "
        "verification rule; four dimensions, tier 1, forecast label; UNVERIFIED / UNREACHABLE; "
        "sent-once keys; send-when-online queue; validation table with refusal rate; E2E run.",
        "<b>P1b, from the 17 Dec prompt, only if the Fri 23:00 loop passes:</b> pathway and "
        "completion on referrals; “support needed”; block-view counts and outcome metrics; "
        "audit fields. If the loop isn't ready, they go to “planned” in the writeup, not "
        "half-built into the code.",
        "<b>P2, only if ahead:</b> counter improvements (row 19); weather context fields; block "
        "map; reassignment button; add-household form; manual IMD-warning toggle; ASHA "
        "workload tile.",
    ])
    out += [*H2("Cut order if you fall behind (row 25)")]
    out += bullets([
        "1. Voice notes on WhatsApp. Apply now.",
        "2. Nearest 24-hour facility route in emergency mode (keep the call buttons and alerts). "
        "Apply now.",
        "3. Hindi audio on CHO replies → text only (keep audio for results and first aid).",
        "4. P2, then P1b. The camera and the send-when-online queue are never on this list.",
    ])
    out += [*H2("Hand-offs between you")]
    out += bullets([
        "<b>Thu evening:</b> agree rows 1–27 and the decisions in section 16 (30 minutes); one "
        "spec: commit with the triage draft and the section 11 additions.",
        "<b>Thu evening, B → A:</b> the stack's ApiUrl; redeploy /measure once a/measure is "
        "merged.",
        "<b>Fri morning, B → A:</b> seed data with lat, lon and homeRisk per household.",
        "<b>Fri 12:00, A → B:</b> a working /measure, the capture component and the tap counter.",
        "<b>Fri 23:00, A → B:</b> the watch-list output in the v2 WatchLists shape.",
        "<b>Sat morning, A → B:</b> audio script, first-aid script, UI copy check.",
        "<b>Daily:</b> 15-minute sync at 9 AM and 6 PM; each checkpoint in section 13 is a "
        "joint go/no-go.",
    ])
    return out

def s13():
    out = H1("13. Schedule from Thursday evening, with checkpoints")
    out += [P("Times are IST. A missed checkpoint means switching to its fallback, not pushing "
              "on."),
            table([
                ["When", "Member A", "Member B"],
                ["Thu 8–18 (past)", "Template text and triage draft done; measureFn built and "
                 "tested on synthetic data only. Thu 18:00 checkpoint missed: no clips yet",
                 "Stack deployed in Sydney with stub functions. The webhook checkpoint is not "
                 "shown in pushed code"],
                ["Thu 20–23", "Record 6 clips and a shaken one; tune; merge a/measure; start "
                 "the capture module", "Agree rows and decisions; Meta token, submit 6 "
                 "templates; API and seed data; apply cuts #1 and #2"],
                ["Fri 8–12", "Capture live against /measure; consent, indicator, preflight; tap "
                 "counter", "Measure screen hosts capture and tap; Visits fields; screen 1 on "
                 "the API"],
                ["<b>Fri 12:00</b>", "<b>Go/no-go, as redefined in section 6.</b> The camera "
                 "stays either way", ""],
                ["Fri 12–18", "Live wave, retry instructions; validation recordings",
                 "Case card with count, method and verification; WhatsApp case alert with "
                 "buttons; referral idempotency"],
                ["Fri 18–23", "watchlistFn with dimensions, tiers, statuses, freshness, "
                 "override; hand to B by 23:00", "ReferralFlow in demo mode; tap → "
                 "SendTaskSuccess; “Couldn't reach” button"],
                ["<b>Fri 23:00</b>", "<b>Checkpoint: full loop ASHA → CHO taps on WhatsApp → "
                 "ASHA hears the reply, plus E2E steps 1–8.</b> Pass → P1b on Saturday; miss → "
                 "P1b becomes “planned”", ""],
                ["Sat 8–14", "Validation table with refusal rate; rules config; audio script; "
                 "emergency content", "Emergency screen; queue; follow-up reminders; block-view "
                 "lists; P1b if the loop passed"],
                ["Sat 14–18", "Bug bash on real phones, hallway test (row 9), full E2E run of "
                 "scenarios A–G", "The same; every template tested on real phones"],
                ["<b>Sat 18:00</b>", "<b>Feature freeze. Nothing new after this.</b>", ""],
                ["Sat 18–23", "Shoot the video (both; open the 24-hour windows first)",
                 "Shoot the video (both)"],
                ["Sun 8–14", "Final script, voice-over, README accuracy and integration table",
                 "Edit the video, subtitles, blur phone numbers"],
                ["Sun 14–18", "Review the writeup", "README and writeup"],
                ["Sun 18–20", "Upload to YouTube (unlisted), check signed out, make the repo "
                 "public, submit by 20:00", "The same, together"],
            ], [0.15, 0.43, 0.42], small=True,
                zebra={4: AMBER_FILL, 7: AMBER_FILL, 10: AMBER_FILL}),
            *H2("End-to-end run (row 27), mapped to the prompt's scenarios"),
            table([
                ["Scenario", "Step in the E2E run", "Expected"],
                ["A: vulnerable home in severe cold", "Seed; run watchlistFn with a 5°C "
                 "simulated forecast", "Tier 1 first, four sub-scores and reasons, all "
                 "UNVERIFIED, “Simulated forecast” shown"],
                ["B: respiratory concern", "Home 1: consent, a shaken reading, a retry, a "
                 "count, a danger sign", "Refusal with an instruction, then a count; RED; the "
                 "visit stores method, quality, refusals, verification"],
                ["C: home unreachable", "Home 2: “Couldn't reach”", "UNREACHABLE, attempt 1; "
                 "back on the next list with a reason; never marked safe"],
                ["D: referral", "Case to the CHO, who taps “Aaj laayein”; follow-up visit",
                 "The ASHA hears the reply; the follow-up sets COMPLETED or NOT_COMPLETED"],
                ["E: ASHA overload", "Set availableMin low", "Tier 1 kept in full; the rest "
                 "shown as “not covered”"],
                ["F: weather unavailable", "Block Open-Meteo", "Tier-1-only list labelled "
                 "“forecast unavailable”; no stale data shown as live"],
                ["G: offline", "Airplane mode: tap count and save", "Saved in the queue; sent "
                 "once when back online"],
            ], [0.24, 0.34, 0.42], small=True),
            note("Also run: a second watchlistFn call sends no second message; no CHO reply "
                 "alerts the block officer after 1 minute; an emergency sign opens the DEMO "
                 "dialer and alerts once. Screen-record each run (row 10).")]
    return out

def s14():
    out = H1("14. Validation protocol and demo video")
    out += [*H2("Validation (owner: Member A; row 12)")]
    out += bullets([
        "The two team members: one breathes while the other holds the phone, lying and "
        "reclining, in a t-shirt and a sweater, in daylight and in dim light with the torch.",
        "Metronome-paced rates 12, 16, 20, 25, 30, 35, 40, 45 per minute, in 4 sets of 8; "
        "shallow breaths at higher rates, rest between takes, stop if dizzy.",
        "Child-range rates (30–70) only on a hand-under-blanket rig; plus 3 deliberately shaken "
        "clips. 40 clips planned; stop at 30+.",
        "Truth = metronome rate, cross-checked by one hand count from the person who wasn't "
        "breathing.",
        "Report: mean absolute error; share within ±2, ±3 and ±5 breaths (compare 39%, 47%, 67% "
        "for health workers [3]); refusal rate; any wrong “pass” on the shaken clips.",
        "State plainly: “Tested on 2 adults (the team) and a hand-driven rig; not on children.” "
        "Clinical testing with a medical partner is the next step. Never “accurate” or "
        "“clinically validated”.",
    ])
    out += [*H2("Demo video shot list (under 2:55)"),
            table([
                ["Time", "What is on screen", "How it is filmed"],
                ["0:00–0:12", "Cold evening; the ASHA's WhatsApp buzzes: “5°C tonight, homes to "
                 "check first”", "Second phone; caption “Recreated scene, played by the team”"],
                ["0:12–0:24", "Watch list: tier 1 first, reasons, forecast source and time",
                 "Screen recording"],
                ["0:24–0:58", "Visit to “Dadaji” (B): consent, camera indicator, live wave, "
                 "count rising, metronome visible, Hindi verdict", "Split screen: phone + "
                 "outside camera"],
                ["0:58–1:08", "Shake the phone → “Phir se try karein” with an instruction",
                 "Split screen"],
                ["1:08–1:16", "Next home: “Couldn't reach” → UNREACHABLE, stays on the list",
                 "Screen recording"],
                ["1:16–1:26", "Danger sign ticked → RED → case card sent", "Screen recording"],
                ["1:26–1:48", "CHO's WhatsApp: case alert, taps “Aaj laayein”; Step Functions "
                 "graph moves; the ASHA hears the reply", "Two phones + laptop side by side"],
                ["1:48–2:02", "Emergency: sign ticked → full-screen mode, DEMO dialer, CHO and "
                 "officer alerted", "Screen recording; DEMO banner visible"],
                ["2:02–2:12", "Block view: verified, unreached, referrals completed", "Screen "
                 "recording; “demo data” label visible"],
                ["2:12–2:24", "Accuracy table with refusal rate vs the human benchmark", "Slide"],
                ["2:24–2:55", "AWS: architecture, Step Functions, Scheduler, DynamoDB items, "
                 "webhook logs", "Laptop screen recording"],
            ], [0.13, 0.55, 0.32], small=True),
            note("Rules to respect: the video must show AWS; anything not made by you needs a "
                 "credit and a licence; upload to YouTube as public or unlisted and check it "
                 "signed out [14].")]
    return out

def s15():
    out = H1("15. Risks, fallbacks and the final checklist")
    out += [table([
        ["Risk", "Fallback or mitigation"],
        ["Breath counter unreliable", "Fri noon go/no-go: the loop runs on tap counting; the "
         "camera stays, labelled experimental; quality gate kept"],
        ["Scope growth from v2 (both members over)", "P-levels; P1b only after Fri 23:00; the "
         "cut order; feature freeze Sat 18:00"],
        ["Contract additions agreed late", "One spec: commit tonight; until then each side "
         "builds against section 11 as proposed"],
        ["Templates approved late or rejected", "Test inside 24-hour windows with free-form "
         "messages and reply buttons; the block view's reply works as backup"],
        ["Webhook misses taps", "Backup reply button; tap in the phone app, not WhatsApp Web; "
         "check CloudWatch"],
        ["WhatsApp token expires mid-demo", "System-user permanent token in Parameter Store"],
        ["Forecast missing, stale or warm on filming night", "Tier-1-only list labelled; the "
         "demo override labelled “Simulated forecast”"],
        ["API without a login", "Demo data only, labelled; decision D1 (Cognito or "
         "“planned”); no real household data before login exists"],
        ["Paid-plan cost", "Budget alert at about $10; one stack only (row 16)"],
        ["Accidental call to a real 108 or 112", "Demo mode dummy number with a DEMO banner "
         "during all testing and filming"],
        ["AWS looks thin", "Step Functions graph, Scheduler, DynamoDB and webhook logs shown "
         "live in the video"],
        ["Medical credibility", "“Counting aid, not a diagnosis”; rules cite published "
         "guidelines, not reviewed by a clinician; danger signs override"],
        ["Over-claiming", "Integration table (implemented, simulated, planned) in the README "
         "and writeup; never “integrated with eSanjeevani or 108”"],
        ["Privacy", "No video leaves the phone; first names and household codes only; opt-in; "
         "demo data labelled; numbers blurred; no bodies or numbers in logs"],
        ["Name confusion with Indian Railways' Kavach", "Decide the final name (row 5); the "
         "templates don't name the app"],
    ], [0.34, 0.66], small=True),
        *H2("Before submitting (Sun)")]
    out += bullets([
        "Repository public, with history inside the event dates; decide first whether the plan "
        "PDFs should be public, since deleting them later leaves them in history.",
        "Video under 3 minutes, shows AWS, opens signed out.",
        "Writeup and README: problem, build, where AWS fits, AI tools used, the integration "
        "table, the wording rules, and credits with licences (DejaVu fonts, shadcn/ui, "
        "Open-Meteo, any map tiles).",
        "Every simulated part labelled: demo village, forecast override, dial number, Meta test "
        "number. Every planned part labelled as planned.",
        "Both members' student status checked; one submission through the form, by 20:00.",
    ])
    return out

def s16():
    out = H1("16. What v2 changes, and the open decisions")
    out += [P("v2 brings three sets of changes into one plan. None is agreed yet: a change "
              "becomes part of the plan when both members mark it agreed in PLAN-CHANGES.md."),
            table([
                ["Source", "What it changes", "Where in v2"],
                ["PLAN-CHANGES rows 1–16 (on main and a/measure)", "Workload rebalance; sixth "
                 "template; triage from published guidelines; Sydney region; Paid plan; seed "
                 "script; hallway test; screen-recorded checkpoints", "Sections 5, 6, 9, 10, 12, "
                 "14, 15"],
                ["A's PLAN-UPDATE.md, rows 17–27 (branch a/plan-update)", "Camera kept; "
                 "measurement record; four dimensions and tiers; forecast freshness; statuses; "
                 "alert classes and sent-once keys; integration labels; queue made core; "
                 "lat/lon and time budget; E2E run", "Sections 3, 4, 6, 7, 10, 11, 12, 13"],
                ["Product prompt, 17 Dec", "Readiness check and support needed; care pathways "
                 "and completion; block view counts; audit fields; weather context; login "
                 "decision; scenarios A–G", "Sections 1, 7, 8, 11, 12, 13, and below"],
            ], [0.27, 0.53, 0.2], small=True),
            *H2("How v2 answers the product prompt"),
            table([
                ["Prompt asks for", "v2 answer", "Level"],
                ["Camera respiratory rate, mandatory", "Kept whatever happens; consent, "
                 "indicator, preflight, retries, tap fallback, stored quality (section 6)",
                 "P0–P1"],
                ["Household registration", "30 seeded demo households with location and "
                 "homeRisk; an add-household form", "Seed P0; form P2"],
                ["Vulnerability apart from medical risk", "Four separate dimensions, each with "
                 "reasons (section 7)", "P1"],
                ["Weather intelligence", "Minimum drives the list; source, time and freshness "
                 "shown; unavailable handled. Max, apparent, wind, humidity, cold spell shown "
                 "as context only. IMD warnings: planned (manual toggle P2)", "P1; context P2"],
                ["Automated watch list", "Scheduler at 6 PM, time configurable", "In plan"],
                ["Preventive interventions and resources", "Readiness check at the visit; "
                 "support needed listed for partners. Allocation, delivery and receipt are "
                 "planned: Kavach never distributes", "P1b"],
                ["Health concern monitoring", "Guideline checklists; history in Visits; "
                 "emergencies bypass scoring", "In plan"],
                ["ASHA workload", "Tiers, time budget, availableMin, overflow shown; "
                 "reassignment by phone; reassign button", "P1; button P2"],
                ["Care pathways and referral completion", "Three CHO buttons record the "
                 "pathway; eSanjeevani outside Kavach, recorded by hand; completion only from "
                 "the follow-up (section 8)", "P1b"],
                ["Unreachable protocol", "UNVERIFIED, VERIFIED, UNREACHABLE; carry-over; "
                 "escalation to the block view", "P1"],
                ["Alert management", "Information, task, action; sent once; each alert names "
                 "who, why, what, who acts, done", "P1"],
                ["Offline and accessibility", "Queue core; offline parts listed; ASHA-assisted; "
                 "families need no phone. SMS, IVR, missed calls: future", "P1"],
                ["Admin command centre", "Block view lists and counts; map only if ahead",
                 "P1b; map P2"],
                ["Year-round extensibility", "Rules kept per hazard; nothing else built",
                 "Design note"],
                ["Node.js, Express, SNS", "Not adopted: the deployed Python Lambda stack and "
                 "WhatsApp already cover them; a rewrite would cost days", "Not adopted"],
                ["Signal processing in the browser", "Motion extraction on the phone, counting "
                 "in measureFn; counting on the phone is planned", "Partly"],
                ["Login, roles, audit, consent", "Consent per reading (P1); audit fields (P1b); "
                 "login and roles: decision D1", "D1"],
                ["Impact metrics", "Block-view counts, including time from list to visit, on "
                 "labelled demo data", "P1b"],
            ], [0.25, 0.6, 0.15], small=True),
            *H2("Decisions for A and B, tonight")]
    out += bullets([
        "<b>D1, login and roles.</b> Either Cognito with an API Gateway JWT authorizer and three "
        "roles (ASHA, CHO, BLOCK), about 2.5 h for B and one new service; or label it planned "
        "and keep only demo data in the system. Recommended: planned, since B is already over "
        "and the data is synthetic.",
        "<b>D2, contract.</b> Accept rows 17–27 and the section 11 additions in one spec: commit "
        "with the triage draft.",
        "<b>D3, P1b gate.</b> The prompt's extra items (about 3.5 h for B) start only if the "
        "Fri 23:00 checkpoint passes; otherwise they go to the writeup as planned.",
        "<b>D4, map.</b> P2 only. The block view's lists answer the same questions.",
        "<b>D5, adopting v2.</b> Once agreed, v2 replaces kavach-plan.pdf as the baseline (v1 "
        "stays in git history), and SPEC, SPLIT, both briefs and the plan-check page map are "
        "updated, because the page numbers change.",
        "<b>D6, load.</b> Both members are about 4 h over before P1b. Agree tonight which P1 "
        "items go to planned if the Fri 12:00 go/no-go fails.",
    ])
    return out

SOURCES = [
    "[1] NHM Himachal Pradesh, SAANS campaign page: "
    "nhm.hp.gov.in/child-health/fbncfacility-based-newborn-care/saans",
    "[2] NCDC, SAANS 2025 Guidance Note: "
    "ncdc.mohfw.gov.in/uploads/pdf/SAANS%202025%20Guidance%20Note.pdf",
    "[3] Systematic review of health workers counting respiratory rate: "
    "core.ac.uk/download/519715371.pdf",
    "[4] ARI case definitions and fast-breathing cut-offs: "
    "pmc.ncbi.nlm.nih.gov/articles/PMC4624162/table/Tab1",
    "[5] UNICEF ARIDA: unicef.org/innovation/arida",
    "[6] Four respiratory-rate counters trial: pmc.ncbi.nlm.nih.gov/articles/PMC6677646",
    "[7] Government factsheet, 10.40 lakh ASHAs (via New Kerala, Sep 2026): "
    "newkerala.com/news/a/over-1040-lakh-ashas-1058-lakh-anganwadi-workers-427.htm",
    "[8] NHSRC Annual ASHA Update 2020-21: "
    "nhsrcindia.org/sites/default/files/2022-03/Annual%20ASHA%20Update-2020-21.pdf",
    "[9] NCDC public health advisory, cold wave / frost: "
    "ncdc.mohfw.gov.in/wp-content/uploads/2024/04/88873217491672207210.pdf",
    "[10] Delhi DGHS cold-wave advisory: "
    "dgehs.delhi.gov.in/sites/default/files/DGHS/circulars-orders/phii.pdf",
    "[11] Core Cold Wave Zone summary (Drishti IAS): drishtiias.com/pdf/1732543444.pdf",
    "[12] eSanjeevani crosses 50 crore teleconsultations: pharmatutor.org (Oct 2026)",
    "[13] eSanjeevani hub-and-spoke model and CHO role: "
    "pmc.ncbi.nlm.nih.gov/articles/PMC12558045",
    "[14] Winter Hacks page and rules: wemakedevs.org/aws/winter and "
    "wemakedevs.org/aws/winter/rules",
    "[15] AWS services on the new Free and Paid plans: "
    "docs.aws.amazon.com/accounts/latest/reference/supported-services-sign-up-new.md",
    "[16] AWS always-free serverless limits: aws.amazon.com/free/serverless",
    "[17] Philips Foundation project brief on childhood pneumonia in India: philips.com "
    "(Project-brief.pdf)",
    "[18] Malaria Consortium, assessment of automated respiratory rate timers: "
    "malariaconsortium.org/blog",
    "[19] Meta, WhatsApp Cloud API get started: "
    "developers.facebook.com/documentation/business-messaging/whatsapp/get-started",
    "[20] Meta, service messages and customer service windows: "
    "developers.facebook.com/documentation/business-messaging/whatsapp/messages/send-messages",
    "[21] Meta, about the WhatsApp Business Platform: "
    "developers.facebook.com/documentation/business-messaging/whatsapp/about-the-platform",
    "[22] Meta, button messages webhook reference: developers.facebook.com/documentation/"
    "business-messaging/whatsapp/webhooks/reference/messages/button",
    "[23] AWS End User Messaging Social, getting started and inbound messages: "
    "docs.aws.amazon.com/social-messaging/latest/userguide/getting-started-whatsapp.html; "
    "aws.amazon.com/blogs/messaging-and-targeting/whatsapp-aws-end-user-messaging-social",
    "[24] Lok Sabha answer on NHM ambulance numbers 108 and 102 (104 in Rajasthan): "
    "eparlib.nic.in/bitstream/123456789/657439/1/12180.pdf",
    "[25] Lok Sabha answer on the roles of Dial 108 and Dial 102/104: "
    "eparlib.nic.in/bitstream/123456789/657423/1/12166.pdf",
    "[26] Emergency Response Support System (112): 112.gov.in",
    "[27] Meta, interactive reply buttons messages: developers.facebook.com/documentation/"
    "business-messaging/whatsapp/messages/interactive-reply-buttons-messages",
    "[28] Meta developer community thread on button-reply webhook errors from WhatsApp Web: "
    "developers.facebook.com/community/threads/3423432361161832",
    "[29] Meta, interactive message templates (up to 3 quick-reply buttons): "
    "developers.facebook.com/docs/whatsapp/api/messages/message-templates/"
    "interactive-message-templates",
    "[30] MoHFW, F-IMNCI Chart Booklet 2023 (Chart 2.1 triage; Charts 3.1–3.2): nhm.gov.in/"
    "images/pdf/programmes/child-health/guidelines/Revised-F-IMNCI-Modules-2023/"
    "FIMNCI-Chart-Booklet-2023.pdf",
    "[31] NICE CG191, Pneumonia in adults (CRB-65): "
    "nice.org.uk/guidance/CG191/chapter/recommendations",
    "[32] Open-Meteo forecast API (free, attribution required): open-meteo.com",
    "[33] Indian Red Cross Society and St John Ambulance (India), Indian First Aid Manual, "
    "2016 (a Hindi edition exists)",
]

def sources():
    out = [Spacer(1, 10), *H2("Sources")]
    out += [P(s, "note") for s in SOURCES]
    return out

def build():
    story = cover()
    for section in (s1, s2, s3, s4, s5, s6, s7, s8, s9, s10, s11, s12, s13, s14, s15, s16):
        story += section()
    story += sources()
    Doc(OUT).build(story)
    print(f"wrote {OUT}")

if __name__ == "__main__":
    build()
