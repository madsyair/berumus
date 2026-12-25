"""Shared by the checkers: the core under test, the corpus, real LaTeX as judge, and the way findings are reported."""
import glob
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CORE = os.environ.get("FI_CORE", os.path.join(HERE, "..", "core"))
LO = os.environ.get("FI_LO", os.path.join(HERE, "..", "libreoffice"))
WORD = os.environ.get("FI_WORD", os.path.join(HERE, "..", "word"))
OUT = os.environ.get("FI_OUT", os.path.join(HERE, "out"))
SEED = int(os.environ.get("FI_SEED", "1"))
sys.path.insert(0, os.path.join(CORE, "bindings"))
from formulaink import Core, EquationError  # noqa: E402

LIBRARY = os.environ.get("FI_LIB", os.path.join(CORE, "dist/libformulaink-x86_64.so"))
FONT = os.path.join(WORD, "fonts/latinmodern-math.otf")


def core():
    c = Core(LIBRARY)
    c.load_font("lm", FONT)
    return c


def corpus(generated=0):
    """[(name of the set, formula)]"""
    items = []
    for path in sorted(glob.glob(os.path.join(HERE, "corpus", "*.txt"))):
        name = os.path.basename(path)[:-4]
        with open(path, encoding="utf-8") as f:
            items += [(name, line.rstrip("\n")) for line in f if line.strip() and not line.startswith("%%")]
    if generated:
        from generate import formulas
        items += [("random", s) for s in formulas(SEED, generated)]
    return items


class Report:
    """Collects findings.  A finding is (kind, item, detail); known.json explains those that are accepted."""

    def __init__(self, checker):
        self.checker, self.findings, self.checked = checker, [], 0
        with open(os.path.join(HERE, "known.json"), encoding="utf-8") as f:
            self.known = json.load(f).get(checker, [])

    def ok(self, n=1):
        self.checked += n

    def fail(self, kind, item, detail=""):
        self.checked += 1
        why = next((k["why"] for k in self.known if re.fullmatch(k["kind"], kind) and re.search(k["item"], item)
                    and re.search(k.get("detail", ""), str(detail))), None)
        self.findings.append({"kind": kind, "item": item, "detail": str(detail)[:600], "known": why})

    def test(self, good, kind, item, detail=""):
        if good:
            self.ok()
        else:
            self.fail(kind, item, detail)
        return good

    def finish(self):
        os.makedirs(OUT, exist_ok=True)
        new = [f for f in self.findings if not f["known"]]
        with open(os.path.join(OUT, self.checker + ".json"), "w", encoding="utf-8") as f:
            json.dump({"checker": self.checker, "checked": self.checked, "findings": self.findings}, f, ensure_ascii=False, indent=1)
        print("%s: %d checks, %d findings, %d accepted" % (self.checker, self.checked, len(new), len(self.findings) - len(new)))
        if "-v" in sys.argv:
            for f in new:
                print("  [%s] %s\n      %s" % (f["kind"], f["item"], f["detail"].replace("\n", "\n      ")))
        return 1 if new else 0


# ------------------------------------------------------------- real LaTeX

PREAMBLE = r"""\documentclass[10pt]{article}
\usepackage[T1]{fontenc}\usepackage[utf8]{inputenc}\usepackage{lmodern}
\usepackage{amsmath,amssymb,mathtools,mathrsfs,cancel,stmaryrd,bm,esint,extarrows}
\usepackage[normalem]{ulem}\usepackage[HTML]{xcolor}
\DeclareMathSymbol{\intop}{\mathop}{largesymbols}{"52}\DeclareMathSymbol{\ointop}{\mathop}{largesymbols}{"48}
\DeclareRobustCommand{\int}{\intop\nolimits}\DeclareRobustCommand{\oint}{\ointop\nolimits}
\definecolor{green}{HTML}{008000}\definecolor{orange}{HTML}{FF8000}
\providecommand{\wideparen}[1]{\overset{\frown}{#1}}\providecommand{\overarc}[1]{\overset{\frown}{#1}}
\pagestyle{empty}\hoffset=-1in\voffset=-1in\topmargin=0pt\headheight=0pt\headsep=0pt\oddsidemargin=0pt
\newbox\eq
\begin{document}\normalsize
"""
_OUTER = {"equation": "", "equation*": "", "displaymath": "", "math": "", "align": "aligned", "align*": "aligned",
          "gather": "gathered", "gather*": "gathered", "multline": "gathered", "eqnarray": "aligned"}


def as_display(latex):
    """What an author means by the formula, in a form that fits in one box."""
    s = latex.strip()
    for a, b in (("$$", "$$"), ("\\[", "\\]"), ("\\(", "\\)"), ("$", "$")):
        if s.startswith(a) and s.endswith(b) and len(s) > len(a) + len(b):
            s = s[len(a):-len(b)]
            break
    for outer, inner in _OUTER.items():
        if s.startswith("\\begin{%s}" % outer) and s.endswith("\\end{%s}" % outer):
            body = s[len("\\begin{%s}" % outer):-len("\\end{%s}" % outer)]
            s = "\\begin{%s}%s\\end{%s}" % (inner, body, inner) if inner else body
    depth = 0
    for m in re.finditer(r"\\(begin|end)\b|\\\\|(?<!\\)&", s):
        depth += {"\\begin": 1, "\\end": -1}.get(m.group(0), 0)
        if not depth and m.group(0) in ("\\\\", "&"):
            return "\\begin{aligned}%s\\end{aligned}" % s
    return s


