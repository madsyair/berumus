"""Equations and files that nobody would write by hand, read and written by the Rust library, the Python fallback, WebAssembly and JavaScript.

Every answer must come in time, stay in proportion to what was asked, and hold nothing but the format's own words:
what a document has as text stays text.  EQ_SEED picks the random ones."""
import json
import os
import random
import re
import struct
import subprocess
import sys
import tempfile
import time
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor

from common import CORE, FONT, LIBRARY, LO, SEED, WORD, Report

HERE = os.path.dirname(os.path.abspath(__file__))
SECONDS = {"rust": 2, "python": 6}              # processor time for one answer, on a computer that needs REFERENCE for reference()
REFERENCE = 0.1
LARGEST = lambda asked: 6_000_000 + 1000 * asked    # characters of one answer
TOGETHER = 100                                  # seconds for one build
WRITERS = ("toLatex", "toMathml", "toOmml", "toStarmath", "toAsciimath", "toMtef", "toOle", "picture")

SIGNS = list("^~#$%&_{}\\\"'<>;@`|/()[]!?*+-=:,.") + ["^^", "\u2016", "\u2191", "\u221a", "\u0302", "\u200b", "\u202e", "\ufffe", "\u0001", "\U0001d465"]
WORDS = [r"\strange{a}", "^^5cstrange", "}{strange", "$strange$", "%strange", '"strange', '" strange "', "<strange a='1'>", "&strange;", "]]>strange",
         "\\end{matrix}strange", "12\\strange", "1^^2", "1{2", "strange\\", "#1", "\\\\strange", "{} over {strange", "\" strange=\"1"]


# ------------------------------------------------------------- what is asked

def xml(s):
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")


def row(*items):
    return {"t": "Row", "items": list(items)}


def ch(c, style=""):
    return {"t": "Ch", "c": c, "style": style}


def math(s):
    return '<math xmlns="http://www.w3.org/1998/Math/MathML">%s</math>' % s


def word(s):
    return ('<m:oMath xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math" '
            'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">%s</m:oMath>' % s)


X, EQ = ch("x"), ch("=")
RUN = "<m:r><m:t>%s</m:t></m:r>"
NODE = lambda t: lambda **k: {"t": t, **k}
SCRIPT, FRAC, ROOT, FENCE, BIG, MANY, ACCENT, BRACE, STACK, MATRIX = map(
    NODE, ("Script", "Frac", "Root", "Fence", "BigOp", "UnderOver", "Accent", "Brace", "Stack", "Matrix"))

# One more level around a tree.
TREES = {
    "row": lambda b: row(X, b), "subscript": lambda b: SCRIPT(base=X, sub=b, sup=X), "base": lambda b: SCRIPT(base=b, sup=X),
    "before": lambda b: SCRIPT(base=X, sub=b, pre=True), "fraction": lambda b: FRAC(num=b, den=X, kind=""), "slash": lambda b: FRAC(num=b, den=X, kind="slash"),
    "binomial": lambda b: FRAC(num=X, den=b, kind="binom"), "root": lambda b: ROOT(body=b, index=X), "index": lambda b: ROOT(body=X, index=b),
    "brackets": lambda b: FENCE(left="(", right=")", body=b), "odd brackets": lambda b: FENCE(left="^", right="a", body=b),
    "sum": lambda b: BIG(op="\u2211", sub=X, body=b, limits=True), "integral": lambda b: BIG(op="\u222b", sub=b, limits=False),
    "under": lambda b: MANY(base=b, under=X), "over": lambda b: MANY(base=X, over=b), "arrow": lambda b: MANY(base=ch("\u27f6"), under=b, over=X),
    "hat": lambda b: ACCENT(base=b, kind="hat"), "bar": lambda b: ACCENT(base=b, kind="bar", under=True),
    "brace": lambda b: BRACE(body=b, note=X, top=True), "note": lambda b: BRACE(body=X, note=b), "square": lambda b: BRACE(body=b, note=X, square=True),
    "lines": lambda b: STACK(rows=[row(X, EQ, b), X], align="="), "pile": lambda b: STACK(rows=[b, X], align="l"),
    "matrix": lambda b: MATRIX(rows=[[b, X], [X]], align="c"), "small": lambda b: MATRIX(rows=[[b, X]], align="c", grid={"kind": "small", "cols": "cc"}),
    "aligned": lambda b: MATRIX(rows=[[X, b, X, b], [X]], align="c", grid={"kind": "aligned", "cols": "rlrl"}) if b is X else
    MATRIX(rows=[[b, X, X, X], [X]], align="c", grid={"kind": "aligned", "cols": "rlrl"}),
    "cases": lambda b: FENCE(left="{", right="", body=STACK(rows=[b, X], align="l")), "strike": lambda b: {"t": "Strike", "body": b, "kind": "x"},
    "box": lambda b: {"t": "Box", "body": b}, "colour": lambda b: {"t": "Color", "body": b, "colour": "FF0000"},
    "size": lambda b: {"t": "Size", "body": b, "factor": .7}, "division": lambda b: {"t": "LongDiv", "body": b, "quotient": X}}
