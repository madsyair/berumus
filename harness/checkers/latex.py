"""Checks LaTeX results against real LaTeX: what goes in must look the same as what comes out, and as our own drawing."""
import os
import subprocess
import sys
import tempfile

import numpy as np
from PIL import Image

import common
from common import EquationError, Report, as_display, core, corpus, difference, tex

report, c = Report("latex"), core()
items = corpus(int(os.environ.get("EQ_RANDOM", "250")))
folder = tempfile.mkdtemp(prefix="fi-latex")
rows = []
for group, source in items:
    try:
        tree = c.call("fromLatex", latex=source)
        rows.append((source, tree, c.call("toLatex", tree=tree), None))
    except EquationError as e:
        rows.append((source, None, None, str(e)))
judged = tex([as_display(r[0]) for r in rows] + [as_display(r[2] or "x") for r in rows], folder)
before, after = judged[:len(rows)], judged[len(rows):]
gallery = []
for (source, tree, latex, error), a, b in zip(rows, before, after):
    if error:
        if a["error"]:
            report.ok()     # neither accepts it
        else:
            report.fail("rejected", source, error)
        continue
    again = c.call("toLatex", latex=latex)
    report.test(again == latex, "unstable", source, "%s\nthen %s" % (latex, again))
    if not report.test(not b["error"], "invalid", source, "%s: %s" % (latex, b["error"])) or a["error"]:
        continue
    d = difference(a["image"], b["image"])
    report.test(d < .03 and abs(a["width"] - b["width"]) < 1 and abs(a["height"] + a["depth"] - b["height"] - b["depth"]) < 1,
                "meaning", source, "%s\nink %.2f, width %.1f -> %.1f, height %.1f -> %.1f" % (
                    latex, d, a["width"], b["width"], a["height"] + a["depth"], b["height"] + b["depth"]))
    gallery.append((source, tree, latex, b))

# Our own drawing of the same tree against pdfLaTeX, and against LuaLaTeX with the same font:
# it is wrong only if it is like neither of them.
judged = tex([as_display(latex) for _, _, latex, _ in gallery], folder, engine="lualatex", preamble=common.UNICODE)
unjudged = sum(1 for b in judged if b["error"])
gallery = [(source, tree, [b, lua] if not lua["error"] else [b]) for (source, tree, _, b), lua in zip(gallery, judged)]
print("latex: %d drawings compared, %d not typeset by LuaLaTeX" % (len(gallery), unjudged))
svgs = []
for i, (source, tree, _) in enumerate(gallery):
    p = c.call("picture", tree=tree, font="lm", size=9.963, display=True, svg=True)
    with open("%s/%d.svg" % (folder, i), "w", encoding="utf-8") as f:
        f.write(p["svg"])
    svgs.append(p)
subprocess.run("ls *.svg | xargs -P4 -n20 sh -c 'for f; do rsvg-convert -b white -d 150 -p 150 $f -o ${f%.svg}.png; done' -", shell=True, cwd=folder)
sheet = []
ink = lambda x: (lambda cols, rws: (cols[-1] - cols[0], rws[-1] - rws[0]) if len(cols) else (0, 0))(
    np.flatnonzero(x.min(0) < 160), np.flatnonzero(x.min(1) < 160))
for i, ((source, tree, judges), p) in enumerate(zip(gallery, svgs)):
    # Drawn at 9.963 points, LaTeX's 10pt.  Only ink is measured: the boxes may have room around it.
    ours = np.asarray(Image.open("%s/%d.png" % (folder, i)).convert("L"))
    (w1, h1), off = ink(ours), []
    room = 5 if "\\left" in source or "matrix" in source else 3      # LaTeX's brackets grow in steps
    for b in judges:
        w, h = b["width"], b["height"] + b["depth"]
        dw, dh = [(x - y) * 72 / 150 for x, y in zip((w1, h1), ink(b["image"]))]
        off.append((abs(dw) / max(3, .045 * w), dw, w, abs(dh) / max(room, .08 * h), dh, h, b))
    # The two LaTeX engines differ between themselves; width and height may each be like either.
    wide, dw, w = min(off, key=lambda x: x[0])[:3]
    high, dh, h, b = min(off, key=lambda x: x[3])[3:]
    worst = max(wide, high)
    if not report.test(worst <= 1, "drawing", source, "ink width %+.1f of %.1f, height %+.1f of %.1f points" % (dw, w, dh, h)):
        sheet.append((source, ours, b["image"]))
if sheet:       # pictures of the differences, ours above LaTeX's
    os.makedirs(common.OUT, exist_ok=True)
    height = sum(a.shape[0] + b.shape[0] + 24 for _, a, b in sheet[:40])
    page, y = Image.new("L", (900, height), 255), 0
    for _, a, b in sheet[:40]:
        page.paste(Image.fromarray(a), (4, y + 4)); y += a.shape[0] + 6
        page.paste(Image.fromarray(b), (4, y)); y += b.shape[0] + 8
        page.paste(0, (0, y, 900, y + 2)); y += 10
    page.save(os.path.join(common.OUT, "latex-drawing.png"))
sys.exit(report.finish())
