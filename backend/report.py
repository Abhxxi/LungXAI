"""A two-page, in-memory research record. No patient IDs or filenames."""

import json
from pathlib import Path
from textwrap import wrap
import base64

NOTES = json.loads(Path(__file__).with_name("notes.json").read_text(encoding="utf-8"))
import io
from datetime import datetime, timezone

from PIL import Image
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen.canvas import Canvas


def image(data):
    return Image.open(io.BytesIO(base64.b64decode(data.split(",")[1]))).convert("RGBA")


def make_report(data, target):
    buffer = io.BytesIO()
    pdf = Canvas(buffer, pagesize=A4, pageCompression=1)
    pdf.setTitle("LungXAI - Research output")
    ink, teal, muted = "#102A35", "#00766B", "#4A6470"

    def text(x, y, content, size=10, color=ink, bold=False):
        pdf.setFillColor(color)
        pdf.setFont("Helvetica-Bold" if bold else "Helvetica", size)
        pdf.drawString(x, y, content)

    def block(x, y, w, h, c):
        pdf.setFillColor(c)
        pdf.rect(x, y, w, h, stroke=0, fill=1)

    rows = sorted(data["findings"], key=lambda f: (not f["flagged"], -f["score"]))
    selected = next(r for r in rows if r["name"] == target)
    title = target.replace("_", " ")
    text(38, 797, "LungXAI", 20, teal, True)
    text(
        380, 799, datetime.now(timezone.utc).strftime("%d %b %Y   %H:%M UTC"), 10, muted
    )
    text(38, 757, "Chest X-ray analysis", 23, ink, True)
    text(
        38,
        736,
        "DenseNet121   /   V2   /   12 findings   /   Academic research only",
        10,
        muted,
    )
    block(38, 716, 519, 1, "#CDDADD")
    src = image(data["input"])
    pdf.drawImage(ImageReader(src), 38, 533, 168, 168)
    text(38, 518, "Model input   /   224 x 224", 9, muted)
    if selected["map"]:
        over = Image.alpha_composite(src, image(selected["map"]))
        pdf.drawImage(ImageReader(Image.blend(src, over, 0.72)), 218, 533, 168, 168)
        text(218, 518, "Grad-CAM   /   " + title, 9, muted)
    else:
        text(229, 625, "No positive Grad-CAM signal", 10, muted)
    text(406, 676, "ABOVE CUTOFF", 9, teal, True)
    text(406, 642, str(sum(r["flagged"] for r in rows)) + " of 12", 22, ink, True)
    for i, line in enumerate(
        [
            "The overlay shows which",
            "regions influenced a score.",
            "It cannot confirm a lesion",
            "or its location.",
        ]
    ):
        text(406, 608 - i * 14, line, 10, muted)
    block(38, 468, 519, 28, ink)
    for x, field in zip(
        (50, 237, 332, 430), ("Finding", "Score", "Threshold", "Model flag")
    ):
        text(x, 478, field, 10, "#FFFFFF", True)
    for i, r in enumerate(rows):
        y = 449 - 23 * i
        if r["flagged"] or i % 2:
            block(38, y - 7, 519, 23, "#DCF5F0" if r["flagged"] else "#F3F7F8")
        text(50, y, r["name"].replace("_", " "), 10, ink, r["flagged"])
        text(237, y, format(r["score"], ".4f"))
        text(332, y, format(r["threshold"], ".4f"))
        text(
            430,
            y,
            "Flagged" if r["flagged"] else "Below cutoff",
            10,
            teal if r["flagged"] else muted,
            True,
        )
    text(38, 157, "How to read these results", 12, ink, True)
    for i, line in enumerate(
        [
            "Each flag compares an unrounded score to its validation threshold. Scores are uncalibrated.",
            "The model cannot determine disease severity or rule out a finding. False results are possible.",
            "NIH test set, 25,596 images. Macro AUROC 0.679, macro F1 0.208, macro precision 0.147.",
            "Research prototype only. Do not use for diagnosis, triage or treatment decisions.",
        ]
    ):
        text(38, 137 - 16 * i, line, 10, muted)
    block(38, 63, 519, 1, "#CDDADD")
    text(38, 42, "LungXAI    /    Local analysis", 9, teal, True)
    text(435, 42, "Research use only", 9, muted)
    pdf.showPage()
    block(0, 730, 596, 112, ink)
    text(38, 796, "LungXAI    /    V2     +     Research use only", 11, "#91F3DF", True)
    text(38, 754, "Analysis summary", 24, "#FFFFFF", True)
    flags = [r for r in rows if r["flagged"]]
    text(38, 697, "HIGHEST-SCORING FLAG" if flags else "MODEL FLAGS", 10, teal, True)
    text(
        38,
        670,
        flags[0]["name"].replace("_", " ")
        if flags
        else "No supported findings flagged",
        18,
        ink,
        True,
    )
    if flags:
        r = flags[0]
        text(
            38,
            651,
            f"Score {r['score']:.2%}   /   Cutoff {r['threshold']:.2%}.   Scores across labels do not rank disease likelihood.",
            10,
            muted,
        )
    else:
        text(
            38,
            651,
            "All 12 scores fell below their cutoffs. Conditions may still be present.",
            10,
            muted,
        )
    other = ", ".join(r["name"].replace("_", " ") for r in flags[1:]) or "None"
    for i, line in enumerate(wrap("Additional flags  /  " + other, 89)):
        text(38, 631 - i * 14, line, 10, ink)
    block(38, 548, 519, 42, "#E8F6F4")
    text(50, 573, "Clinical severity undetermined", 11, teal, True)
    text(
        50,
        557,
        "The model was trained on finding labels without severity grades.",
        10,
        ink,
    )
    text(38, 523, "Selected finding   /   " + title, 13, ink, True)
    meaning, symptoms, source, url = NOTES[target]
    text(38, 504, meaning, 9.6, muted)
    text(38, 489, symptoms, 9.6, muted)
    text(38, 471, source + "    [open reference]", 9, teal, True)
    pdf.linkURL(url, (38, 466, 225, 482), relative=0)
    text(38, 441, "Input sensitivity", 13, ink, True)
    text(
        38,
        423,
        "Original plus four variants with brightness +/-5 gray levels or contrast +/-5%.",
        10,
        muted,
    )
    text(
        38,
        409,
        "The range describes score variation only. An unchanged flag can still be wrong.",
        10,
        muted,
    )
    block(38, 378, 519, 21, ink)
    for x, v in [(47, "Finding"), (232, "Score range"), (396, "Flag change")]:
        text(x, 385, v, 9, "#FFFFFF", True)
    for i, row in enumerate(rows):
        y = 362 - i * 18
        st = row["stability"]
        if i % 2:
            block(38, y - 5, 519, 18, "#F1F6F7")
        text(47, y, row["name"].replace("_", " "), 9.5, ink)
        text(232, y, f"{st['min']:.2%}  -  {st['max']:.2%}", 9.5, ink)
        text(
            396,
            y,
            "Crossed cutoff" if st["crossed"] else "Unchanged",
            9.5,
            teal if st["crossed"] else muted,
            st["crossed"],
        )
    text(38, 129, "Review and follow-up", 12, ink, True)
    text(
        38,
        111,
        "For a real health concern, ask a clinician to review the original scan and symptoms.",
        10,
        muted,
    )
    text(
        38,
        95,
        "Severe breathing difficulty calls for emergency help regardless of the scores.",
        10,
        muted,
    )
    pdf.linkURL("https://www.nhs.uk/symptoms/shortness-of-breath/", (38, 91, 485, 106))
    block(38, 63, 519, 1, "#CDDADD")
    text(38, 42, "LungXAI    /    Educational context only", 9, teal, True)
    text(526, 42, "2 / 2", 9, muted)
    pdf.showPage()
    pdf.save()
    return buffer.getvalue()