MATHML = {
    "mrow": "<mrow>%s<mi>y</mi></mrow>", "mfrac": "<mrow><mo>(</mo><mfrac>%s<mn>2</mn></mfrac><mo>)</mo></mrow>", "slash": '<mfrac bevelled="true">%s<mn>2</mn></mfrac>',
    "thin": '<mrow><mo>(</mo><mfrac linethickness="0">%s<mn>2</mn></mfrac><mo>)</mo></mrow>', "msqrt": "<msqrt>%s</msqrt>", "mroot": "<mroot>%s<mn>3</mn></mroot>",
    "msub": "<msub><mi>a</mi>%s</msub>", "msubsup": "<msubsup><mo>&#8747;</mo>%s<mi>b</mi></msubsup>", "munder": "<munder><mo>&#8721;</mo>%s</munder>",
    "mover": '<mover accent="true">%s<mo>^</mo></mover>', "mtable": "<mtable><mtr><mtd>%s</mtd><mtd><mi>b</mi></mtd></mtr></mtable>", "mstyle": '<mstyle mathcolor="red">%s</mstyle>',
    "mfenced": '<mfenced open="{" close="">%s</mfenced>', "menclose": '<menclose notation="longdiv">%s</menclose>', "mpadded": "<mpadded>%s</mpadded>",
    "mmultiscripts": "<mmultiscripts>%s<mi>a</mi><mi>b</mi><mprescripts/><mi>c</mi><mi>d</mi></mmultiscripts>"}
OMML = {
    "fraction": "<m:f><m:num>%s</m:num><m:den>" + RUN % "2" + "</m:den></m:f>", "brackets": "<m:d><m:e>%s</m:e></m:d>", "root": "<m:rad><m:deg/><m:e>%s</m:e></m:rad>",
    "sum": "<m:nary><m:sub/><m:sup/><m:e>%s</m:e></m:nary>", "script": "<m:sSubSup><m:e>" + RUN % "a" + "</m:e><m:sub>%s</m:sub><m:sup/></m:sSubSup>",
    "function": "<m:func><m:fName>%s</m:fName><m:e/></m:func>", "accent": "<m:acc><m:e>%s</m:e></m:acc>", "matrix": "<m:m><m:mr><m:e>%s</m:e></m:mr></m:m>",
    "lines": "<m:eqArr><m:e>%s</m:e></m:eqArr>", "group": "<m:groupChr><m:e>%s</m:e></m:groupChr>", "limit": "<m:limLow><m:e>%s</m:e><m:lim/></m:limLow>",
    "box": "<m:borderBox><m:e>%s</m:e></m:borderBox>", "before": "<m:sPre><m:sub/><m:sup/><m:e>%s</m:e></m:sPre>"}
LATEX = {
    "group": "{%s}", "root": r"\sqrt %s", "roots": r"\sqrt[3]{%s}", "accents": r"\hat %s", "letters": r"\mathbf %s", "subscript": "a_{bb%s}", "fraction": r"\frac{%s}{2}",
    "left": r"\left( %s \right)", "left alone": r"\left( %s", "big": r"\bigl( %s", "text": r"\text{a $%s$}", "matrix": r"\begin{matrix}%s & 1\end{matrix}",
    "aligned": r"\begin{aligned}a &= %s\end{aligned}", "cases": r"\begin{cases}%s\end{cases}", "colour": r"\color{red}{%s}", "over": r"{%s \over 2}", "stack": r"\substack{%s\\b}",
    "brace": r"\underbrace{%s}_{a}", "sum": r"\sum_{%s}", "columns": r"\begin{array}{*{2}{%s}}a\end{array}"}


