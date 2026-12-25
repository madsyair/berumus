"""Checks conversions: every format there and back, and against readers and writers that are not ours
(pandoc for Word equations and MathML, the Ruby gem mathtype_to_mathml for MathType, LibreOffice for its Math text)."""
import json
import os
import random
import re
import shutil
import subprocess
import sys
import tempfile
import time
import zipfile
from concurrent.futures import ThreadPoolExecutor

import common
from common import EquationError, Report, as_display, core, corpus, difference, tex

report, c = Report("conversion"), core()
folder = tempfile.mkdtemp(prefix="fi-conversion")
MATH = 'xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"'
WORD = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'

items = []
for group, source in corpus(int(os.environ.get("EQ_RANDOM", "150"))):
    try:
        tree = c.call("fromLatex", latex=source)
        items.append((source, tree, c.call("toLatex", tree=tree)))
    except EquationError:
        pass    # the LaTeX checker judges these


def plain(latex):
    """The formula without what does not change its meaning: spaces, sizes of brackets, spare braces."""
    s = re.sub(r"\\(left|right|middle|displaystyle|limits|nolimits|d(?=frac))(?![A-Za-z])|\\[,;:! ]|\\q?quad(?![A-Za-z])|\\hspace\{[^}]*\}|~", " ", latex)
    s = s.replace("\\frac", "\\frac").replace("{,}", ",").replace("\\middle", "")
    s = re.sub(r"\\(?:operatorname|text|mathrm|mbox)\*?\{([^{}]*)\}", lambda m: m.group(1).replace(" ", ""), s)
    s = re.sub(r"\\begin\{(aligned|gathered|array|matrix|smallmatrix)\}(\{[lcr|]*\})?", r"\\begin{table}", s)
    s = re.sub(r"\\end\{(aligned|gathered|array|matrix|smallmatrix)\}", r"\\end{table}", s)
    s = re.sub(r"\\hline|(?<!\\)&(?=\s*[=<>])", "", s)
    s = re.sub(r"\\([A-Za-z]+)\s+(?![A-Za-z])", r"\\\1", s)
    s = re.sub(r"(?<!\\)\s+", lambda m: " ", s)
    s = re.sub(r"(\\[A-Za-z]+) (?=[A-Za-z])|\s+", lambda m: (m.group(1) + " ") if m.group(1) else "", s)
    before = None
    while s != before:      # braces around one sign
        before, s = s, re.sub(r"\{(\\?[A-Za-z]+|.)\}", lambda m: m.group(1) if len(m.group(1)) == 1 else m.group(0), s)
    return s


pending = []       # differences in writing that pdfLaTeX has to judge: the same picture is no difference


# What the gem leaves out or reads wrongly itself: roots, tables, alphabets, text, colours, doubled accents, one-sided brackets.
GEM_LACKS = re.compile(r"\\(begin|sqrt|math(frak|bb|cal|rm)|text|left\.|right\.|textcolor|binom|pmod|big(cup|cap|o|v|w)|x(right|left)|boxed|over(set|bracket|line)|not|[a-zA-Z]*(large|small|tiny|huge)\b)"
                       r"|\\(hat|bar|vec|tilde|dot|ddot|underline)\{\\(hat|bar|vec|tilde|dot|underline)", re.I)


def upright(latex):
    """Letters only: the gem keeps neither bold nor the difference between lim and l i m."""
    s = re.sub(r"\\(mathbf|boldsymbol|operatorname\*?|mathrm)\{([^{}]*)\}", lambda m: m.group(2), latex)
    s = re.sub(r"\\(limsup|liminf|lim|log|ln|exp|sinh|cosh|tanh|coth|sin|cos|tan|cot|sec|csc|arc[a-z]{3}|max|min|gcd|det|dim|ker|deg|hom|sup|inf|Pr|arg|lg)(?![A-Za-z])", r"\1 ", s)
    s = re.sub(r"\\left\\?[{|(\[]|\\right\\?[}|)\]]", lambda m: ("\\|" if m.group(0).endswith("\\|") else m.group(0)[-1]), s)
    return re.sub(r"\s", "", re.sub(r"\\underset\{(.*?)\}\{(\w+)\}", r"\2_{\1}", s)).replace("\\{", "{").replace("\\}", "}")