# The same font file as FormulaInk's own drawings, so that only the layout can differ.
UNICODE = r"""\documentclass[10pt]{article}
\usepackage{amsmath,cancel,mathtools}
\usepackage[math-style=TeX,mathbf=sym]{unicode-math}
\setmathfont{latinmodern-math.otf}
\pagestyle{empty}\hoffset=-1in\voffset=-1in\newbox\eq
\let\pdfpagewidth\pagewidth\let\pdfpageheight\pageheight
\begin{document}
"""


def tex(formulas, folder, dpi=150, engine="pdflatex", preamble=None):
    """Typeset with pdfLaTeX, or with LuaLaTeX and the preamble UNICODE.  -> [{error, width, height, depth, image}] with sizes in points, cached by content."""
    import numpy as np
    from PIL import Image
    preamble = preamble or PREAMBLE
    cache = os.path.join(tempfile.gettempdir(), "fi-tex-cache")
    os.makedirs(cache, exist_ok=True)
    key = lambda s: os.path.join(cache, hashlib.sha1((preamble + str(dpi) + s).encode()).hexdigest())
    todo = [s for s in dict.fromkeys(formulas) if not os.path.exists(key(s) + ".json")]
    chunks = [todo[i:i + 150] for i in range(0, len(todo), 150)]

    def run(job):
        number, chunk = job
        d = os.path.join(folder, engine + str(number))
        os.makedirs(d, exist_ok=True)
        body = "".join(
            "\\typeout{@@%d}\n\\begingroup\\setbox\\eq=\\hbox{$\\displaystyle %s$}\\global\\setbox\\eq=\\box\\eq\\endgroup\n"
            "\\typeout{@=%d \\the\\wd\\eq\\space\\the\\ht\\eq\\space\\the\\dp\\eq}\n"
            "\\pdfpagewidth=\\dimexpr\\wd\\eq+20pt\\pdfpageheight=\\dimexpr\\ht\\eq+\\dp\\eq+20pt\n"
            "\\shipout\\vbox{\\vskip10pt\\hbox{\\hskip10pt\\box\\eq}}\n" % (i, s, i) for i, s in enumerate(chunk))
        with open(d + "/t.tex", "w", encoding="utf-8") as f:
            f.write(preamble + body + "\\end{document}\n")
        subprocess.run([engine, "-interaction=nonstopmode", "t.tex"], cwd=d, capture_output=True, timeout=170)
        with open(d + "/t.log", encoding="utf-8", errors="replace") as f:
            log = f.read()
        parts = re.split(r"^@@(\d+)$", log, flags=re.M)
        errors, sizes = {}, {}
        for n, text in zip(parts[1::2], parts[2::2]):
            e = re.search(r"^! (.*)$", text, re.M)
            if e:
                errors[int(n)] = e.group(1)
            m = re.search(r"^@=\d+ ([\d.-]+)pt ([\d.-]+)pt ([\d.-]+)pt", text, re.M)
            if m:
                sizes[int(n)] = tuple(float(x) * 72 / 72.27 for x in m.groups())
        subprocess.run(["pdftoppm", "-r", str(dpi), "-png", "t.pdf", "p"], cwd=d, capture_output=True)
        if not sizes and number < 1000:
            raise RuntimeError("%s typeset nothing: %s" % (engine, "".join(re.findall(r"^!.*$", log, re.M)[:3])))
        pages = sorted(glob.glob(d + "/p-*.png"))
        whole = len(pages) == len(chunk)
        for i, s in enumerate(chunk):
            error = errors.get(i) or (None if i in sizes and whole else "not typeset")
            w, h, dp = sizes.get(i, (0, 0, 0))
            if not error:
                os.replace(pages[i], key(s) + ".png")
            with open(key(s) + ".json", "w") as f:
                json.dump({"error": error, "width": w, "height": h, "depth": dp}, f)
        return whole

    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(3) as pool:
        for (n, chunk), good in zip(enumerate(chunks), pool.map(run, enumerate(chunks))):
            if not good and len(chunk) > 1:     # one formula broke the run: find it
                for s in chunk:
                    with open(key(s) + ".json") as f:
                        broken = json.load(f)["error"] == "not typeset"
                    if broken:
                        os.unlink(key(s) + ".json")
                        run((1000 + n, [s]))
    out = []
    for s in formulas:
        with open(key(s) + ".json") as f:
            r = json.load(f)
        r["image"] = None if r["error"] else np.asarray(Image.open(key(s) + ".png").convert("L"))
        out.append(r)
    return out


def difference(a, b):
    """0 (same ink) to 1 (nothing in common) for two pictures with the same left edge; small shifts are forgiven."""
    import numpy as np
    a, b = (np.maximum(0, 255 - x.astype(np.int16)) for x in (a, b))
    h, w = max(a.shape[0], b.shape[0]), max(a.shape[1], b.shape[1])

    def fit(x):
        rows = np.flatnonzero(x.max(1) > 40)
        x = x[rows[0]:rows[-1] + 1] if len(rows) else x[:1]
        out = np.zeros((h + 4, w + 4), np.int16)
        out[2:2 + x.shape[0], 2:2 + x.shape[1]] = x
        return out

    def spread(x):
        r = x.copy()
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                r = np.maximum(r, np.roll(np.roll(x, dy, 0), dx, 1))
        return r
    a, b = fit(a), fit(b)
    lost = np.maximum(0, a - spread(b)).sum() + np.maximum(0, b - spread(a)).sum()
    return float(lost) / max(1, int(a.sum() + b.sum()))