def spelled():
    """A sign or some words of a document in every place where characters stand."""
    for s in SIGNS + WORDS:
        for tag in ("mo", "mi", "mn", "mtext", "ms"):
            yield "mathml <%s> %s" % (tag, s), "fromMathml", math("<%s>%s</%s><mi>x</mi>" % (tag, xml(s), tag))
        yield "mathml bold " + s, "fromMathml", math('<mn mathvariant="bold">%s</mn><mi mathvariant="bold">%s</mi>' % (xml(s), xml(s)))
        yield "mathml brackets " + s, "fromMathml", math('<mfenced open="%s" close="%s" separators="%s"><mi>x</mi><mi>y</mi></mfenced>' % ((xml(s),) * 3))
        yield "mathml mark " + s, "fromMathml", math("<mover><mi>x</mi><mo>%s</mo></mover><munder><mo>%s</mo><mi>x</mi></munder>" % (xml(s), xml(s)))
        yield "mathml looks " + s, "fromMathml", math('<mstyle mathcolor="%s"><mspace width="%s"/><mi>x</mi></mstyle>' % (xml(s), xml(s)))
        for name, rpr in (("", ""), (" upright", '<m:rPr><m:sty m:val="p"/></m:rPr>'), (" words", "<m:rPr><m:nor/></m:rPr>")):
            run = "<m:r>%s<m:t>%s</m:t></m:r>" % (rpr, xml(s))
            yield "word run%s %s" % (name, s), "fromOmml", word(run + "<m:func><m:fName>%s</m:fName><m:e>%s</m:e></m:func>" % (run, run))
        yield "word signs " + s, "fromOmml", word(
            '<m:d><m:dPr><m:begChr m:val="{0}"/><m:sepChr m:val="{0}"/><m:endChr m:val="{0}"/></m:dPr><m:e>{1}</m:e><m:e>{1}</m:e></m:d>'
            '<m:nary><m:naryPr><m:chr m:val="{0}"/></m:naryPr><m:sub/><m:sup/><m:e>{1}</m:e></m:nary>'
            '<m:acc><m:accPr><m:chr m:val="{0}"/></m:accPr><m:e>{1}</m:e></m:acc>'
            '<m:groupChr><m:groupChrPr><m:chr m:val="{0}"/></m:groupChrPr><m:e>{1}</m:e></m:groupChr>'.format(xml(s), RUN % "x"))
        for kind in ("num", "func", "text"):
            yield "tree %s %s" % (kind, s), None, row({"t": "Text", "s": s, "kind": kind, "bold": False}, X)
        if s in "#$%&_{}^~":
            yield "tree sign " + s, None, row(ch(s), X)
        for style in ("", "up", "b"):
            yield "tree letter %s %s" % (style, s), None, row(ch(s, style), X)
        yield "tree signs " + s, None, row(FENCE(left=s, right=s, body=row(X, {"t": "Mid", "c": s}, X)), BIG(op=s, sub=X, body=X), MANY(base=ch(s), over=X))


def placed():
    """Signs where a format reads more than the sign: at the start of a line, behind a bracket, twice in a row."""
    for s in SIGNS + ["\u00b0", "\u2032", "\u21d5"]:
        line = row(ch(s), X)
        yield "place matrix " + s, None, MATRIX(rows=[[X], [line], [line]], align="c")
        yield "place aligned " + s, None, STACK(rows=[line, line], align="=")
        yield "place lines " + s, None, STACK(rows=[line, line], align="l")
        yield "place grid " + s, None, MATRIX(rows=[[line], [line]], align="c", grid={"kind": "", "cols": "c", "h": [1, 1, 1], "v": [0, 0]})
        yield "place under " + s, None, BIG(op="\u2211", sub=STACK(rows=[line, line], align="c"), limits=True, body=X)
        if s not in "'\u2032":          # these join the script behind them
            yield "place script " + s, None, row(SCRIPT(base=X, sup=X), ch(s), ch(s), SCRIPT(base=ch(s), sup=X))
        yield "place brackets " + s, None, row(FENCE(left="(", right=")", body=ch(s)), FENCE(left="", right="", body=row(ch(s))))