def loose(latex):
    """For what pandoc makes of a formula: it has one kind of hat and bar, no colours, sizes or brackets of its own,
    writes empty scripts, and puts braces around the operand of a sum or a function."""
    for a, b in ((r"\overset{\to}", r"\vec"), (r"\overset{\leftarrow}", r"\overleftarrow"), (r"\overset{\leftrightarrow}", r"\overleftrightarrow"), (r"\underset{\to}", r"\underrightarrow"),
                 (r"\overset{⎴}", r"\overbracket"), (r"\underset{⎵}", r"\underbracket"), (r"\underset{¯}", r"\underline"), ("{,}", ","), (r"\overset{\sim}", r"\tilde"), (r"\overset{˙}", r"\dot"), (r"\overset{¨}", r"\ddot"), (r"\overset{˚}", r"\mathring"), (r"\left.", ""), (r"\right.", ""), (r"\cap", " n "), (r"\cup", " u "), (r"\substack", "")):
        latex = latex.replace(a, b)
    latex = re.sub(r"\\(begin|end)\{(cases|\w*matrix|aligned|gathered|array)\}(\{[lcr|]+\})?|\\[hv]line|\\\\|&", "", latex)
    latex = re.sub(r"\\(under|over)set\{(\w)\}\{(\\(?:under|over)brace\{\w\})\}", lambda m: m.group(3) + ("_" if m.group(1) == "under" else "^") + m.group(2), latex)
    s = upright(re.sub(r"\\text(color(\[HTML\])?\{\w+\}|bf)|\\(cancel|sout|boxed)(?![a-z])", "", latex.replace("{,}", ",")))
    for a, b in (("widehat", "hat"), ("widetilde", "tilde"), ("overline", "bar"), ("overset", "over"), ("xrightarrow", "over"), ("dfrac", "frac"), ("tfrac", "frac"), ("middle", ""), ("Vert", "|"),
                 ("lVert", "|"), ("rVert", "|"), ("parallel", "|"), ("mathrm", ""), ("left", ""), ("right", ""), ("text", ""), ("setminus", "backslash"), ("choose", "over"), ("binom", "frac"), ("operatorname\\*?", "")):
        s = re.sub(r"\\%s(?![A-Za-z])" % a, ("\\\\" + b) if len(b) > 1 else b, s)
    s = re.sub(r"\\[,;:! ]|\\q?quad|\\\||\s", lambda m: "|" if m.group(0) == "\\|" else "", s)
    return re.sub(r"[_^]\{\}|[{}]", "", s)


def same(kind, source, want, got):
    if plain(want) == plain(got) or kind.endswith("-to-pandoc") and loose(want) == loose(got):
        report.ok()
    else:
        pending.append((kind, source, want, got))


def back(kind, source, latex, read):
    try:
        got = read()
    except EquationError as e:
        return report.fail(kind, source, "not read back: %s" % e)
    same(kind, source, latex, got)


# -- there and back
started = time.time()
omml, mathml, mtef = [], [], []
for source, tree, latex in items:
    to = lambda op, **more: c.call(op, tree=tree, **more)
    text = lambda t: c.call("toLatex", tree=t)
    for inline in (True, False):
        ole = to("toOle", inline=inline, size=12)
    mtef.append(to("toMtef", inline=False, size=12))
    omml.append(to("toOmml", size=11))
    mathml.append(to("toMathml", display=True))
    back("mathtype", source, latex, lambda: text(c.call("readFile", data=ole)))
    wmf = to("picture", font="lm", size=12, display=True, wmf=True, equation=True)["wmf"]
    back("wmf", source, latex, lambda: text(c.call("readFile", data=wmf)))
    back("word", source, latex, lambda: text(c.call("fromOmml", xml=omml[-1], around=11)))
    back("mathml", source, latex, lambda: text(c.call("fromMathml", xml=mathml[-1])))
print("conversion: there and back %.0f s" % (time.time() - started))