def nested(r):
    """Every structure in itself, a little and far too deep."""
    def deep(f, n, inner):
        for _ in range(n):
            inner = f(inner)
        return inner
    few = r.randint(22, 28)
    for name, f in TREES.items():
        yield "nested %s %d" % (name, few), None, deep(f, few, X)
    kinds = list(TREES)
    for i in range(12):
        chosen = r.choices(kinds, k=24)
        yield "nested tree %d of %s" % (i, " ".join(chosen[:4])), None, deep(lambda b: TREES[chosen.pop()](b), 24, X)
    for depth in (few, 3000):
        for name, f in MATHML.items():
            yield "nested mathml %s %d" % (name, depth), "fromMathml", math(f.replace("%s", "\0").split("\0")[0] * depth + "<mi>x</mi>" + f.split("%s")[1] * depth)
        for name, f in OMML.items():
            yield "nested word %s %d" % (name, depth), "fromOmml", word(f.split("%s")[0] * depth + RUN % "x" + f.split("%s")[1] * depth)
        for name, f in LATEX.items():
            yield "nested latex %s %d" % (name, depth), "fromLatex", f.split("%s")[0] * depth + "x" + f.split("%s")[1] * depth


def large(r):
    """A little text that stands for a lot."""
    n = r.randint(800, 1200)
    for name, tree in (("letters", row(*[X] * 40 * n)), ("words", {"t": "Text", "s": "ab " * 14 * n, "kind": "text"})):
        yield "many " + name, None, tree
    yield "one long row", None, MATRIX(rows=[[X] * n] + [[X]] * n, align="c")
    yield "many uneven tables", None, row(*[MATRIX(rows=[[X] * 60] + [[X]] * 60, align="c")] * 20)
    yield "uneven latex table", "fromLatex", r"\begin{matrix}" + "&" * n + r"\\" * n + r"\end{matrix}"
    yield "uneven mathml table", "fromMathml", math("<mtable><mtr>%s</mtr>%s</mtable>" % ("<mtd/>" * n, "<mtr><mtd/></mtr>" * n))
    yield "uneven word table", "fromOmml", word("<m:m><m:mr>%s</m:mr>%s</m:m>" % ("<m:e/>" * n, "<m:mr><m:e/></m:mr>" * n))
    yield "many columns", "fromLatex", r"\begin{array}{*{9999}{*{9999}{c}}}a\end{array}"
    yield "wide space", "fromMathml", math('<mspace width="1e30em"/><mi>x</mi>')
    yield "wide space in latex", "fromLatex", r"a\hspace{99999999999999999999em}b\\[9999999999em]c"
    yield "sums in a row", None, row(*[BIG(op="\u2211", limits=True)] * 2 * n)
    yield "sums in latex", "fromLatex", r"\sum" * 2 * n
    yield "scripts in a row", "fromLatex", "x" + "'" * 2 * n
    yield "letters", "fromLatex", "x" * 10 * n
    yield "names", "fromMathml", '<!DOCTYPE math [<!ENTITY a "xxxxxxxx"><!ENTITY b "&a;&a;&a;&a;">]>' + math("<mi>&b;&b;</mi>")


def mixed(r, count):
    """Pieces of everything, put together at random."""
    pieces = [f.split("%s")[i] for f in LATEX.values() for i in (0, 1)] + WORDS + SIGNS + ["x", "12", "&", r"\\", "^", "_", "[", "]", "{", "}", " "]
    tags = [f.split("%s")[i] for f in MATHML.values() for i in (0, 1)] + ["<mi>x</mi>", "<mn>1</mn>", "<mo>+</mo>", "<mo>(</mo>", "<mo>)</mo>"]
    kinds = list(TREES.values())

    def tree(d):
        if d <= 0 or r.random() < .2:
            return r.choice([X, EQ, ch(r.choice(SIGNS)), {"t": "Text", "s": r.choice(WORDS), "kind": r.choice(["num", "func", "text"])}, {"t": "Space", "width": r.randint(-99, 99)}])
        return row(*[r.choice(kinds)(tree(d - 1)) for _ in range(r.randint(1, 3))])

    for i in range(count):
        yield "mixed latex %d" % i, "fromLatex", "".join(r.choices(pieces, k=r.randint(2, 40)))
        yield "mixed mathml %d" % i, "fromMathml", math("".join(r.choices(tags, k=r.randint(2, 30))))
        yield "mixed tree %d" % i, None, tree(4)


def files(r, count):
    """Files with bytes changed, cut off, or with large numbers where a size or place stands."""
    from berumus import Core
    c = Core(LIBRARY)
    good = c.call("fromLatex", latex=r"\frac{a}{b}+\sqrt{x^2}\begin{pmatrix}1&2\\3&4\end{pmatrix}\sum_{i=1}^n \hat{x}")
    ole = c.call("toOle", tree=good, inline=True, size=12)
    mtef = c.call("toMtef", tree=good, inline=True, size=12)
    comment = b"AppsMFCC" + struct.pack("<HII", 1, len(mtef), len(mtef)) + b"Design Science, Inc.\0" + mtef
    for i in range(count):
        d = bytearray(r.choice([ole, comment]))
        for _ in range(r.choice([1, 2, 8])):
            at = r.randrange(len(d) if r.random() < .5 else min(len(d), 600))
            d[at:at + 4] = r.choice([b"\xff\xff\xff\xff", b"\0\0\0\0", b"\xff\xff\xff\x7f", bytes(r.randrange(256) for _ in range(4))])
        yield "changed file %d" % i, "readFile", bytes(d[:r.randrange(len(d))] if r.random() < .15 else d)


def cases():
    r = random.Random(SEED)
    return [c for part in (spelled(), placed(), nested(r), large(r), mixed(r, 120), files(r, 250)) for c in part]


# ------------------------------------------------------------- what is answered

# What the writers use besides the commands for single signs.
WRITTEN = ("left right middle frac tfrac dfrac binom sqrt overset underset overline underline overbrace underbrace overbracket underbracket operatorname mathop "
           "nolimits limits substack text textbf textcolor color boxed tiny cancel bcancel xcancel sout hline hspace quad qquad "
           "mathrm mathbf mathit boldsymbol xrightarrow xleftarrow scriptsize hat tilde bar vec dot ddot dddot ddddot check breve acute grave mathring widehat widetilde "
           "overrightarrow overleftarrow overleftrightarrow underrightarrow underleftarrow").split()
ENVIRONMENTS = "matrix|smallmatrix|pmatrix|bmatrix|Bmatrix|vmatrix|Vmatrix|cases|aligned|gathered|array"
FOREIGN = ("script", "a", "image", "foreignObject", "iframe", "object", "annotation", "annotation-xml", "maction", "strange")
SPACES = ('<all xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math" xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">%s</all>')


def wrong(op, text, commands):
    """What is wrong with an answer, or None."""
    if op in ("toMathml", "toOmml", "picture"):
        try:
            root = ET.fromstring(SPACES % text)
        except ET.ParseError as e:
            return "not XML: %s" % e
        for e in root.iter():
            if e.tag.split("}")[-1] in FOREIGN or any(a.split("}")[-1].startswith(("on", "href", "src", "strange")) for a in e.attrib):
                return "foreign element or attribute: %s %s" % (e.tag, e.attrib)
    elif op == "toLatex":
        depth = tables = 0
        for m in re.finditer(r"\\begin\{([^{}]*)\}|\\end\{([^{}]*)\}|\\([A-Za-z]+|.|$)|([\^~#$%&{}])(\^?)", text, re.S):
            begin, end, command, sign, again = m.groups()
            if begin or end:
                tables += 1 if begin else -1
                if not re.fullmatch(ENVIRONMENTS, begin or end):
                    return "unknown environment " + (begin or end)
            elif command is not None:
                if command[:1].isalpha() and command not in commands or command == "":
                    return "unknown command \\" + command
            elif sign in "{}":
                depth += 1 if sign == "{" else -1
                if depth < 0:
                    return "braces do not match"
            elif sign == "^" and again or sign in "~#$%" or sign == "&" and not tables:
                return "sign with a meaning of its own: " + text[max(0, m.start() - 20):m.end() + 5]
        if depth or tables:
            return "braces or environments do not match"
    elif op in ("toStarmath", "toAsciimath"):
        inside = r'(?:\\"|[^"])*' if op == "toStarmath" else '[^"]*'      # StarMath reads \" as a quote
        rest = re.sub(r'"%s"|\bfunc [A-Za-z]+' % inside, " ", text)
        if '"' in rest or "strange" in rest:
            return "words outside their quotes"
        if op == "toStarmath":
            rest = re.sub(r"\\[{}]", " ", rest)
            if rest.count("{") != rest.count("}"):
                return "braces do not match"
    return None