# -- other programs
def docx(path, formulas):
    """A Word document with one formula in every paragraph."""
    body = "".join("<w:p><m:oMathPara>%s</m:oMathPara></w:p>" % f for f in formulas)
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" '
                   'ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType='
                   '"application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')
        z.writestr("_rels/.rels", '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type='
                   '"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>')
        z.writestr("word/document.xml", "<w:document %s %s><w:body>%s</w:body></w:document>" % (WORD, MATH, body))


def math_of(doc):
    """The formula of every paragraph in pandoc's JSON, None where there is none."""
    found = []
    for block in doc["blocks"]:
        hits = []

        def walk(x):
            if isinstance(x, dict):
                hits.append(x["c"][1]) if x.get("t") == "Math" else [walk(v) for v in x.values()]
            elif isinstance(x, list):
                [walk(v) for v in x]
        walk(block)
        found.append(hits[0] if len(hits) == 1 else None)
    return found


def pandoc_reads(kind, name, file_format):
    r = subprocess.run(["pandoc", "-f", file_format, "-t", "json", name], capture_output=True, text=True, timeout=100)
    found = math_of(json.loads(r.stdout)) if r.returncode == 0 else []
    if len(found) != len(items):
        report.fail(kind, "all", "pandoc: %d of %d formulas. %s" % (len(found), len(items), r.stderr[:200]))
        return
    for (source, _, latex), got in zip(items, found):
        if got is None:
            report.fail(kind, source, "pandoc finds no formula")
            continue
        try:
            got = c.call("toLatex", latex=got)
        except EquationError as e:
            report.fail(kind, source, "pandoc reads: %s (%s)" % (got, e))
            continue
        same(kind, source, latex, got)


def pandoc_writes():
    """pandoc turns the LaTeX into Word equations and MathML; we read those."""
    doc = {"pandoc-api-version": [1, 23, 1], "meta": {}, "blocks": [
        {"t": "Para", "c": [{"t": "Math", "c": [{"t": "DisplayMath"}, latex]}]} for _, _, latex in items]}
    source = os.path.join(folder, "in.json")
    with open(source, "w") as f:
        json.dump(doc, f)
    subprocess.run(["pandoc", "-f", "json", "-t", "docx", "-o", folder + "/out.docx", source], capture_output=True, timeout=100)
    with zipfile.ZipFile(folder + "/out.docx") as z:
        xml = z.read("word/document.xml").decode()
    paragraphs = re.findall(r"<w:p>.*?</w:p>", xml, re.S)
    html = subprocess.run(["pandoc", "-f", "json", "-t", "html", "--mathml", source], capture_output=True, text=True, timeout=100).stdout
    for kind, op, parts, tag in (("pandoc-to-word", "fromOmml", paragraphs, "m:oMath"), ("pandoc-to-mathml", "fromMathml", re.findall(r"<p>.*?</p>", html, re.S), "math")):
        if len(parts) != len(items):
            report.fail(kind, "all", "%d of %d" % (len(parts), len(items)))
            continue
        for (source, _, latex), p in zip(items, parts):
            m = re.search(r"<%s[ >].*</%s>" % (tag, tag), p, re.S)
            if m:       # pandoc keeps LaTeX it does not know as text
                back(kind, source, latex, lambda: c.call("toLatex", tree=c.call(op, xml=m.group(0))))


def ruby():
    """MathType's format read by the gem mathtype_to_mathml."""
    for i, ((source, tree, _), _) in enumerate(zip(items, mtef)):
        with open("%s/%04d.bin" % (folder, i), "wb") as f:
            f.write(c.call("toOle", tree=tree, inline=False, size=12))
    script = os.path.join(os.path.dirname(os.path.abspath(__file__)), "mathtype.rb")
    r = subprocess.run(["ruby", script, folder], capture_output=True, text=True, timeout=170)
    if r.returncode:
        return report.fail("mathtype-gem", "all", r.stderr[-300:])
    for (source, _, latex), line in zip(items, r.stdout.splitlines()):
        xml = json.loads(line)
        if xml.startswith("!"):
            report.fail("mathtype-gem", source, xml)
        elif not GEM_LACKS.search(latex):
            back("mathtype-gem", source, upright(latex), lambda: upright(c.call("toLatex", tree=c.call("fromMathml", xml=xml))))


def office():
    """LibreOffice reads our Math text and writes MathML; it also opens the Word document."""
    texts = [c.call("toStarmath", tree=tree)["text"] for _, tree, _ in items]
    with open(folder + "/star.json", "w") as f:
        json.dump(texts, f)
    script = os.path.join(os.path.dirname(os.path.abspath(__file__)), "starmath.py")
    r = subprocess.run(["/usr/bin/python3", script, folder], capture_output=True, text=True, timeout=170)
    if r.returncode:
        return report.fail("starmath", "all", r.stderr[-300:])
    with open(folder + "/star-out.json") as f:
        answers = json.load(f)
    for (source, _, latex), text, xml in zip(items, texts, answers):
        if xml is None:
            report.fail("starmath-crash", source, "LibreOffice crashes on: " + text)
            continue
        if "<merror" in xml or "¿" in xml:
            report.fail("starmath", source, "LibreOffice cannot read: " + text)
            continue
        try:
            got = c.call("toLatex", tree=c.call("fromMathml", xml=re.sub(r"<annotation.*?</annotation>", "", xml, flags=re.S)))
        except EquationError as e:
            report.fail("starmath", source, "%s (%s)" % (text, e))
            continue
        same("starmath", source, latex, got)


docx(folder + "/ours.docx", omml)
with open(folder + "/ours.html", "w", encoding="utf-8") as f:
    f.write("<html><body>%s</body></html>" % "\n".join("<p>%s</p>" % m for m in mathml))
jobs = [lambda: pandoc_reads("word-to-pandoc", folder + "/ours.docx", "docx"), lambda: pandoc_reads("mathml-to-pandoc", folder + "/ours.html", "html"),
        pandoc_writes, ruby, office]
with ThreadPoolExecutor(4) as pool:
    for f in [pool.submit(j) for j in jobs]:
        f.result()
print("conversion: with other programs %.0f s" % (time.time() - started))

# -- damaged data: an error or a formula, never a crash or a long wait
r, slow = random.Random(common.SEED), 0
for n in range(int(os.environ.get("EQ_DAMAGED", "4000"))):
    i = r.randrange(len(items))
    op, key, data = r.choice([("readFile", "data", None), ("fromMtef", "data", mtef[i]), ("fromOmml", "xml", omml[i]), ("fromMathml", "xml", mathml[i]), ("fromLatex", "latex", items[i][2])])
    if data is None:
        data = c.call("toOle", tree=items[i][1], inline=True, size=12)
    data = list(data)
    for _ in range(r.randint(1, 6)):
        at = r.randrange(len(data)) if data else 0
        change = r.random()
        if change < .5 and data:
            data[at] = r.randrange(256) if key == "data" else r.choice("{}\\<>/&^_ \u0301é")
        elif change < .7:
            del data[at:at + r.randint(1, 40)]
        elif change < .85:
            data[at:at] = data[at:at + r.randint(1, 60)]
        else:
            data = data[:at]
    data = bytes(data) if key == "data" else "".join(data)
    begin = time.time()
    try:
        c.call("toLatex", tree=c.call(op, **{key: data}))
        c.call("toOmml", tree=c.call(op, **{key: data}), size=11)
    except EquationError:
        pass
    if time.time() - begin > 1:
        report.fail("slow", repr(data)[:200], "%.1f s" % (time.time() - begin))
    else:
        report.ok()

# -- the same picture in LaTeX is no difference
# Spaces are left out of the comparison: other programs set their own.
judged = tex([as_display(x) for p in pending for x in p[2:]], folder)
for (kind, source, want, got), a, b in zip(pending, judged[::2], judged[1::2]):
    alike = not a["error"] and not b["error"] and difference(a["image"], b["image"]) < .03
    report.test(alike, kind, source, "%s\n%s%s" % (want, got, "\n" + b["error"] if b["error"] else ""))
shutil.rmtree(folder)
sys.exit(report.finish())