def signs(latex):
    """The signs of LaTeX text without what only holds them together; some have two names."""
    return re.sub(r"[{} ]", "", latex.replace("\\setminus", "\\backslash").replace("\\ast", "*").replace("\\langle", "<").replace("\\rangle", ">"))


def text_of(op, answer):
    if op == "toStarmath":
        return answer["text"] if isinstance(answer, dict) else answer[0]
    if op == "picture":
        return answer["svg"]
    return answer


LOOK = {"toMtef": {"inline": True, "size": 12}, "toOle": {"inline": True, "size": 12}, "picture": {"font": "lm", "size": 12, "svg": True, "wmf": True}}
FIELD = {"fromLatex": "latex", "fromMathml": "xml", "fromOmml": "xml", "readFile": "data"}


class Rust:
    writers = WRITERS

    def __init__(self):
        from berumus import Core, EquationError
        self.core, self.refusal = Core(LIBRARY), EquationError
        self.core.load_font("lm", FONT)

    def read(self, op, value):
        return self.core.call(op, **{FIELD[op]: value}) if op else value

    def write(self, op, tree):
        return self.core.call(op, tree=tree, **LOOK.get(op, {}))


class Python:
    """The modules that work without the library.  They have no JSON trees and do not read Word's equations."""
    writers = tuple(w for w in WRITERS if w != "toOmml")

    def __init__(self):
        os.environ["BERUMUS_CORE"] = "python"
        sys.path.insert(0, os.path.join(LO, "pythonpath"))
        import logging
        logging.getLogger("berumus").setLevel(logging.ERROR)
        from mtmath import engine
        from mtmath.errors import LatexError, MtefError
        self.e, self.refusal = engine, (LatexError, MtefError)

    def read(self, op, value):
        e = self.e
        return {"fromLatex": e.from_latex, "fromMathml": e.from_mathml, "readFile": e.read_equation}[op](value)

    def write(self, op, tree):
        e = self.e
        if op == "picture":
            p = e.Picture(tree, size=12)
            return {"svg": p.svg(), "wmf": p.wmf()}
        return {"toLatex": e.to_latex, "toMathml": e.to_mathml, "toStarmath": e.to_starmath, "toAsciimath": e.to_asciimath,
                "toMtef": e.write_mtef, "toOle": e.write_ole}[op](tree)


def reference():
    """Processor time of a fixed piece of work: slower computers get more time."""
    def once():
        begun = time.process_time()
        words = {}
        for i in range(1_000_000):
            words[i % 5000] = "%d" % i
        return time.process_time() - begun
    return min(once() for _ in range(3))


def work(name, out):
    """One build does everything, in a process of its own: a crash then costs only that build."""
    if sys.platform == "linux":
        import resource
        resource.setrlimit(resource.RLIMIT_AS, (4 << 30, 4 << 30))
    from berumus import Core
    commands = set(Core(LIBRARY).call("commands")) | set(WRITTEN)
    build = Rust() if name == "rust" else Python()
    say = lambda *what: print(json.dumps(what), file=out, flush=True)
    trees, allowed = [], SECONDS[name] * max(1, reference() / REFERENCE)

    def ask(item, op, f, *given):
        say("begun", item, op)
        begun = time.process_time()
        try:
            answer, bad = f(*given), None
        except build.refusal as e:
            answer, bad = None, str(e)
        except Exception as e:
            answer, bad = None, str(e)
            say("fail", "error", item, "%s: %s: %s" % (op, type(e).__name__, bad[:300]))
        seconds = time.process_time() - begun
        if seconds > allowed:
            say("fail", "slow", item, "%s: %.1f seconds, %.1f allowed" % (op, seconds, allowed))
        say("ok", 1)
        return answer, bad

    for item, op, value in cases():
        if name == "python" and op in (None, "fromOmml"):
            continue
        tree, _ = ask(item, op or "tree", build.read, op, value)
        if tree is None:
            continue
        if len(trees) < 600 or item.startswith("nested"):
            trees.append((item, tree))
        size = len(value) if op else len(json.dumps(value))
        for w in build.writers:
            answer, _ = ask(item, w, build.write, w, tree)
            if answer is None:
                continue
            answer = text_of(w, answer)
            if len(answer) > LARGEST(size):
                say("fail", "large", item, "%s: %d characters from %d" % (w, len(answer), size))
            problem = wrong(w, answer, commands)
            if problem:
                say("fail", "text", item, "%s: %s\n%s" % (w, problem, answer[:300]))
            if w == "toLatex":
                again, why = ask(item, "fromLatex again", build.read, "fromLatex", answer)
                if again is None and "too deep" not in why and "too large" not in why:
                    say("fail", "again", item, "%s\n%s" % (why, answer[:300]))
                elif again is not None and item.startswith(("tree sign ", "place")) and signs(build.write("toLatex", again)) != signs(answer):
                    say("fail", "again", item, "%s became %s" % (answer, build.write("toLatex", again)))
    if name == "rust":
        say("trees", trees)
    say("done")


# ------------------------------------------------------------- the loop over the builds

def run(name, report, folder):
    path = os.path.join(folder, name)
    with open(path, "w", encoding="utf-8") as out:
        try:
            job = subprocess.run([sys.executable, os.path.abspath(__file__), "--work", name], stdout=out, stderr=subprocess.PIPE, timeout=TOGETHER)
            end = "exit code %d %s" % (job.returncode, job.stderr.decode(errors="replace")[-400:])
        except subprocess.TimeoutExpired:
            end = "not done after %d seconds" % TOGETHER
    last, done, trees = None, False, []
    with open(path, encoding="utf-8") as f:
        for line in f:
            try:
                kind, *what = json.loads(line)
            except ValueError:
                break
            if kind == "begun":
                last = what
            elif kind == "ok":
                report.ok()
            elif kind == "fail":
                report.fail(what[0], "%s: %s" % (name, what[1]), what[2])
            elif kind == "trees":
                trees = what[0]
            else:
                done = True
    if not done:
        report.fail("stopped", "%s: %s" % (name, " ".join(last or ["nothing done"])), end)
    return trees


def pane(kind, report, folder, trees):
    """The same with a build of the Word pane."""
    asked, names = [], []
    for item, op, value in cases():
        if op in ("fromLatex", "fromMathml", "fromOmml"):
            names.append(item)
            asked.append({"op": op, FIELD[op]: value})
    for item, tree in trees:
        for w in WRITERS:
            if w not in ("toMtef", "toOle"):        # answers are bytes, which JSON does not hold
                names.append(item)
                asked.append({"op": w, "tree": tree, **LOOK.get(w, {})})
    files = [os.path.join(folder, kind + n) for n in ("asked", "answered")]
    with open(files[0], "w", encoding="utf-8") as f:
        json.dump(asked, f)
    try:
        job = subprocess.run(["node", os.path.join(HERE, "builds.mjs"), os.path.join(WORD, "core"), kind, FONT, *files], capture_output=True, text=True, timeout=TOGETHER)
    except (OSError, subprocess.TimeoutExpired) as e:
        return report.fail("stopped", kind, str(e)[:300])
    if job.returncode:
        return report.fail("stopped", kind, job.stderr[-400:])
    with open(files[1], encoding="utf-8") as f:
        for item, request, answer in zip(names, asked, json.load(f)):
            report.test(not (isinstance(answer, dict) and "crash" in answer), "error", "%s: %s %s" % (kind, item, request["op"]), answer)


def main():
    if "--work" in sys.argv:
        sys.stdout.reconfigure(encoding="utf-8")
        return work(sys.argv[sys.argv.index("--work") + 1], sys.stdout)
    report = Report("security")
    with tempfile.TemporaryDirectory() as folder, ThreadPoolExecutor(2) as pool:
        python = pool.submit(run, "python", report, folder)
        trees = run("rust", report, folder)
        pane("wasm", report, folder, trees)
        pane("js", report, folder, trees[::4])          # the same code without WebAssembly, slower
        python.result()
    return report.finish()


if __name__ == "__main__":
    sys.exit(main())
