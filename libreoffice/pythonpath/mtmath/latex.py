"""LaTeX math <-> equation tree."""
import re

from .i18n import tr
from .ast import *  # noqa: F401,F403
from .ast import as_row, simplify
from .chars import (ALPHA_OF, BINARY, CLOSERS, COLOURS, FUNCTIONS, OPENERS, RELATIONS, alphabet,
                    is_digits)
from .errors import LatexError
from .mtef import attach, is_primes, push_digit
from .starmath import split_relation


# First command listed for a character is the one written.
_SYM = r"""
α alpha β beta γ gamma δ delta ϵ epsilon ε varepsilon ζ zeta η eta θ theta ϑ vartheta ι iota
κ kappa λ lambda μ mu ν nu ξ xi π pi ϖ varpi ρ rho ϱ varrho σ sigma ς varsigma τ tau
υ upsilon ϕ phi φ varphi χ chi ψ psi ω omega Γ Gamma Δ Delta Θ Theta Λ Lambda Ξ Xi Π Pi
Σ Sigma Υ Upsilon Φ Phi Ψ Psi Ω Omega
≤ leq ≤ le ≥ geq ≥ ge ≠ neq ≠ ne ≈ approx ≡ equiv ∼ sim ≃ simeq ≅ cong ∈ in ∉ notin ∋ ni
⊂ subset ⊃ supset ⊆ subseteq ⊇ supseteq ⊊ subsetneq ⊋ supsetneq ⊈ nsubseteq ⊉ nsupseteq
∝ propto ⊥ perp ⊥ bot ∥ parallel ∣ mid ∤ nmid ≪ ll ≫ gg ≺ prec ≻ succ ≼ preceq ≽ succeq
≾ precsim ≿ succsim ⩽ leqslant ⩾ geqslant ≲ lesssim ≳ gtrsim ⊢ vdash ⊣ dashv ⊨ models ≍ asymp
≐ doteq ≜ triangleq ≔ coloneqq
→ to → rightarrow ← leftarrow ← gets ↔ leftrightarrow ⇒ Rightarrow ⇐ Leftarrow
⇔ Leftrightarrow ⟹ implies ⟹ Longrightarrow ⟸ Longleftarrow ⟺ iff ⟺ Longleftrightarrow
⟶ longrightarrow ⟵ longleftarrow ⟷ longleftrightarrow ↦ mapsto ⟼ longmapsto ↑ uparrow
↓ downarrow ↕ updownarrow ⇑ Uparrow ⇓ Downarrow ↗ nearrow ↘ searrow ↙ swarrow ↖ nwarrow
⇌ rightleftharpoons ⇄ rightleftarrows ⇀ rightharpoonup ↽ leftharpoondown ↼ leftharpoonup
↪ hookrightarrow ↩ hookleftarrow
× times ⋅ cdot ÷ div ± pm ∓ mp ∗ ast ∘ circ • bullet ∩ cap ∪ cup ∧ wedge ∧ land ∨ vee ∨ lor
⊕ oplus ⊖ ominus ⊗ otimes ⊙ odot ⊘ oslash ∖ setminus ∖ smallsetminus ⊎ uplus ⋆ star † dagger
‡ ddagger △ triangle ◊ diamond
∞ infty ∂ partial ∇ nabla ∀ forall ∃ exists ∄ nexists ∅ emptyset ∅ varnothing ℵ aleph ℏ hbar
ℑ Im ℜ Re ℘ wp ℓ ell ¬ neg ¬ lnot ∠ angle … ldots … dots … dotsc ⋯ cdots ⋯ dotsb ⋮ vdots ⋱ ddots
′ prime ∴ therefore ∵ because □ square ■ blacksquare ⊤ top ♣ clubsuit ♦ diamondsuit
⌣ smile ⌢ frown ƛ lambdabar ♥ heartsuit ♠ spadesuit ° degree √ surd ı imath ȷ jmath
⟨ langle ⟩ rangle ⌊ lfloor ⌋ rfloor ⌈ lceil ⌉ rceil ‖ Vert ‖ lVert ‖ rVert | vert | lvert
| rvert { lbrace } rbrace [ lbrack ] rbrack ∖ backslash ⟦ llbracket ⟧ rrbracket
""".split()
_CMD = dict(zip(_SYM[1::2], _SYM[::2]))
_BIG = {"sum": "∑", "prod": "∏", "coprod": "∐", "int": "∫", "iint": "∬", "iiint": "∭",
        "oint": "∮", "oiint": "∯", "oiiint": "∰", "bigcup": "⋃", "bigcap": "⋂",
        "bigoplus": "⨁", "bigotimes": "⨂", "bigodot": "⨀", "bigvee": "⋁", "bigwedge": "⋀",
        "ointclockwise": "∲", "ointctrclockwise": "∳"}
_NAME = {}
for _c, _n in zip(_SYM[::2], _SYM[1::2]):
    _NAME.setdefault(_c, "\\" + _n)
for _c in "∐∑∏⋃⋂⨁⨂":
    _NAME[_c] = {v: "\\" + k for k, v in _BIG.items()}[_c]
_NAME.update({"%": "\\%", "&": "\\&", "#": "\\#", "$": "\\$", "_": "\\_", "{": "\\{",
              "}": "\\}", "‖": "\\|", "−": "-", "·": "\\cdot", "°": "^{\\circ}",
              "|": "|", "[": "[", "]": "]", "⃛": "\\dddot{}", "\\": "\\backslash"})
# Characters with a meaning of their own in TeX and no command: written as the accent over a thin space.
_MARKED = {"hat": "^", "tilde": "~"}
_NAME.update({c: "\\%s{\\,}" % a for a, c in _MARKED.items()})
_BIG_NAME = {v: "\\" + k for k, v in _BIG.items()}
_BIG_NAME.update({"∪": "\\bigcup", "∩": "\\bigcap"})
_ACC = {"dot": "dot", "ddot": "ddot", "dddot": "dddot", "ddddot": "ddddot", "tilde": "tilde",
        "widetilde": "tilde", "hat": "hat", "widehat": "hat", "bar": "bar", "overline": "bar",
        "vec": "vec", "overrightarrow": "vec", "overleftarrow": "lvec",
        "overleftrightarrow": "lrvec", "check": "check", "breve": "breve", "acute": "acute",
        "grave": "grave", "mathring": "ring", "overarc": "arc", "wideparen": "arc",
        "overrightharpoon": "harpoon"}
_UACC = {"underline": "bar", "underrightarrow": "vec", "underleftarrow": "lvec",
         "underleftrightarrow": "lrvec"}
_SPACE = {",": 3, ":": 4, ">": 4, ";": 5, " ": 5, "quad": 18, "qquad": 36, "enspace": 9,
          "thinspace": 3, "medspace": 4, "thickspace": 5, "!": 0, "negthinspace": 0}
_TEXTCMD = {"text", "textrm", "mbox", "hbox", "textnormal", "mathrm", "rm", "textup",
            "operatorname", "textbf", "textit", "mathsf", "textsf", "mathtt", "texttt", "mathop"}
_IGNORE = {"displaystyle", "textstyle", "scriptstyle", "scriptscriptstyle", "limits",
           "nolimits", "nonumber", "notag", "allowbreak", "hfill", "hline", "strut",
           "boldmath", "big", "Big", "bigg", "Bigg", "bigl", "bigr", "Bigl", "Bigr", "biggl",
           "biggr", "Biggl", "Biggr", "bigm", "Bigm", "displaylimits", "centering"}
_MATRIX = {"matrix": "", "pmatrix": "()", "bmatrix": "[]", "Bmatrix": "{}", "vmatrix": "||",
           "Vmatrix": "‖‖", "smallmatrix": "", "array": ""}
_ALIGNED = {"aligned", "align", "align*", "split", "eqnarray", "eqnarray*", "alignat*"}
_GATHER = {"gather", "gather*", "gathered", "multline", "multline*", "substack"}
_WRAP = {"equation", "equation*", "displaymath", "math"}



def command_names():
    """Every symbol the editor can offer when searching."""
    return ["\\" + n for n in list(_CMD) + list(_BIG) if n.isalpha()]


# --------------------------------------------------------------- reader

_TOKEN = re.compile(r"\\([A-Za-z]+)\*?[ \t\n]*|\\(.)|(%[^\n]*\n?)|(\s+)|(.)", re.S)


class _Parser:
    def __init__(self, src):
        self.t = []             # (kind, value, position); kind: cmd char space
        for m in _TOKEN.finditer(src):
            if m.group(1):
                self.t.append(("cmd", m.group(1), m.start()))
            elif m.group(2):
                self.t.append(("cmd", m.group(2), m.start()))
            elif m.group(4):
                self.t.append(("space", " ", m.start()))
            elif m.group(5):
                self.t.append(("char", m.group(5), m.start()))
        self.src, self.i, self.depth = src, 0, 0

    def peek(self, skip=True):
        while skip and self.i < len(self.t) and self.t[self.i][0] == "space":
            self.i += 1
        return self.t[self.i][:2] if self.i < len(self.t) else ("end", "")

    def next(self, skip=True):
        tok = self.peek(skip)
        self.i += 1
        return tok

    def fail(self, message):
        pos = self.t[self.i][2] if self.i < len(self.t) else len(self.src)
        raise LatexError(tr("%s (position %d)", message, pos + 1))

    def expect(self, value):
        if self.next()[1] != value:
            self.i -= 1
            self.fail(tr("'%s' expected", value))

    # -- rows
    def row(self, stop):
        """Items until a stop token (left unread)."""
        self.depth += 1
        if self.depth > 160:
            self.fail(tr("formula nested too deeply"))
        items = []
        while True:
            tok = self.peek()
            if tok in stop:
                break
            if tok[0] == "end":
                self.fail(tr("formula is incomplete") if stop != _END else "")
            if tok == ("char", "}"):
                self.fail(tr("unmatched }"))
            if tok[0] == "cmd" and tok[1] in ("right", "end", "\\", "middle", "cr") \
                    or tok == ("char", "&"):
                self.fail(tr("'%s' is out of place", tok[1]))
            if tok[1] in ("over", "choose", "atop") and tok[0] == "cmd":
                self.next()
                den = self.row(stop)
                items = [Frac(Row(items), den, "" if tok[1] == "over" else "binom")]
                if tok[1] == "atop":
                    items = [Stack([items[0].num, items[0].den], "c")]
                break
            self.item(items)
        self.depth -= 1
        return Row(join_prescripts(items))

    def item(self, items):
        self.depth += 1
        if self.depth > 160:
            self.fail(tr("formula nested too deeply"))
        self._item(items)
        self.depth -= 1

    def _item(self, items):
        kind, v = self.next()

        def push(n):
            items.append(n)

        if kind == "char":
            if v in "^_":
                self.i -= 1
                self.scripts(items)
            elif v == "'":
                n = 1
                while self.peek() == ("char", "'"):
                    self.next()
                    n += 1
                attach(items, None, Row([Ch("′")] * n))
            elif v == "{":
                inner = self.row(_CLOSE)
                self.next()
                n = simplify(inner)
                push(n if not isinstance(n, Row) else n if not n.items else inner)
            elif v == "~":
                push(Space(5))
            elif v == "$":
                pass
            elif v.isdigit() and v.isascii():
                push_digit(items, push, v)
            else:
                push(Ch("−" if v == "-" else "∗" if v == "*" else v))
            return
        self.command(v, items, push)

    def scripts(self, items):
        sub = sup = None
        while self.peek() in (("char", "_"), ("char", "^")):
            which = self.next()[1]
            value = self.arg()
            if which == "_":
                if sub is not None:
                    self.fail(tr("double subscript"))
                sub = value
            else:
                if sup is not None:
                    self.fail(tr("double superscript"))
                sup = value
        last = items[-1] if items else None
        if isinstance(last, BigOp) and last.sub is None and last.sup is None \
                and last.body is None:
            last.sub, last.sup = sub, sup
        elif isinstance(last, Text) and last.kind == "func" and last.s in _LIMITED and \
                sup is None:
            items[-1] = UnderOver(last, sub, None)
        elif isinstance(last, Brace) and last.note is None:
            last.note = sup if last.top else sub
        else:
            attach(items, sub, sup)

    def arg(self):
        """One TeX argument as a Row."""
        tok = self.peek()
        if tok == ("char", "{"):
            self.next()
            r = self.row(_CLOSE)
            self.next()
            return r
        if tok[0] == "end" or tok[1] in ("}", "&", "\\", "right", "end"):
            self.fail(tr("missing argument"))
        items = []
        if tok[0] == "char" and tok[1].isdigit():
            self.next()
            return Row([Text(tok[1], "num")])
        self.item(items)
        return Row(items)

    def raw_arg(self):
        """Argument as source text (for \\text and names)."""
        if self.peek() != ("char", "{"):
            return self.next()[1]
        self.next()
        out, level = "", 1
        while True:
            kind, v = self.next(False)
            if kind == "end":
                self.fail(tr("missing }"))
            if (kind, v) == ("char", "{"):
                level += 1
            elif (kind, v) == ("char", "}"):
                level -= 1
                if not level:
                    return out
            elif kind == "cmd":
                out += v if v in "%&#$_{}" else " " if v in _SPACE else _CMD.get(v, "")
            elif v != "$":
                out += " " if v == "~" else v

    def option(self):
        if self.peek() != ("char", "["):
            return None
        self.next()
        r = self.row(_CLOSE_OPT)
        self.next()
        return r

    def delimiter(self):
        kind, v = self.next()
        if kind == "char" and v in "()[]|/.<>":
            return {".": "", "<": "⟨", ">": "⟩"}.get(v, v)
        if kind == "cmd":
            if v in "{}":
                return v
            if v == "|":
                return "‖"
            if v in _CMD and _CMD[v] in OPENERS + CLOSERS + "\\|‖↑↓⇑⇓↕⇕":
                return _CMD[v]
        self.i -= 1
        self.fail(tr("unknown bracket: %s", v))

    # -- commands
    def command(self, v, items, push):
        if v in _BIG:
            limits = v not in ("int", "iint", "iiint", "oint", "oiint", "oiiint",
                               "ointclockwise", "ointctrclockwise")
            while self.peek() in (("cmd", "limits"), ("cmd", "nolimits")):
                limits = self.next()[1] == "limits"
            push(BigOp(_BIG[v], None, None, None, limits))
        elif v in ("|",):
            push(Ch("‖"))
        elif v in _CMD:
            push(Ch(_CMD[v]))
        elif v in _SPACE:
            if _SPACE[v]:
                push(Space(_SPACE[v]))
        elif v in "{}%&#$_":
            push(Ch(v))
        elif v in ("frac", "dfrac", "cfrac", "tfrac", "sfrac", "nicefrac"):
            kind = "small" if v == "tfrac" else "slash" if v in ("sfrac", "nicefrac") else ""
            push(Frac(self.arg(), self.arg(), kind))
        elif v in ("binom", "dbinom", "tbinom"):
            push(Frac(self.arg(), self.arg(), "binom"))
        elif v == "sqrt":
            index = self.option()
            push(Root(self.arg(), index))
        elif v in _ACC:
            base = self.arg()
            marked = v in _MARKED and base == Row([Space(3)])
            push(Ch(_MARKED[v]) if marked else Accent(base, _ACC[v]))
        elif v in _UACC:
            push(Accent(self.arg(), _UACC[v], True))
        elif v in ("overbrace", "underbrace", "overbracket", "underbracket"):
            push(Brace(self.arg(), None, v.startswith("over"), v.endswith("et")))
        elif v == "left":
            left = self.delimiter()
            body = self.fence_body()
            push(Fence(left, self.delimiter(), body))
        elif v in ("overset", "stackrel"):
            over, base = self.arg(), self.arg()
            push(UnderOver(base, None, over))
        elif v == "underset":
            under, base = self.arg(), self.arg()
            push(UnderOver(base, under, None))
        elif v in ("xrightarrow", "xleftarrow", "xleftrightarrow", "xrightleftharpoons"):
            under = self.option()
            base = {"xr": "⟶", "xl": "⟵"}[v[:2]]
            base = {"xleftrightarrow": "⟷", "xrightleftharpoons": "⇌"}.get(v, base)
            push(UnderOver(Ch(base), under, self.arg()))
        elif v in ("bf", "it", "cal") or v == "rm" and self.peek() != ("char", "{"):
            rest = []                       # old commands: the rest of the group
            while self.peek()[0] != "end" and self.peek() not in _GROUP_END:
                self.item(rest)
            for n in rest:
                if v == "cal" and isinstance(n, Ch):
                    push(Ch(alphabet("cal", n.c)))
                else:
                    push(restyle(n, {"bf": "b", "it": "it", "rm": "up"}.get(v, "")))
        elif v in _TEXTCMD:
            self.textual(v, push)
        elif v in ("mathbf", "boldsymbol", "bm", "mathit", "mathnormal", "bold"):
            style = {"mathbf": "b", "bold": "b", "mathit": "it", "mathnormal": ""}.get(v, "bi")
            for n in self.arg().items:
                push(restyle(n, style))
        elif v in ("mathbb", "mathcal", "mathfrak", "mathscr", "Bbb"):
            name = {"mathbb": "bb", "Bbb": "bb", "mathfrak": "frak"}.get(v, "cal")
            for c in self.raw_arg():
                if not c.isspace():
                    push(Ch(alphabet(name, c)))
        elif v in ("boxed", "fbox"):
            push(Box(self.arg()))
        elif v in ("cancel", "bcancel", "xcancel", "sout"):
            push(Strike(self.arg(), {"cancel": "up", "bcancel": "down", "xcancel": "x",
                                     "sout": "h"}[v]))
        elif v == "not":
            self.negated(push)
        elif v in FUNCTIONS or v in ("varlimsup",):
            push(Text({"limsup": "lim sup", "liminf": "lim inf"}.get(v, v), "func"))
        elif v == "bmod":
            push(Text(" mod ", "text"))
        elif v == "pmod":
            push(Fence("(", ")", Row([Text("mod ", "text")] + self.arg().items)))
        elif v == "begin":
            self.environment(push)
        elif v == "substack":
            self.expect("{")
            push(Stack([r[0] for r in self.grid(_CLOSE)], "c"))
            self.next()
        elif v in ("phantom", "hphantom", "vphantom", "label", "tag", "hspace",
                   "vspace"):
            self.raw_arg()
        elif v == "textcolor":
            colour = self.colour()
            push(Color(self.arg(), colour))
        elif v == "color":          # the rest of the group
            colour = self.colour()
            rest = []
            while self.peek()[0] != "end" and self.peek() not in _GROUP_END:
                self.item(rest)
            push(Color(Row(rest), colour))
        elif v == "href":
            self.raw_arg()
            for n in self.arg().items:
                push(n)
        elif v in ("(", ")", "[", "]"):
            pass
        elif v not in _IGNORE:
            self.i -= 1
            self.fail(tr("unknown command: %s", "\\" + v))

    def colour(self):
        """[model]{value} -> RRGGBB"""
        model = ""
        if self.peek() == ("char", "["):
            while self.next()[1] not in ("]", ""):
                model += self.t[self.i - 1][1].strip("[")
        value = self.raw_arg().replace(" ", "")
        try:
            if model == "HTML" or value[:1] == "#":
                value = value.lstrip("#").upper()
                if re.fullmatch("[0-9A-F]{6}", value):
                    return value
            elif model in ("rgb", "RGB"):
                scale = 255 if model == "rgb" else 1
                parts = [round(float(x) * scale) for x in value.split(",")]
                if len(parts) == 3 and all(0 <= x <= 255 for x in parts):
                    return "%02X%02X%02X" % tuple(parts)
            elif value in COLOURS:
                return COLOURS[value]
        except ValueError:
            pass
        self.fail(tr("unknown colour: %s", value))

    def textual(self, v, push):
        save = self.i
        s = self.raw_arg()
        if v == "operatorname":
            push(Text(s, "func"))
        elif v in ("mathrm", "rm", "mathop") and not s.isalpha() or not s:
            self.i = save       # contains real math: keep the contents
            for n in self.arg().items:
                push(restyle(n, "up"))
        elif v in ("mathrm", "mathop") and s in FUNCTIONS:
            push(Text(s, "func"))
        else:
            push(Text(s, "text", v == "textbf"))

    def negated(self, push):
        import unicodedata
        items = []
        self.item(items)
        n = items[0] if items else Ch("/")
        if isinstance(n, Ch):
            c = unicodedata.normalize("NFC", n.c + "\u0338")
            if len(c) == 1:
                push(Ch(c))
                return
        push(Strike(n, "up"))

    def fence_body(self):
        items = []
        while True:
            items += self.row(_FENCE_STOP).items
            tok = self.next()
            if tok == ("cmd", "right"):
                return Row(items)
            self.delimiter()    # \middle|
            items.append(Mid())

    def grid(self, stop):
        rows, row = [], []
        ends = {("char", "&"), ("cmd", "\\"), ("cmd", "cr")} | stop
        while True:
            row.append(self.row(ends))
            tok = self.peek()
            if tok in stop:
                if any(c.items for c in row) or not rows:
                    rows.append(row)
                return rows
            self.next()
            if tok != ("char", "&"):
                if self.peek() == ("char", "["):
                    while self.next()[1] not in ("]", ""):
                        pass
                rows.append(row)
                row = []

    def environment(self, push):
        name = self.raw_arg()
        align = "c"
        if name in ("array", "alignat*"):
            if name == "array" and self.peek() == ("char", "["):
                self.option()
            spec = [c for c in self.raw_arg() if c in "lcr"]
            if spec and len(set(spec)) == 1:
                align = spec[0]
        if name not in _MATRIX and name not in _ALIGNED | _GATHER | _WRAP | {"cases"}:
            self.fail(tr("unknown environment: %s", name))
        rows = self.grid(_ENV_END)
        self.next()
        if self.raw_arg() != name:
            self.fail(tr("\\end does not match \\begin{%s}", name))
        if name in _MATRIX:
            node = Matrix(rows, align)
            pair = _MATRIX[name]
            push(Fence(pair[0], pair[1], Row([node])) if pair else node)
        elif name == "cases":
            node = Matrix(rows, "l") if max(map(len, rows)) > 1 else \
                Stack([r[0] for r in rows], "l")
            push(Fence("{", "", Row([node])))
        elif name in _WRAP:
            for n in rows[0][0].items:
                push(n)
        else:
            lines = [Row([n for cell in r for n in cell.items]) for r in rows]
            if len(lines) == 1:
                for n in lines[0].items:
                    push(n)
            else:
                left = all(len(r) > 1 and not r[0].items for r in rows)
                push(Stack(lines, "c" if name in _GATHER else "l" if left else "="))


_END = {("end", "")}
_CLOSE = {("char", "}")}
_CLOSE_OPT = {("char", "]")}
_FENCE_STOP = {("cmd", "right"), ("cmd", "middle")}
_ENV_END = {("cmd", "end")}
_GROUP_END = _CLOSE | _FENCE_STOP | _ENV_END | {("char", "&"), ("cmd", "\\"), ("cmd", "cr")}
_NOT_PRESCRIPTED = RELATIONS | BINARY | set(OPENERS + CLOSERS + ",;")
_LIMITED = {"lim", "max", "min", "sup", "inf", "lim sup", "lim inf", "det", "gcd", "Pr"}


def join_prescripts(items):
    """{}_a^b X is TeX's way to write scripts on the left of X."""
    out = []
    for n in items:
        last = out[-1] if out else None
        if isinstance(last, Script) and not last.pre and last.base == Row() and \
                isinstance(n, (Ch, Text, Script, Fence, Accent)) and \
                not (isinstance(n, Ch) and n.c in _NOT_PRESCRIPTED):
            out[-1] = Script(n, last.sub, last.sup, True) if not isinstance(n, Script) else \
                Script(Script(n.base, last.sub, last.sup, True), n.sub, n.sup, n.pre)
        else:
            out.append(n)
    return out


def restyle(n, style):
    if isinstance(n, Ch) and n.c.isalpha():
        return Ch(n.c, style)
    if isinstance(n, Script):
        return Script(restyle(simplify(n.base), style), n.sub, n.sup, n.pre)
    return n


def from_latex(src):
    """LaTeX math (with or without $, \\[ \\]) -> equation tree."""
    src = src.strip()
    for a, b in (("[tex]", "[/tex]"), ("[latex]", "[/latex]"), ("$$", "$$"), ("\\[", "\\]"), ("\\(", "\\)"), ("$", "$")):
        if src.startswith(a) and src.endswith(b) and len(src) >= len(a) + len(b):
            src = src[len(a):-len(b)]
            break
    p = _Parser(src)
    rows = p.grid(_END)
    lines = [Row([n for cell in r for n in cell.items]) for r in rows]
    if len(lines) == 1:
        return lines[0]
    return Row([Stack(lines, "=" if any(len(r) > 1 for r in rows) else "l")])


# --------------------------------------------------------------- writer

def _plain(s):
    """Words of an equation as LaTeX text: whatever a document has there, it is never read as commands."""
    return "".join({"\\": "", "^": "", "~": " "}.get(c, "\\" + c if c in "%&#$_{}" else c) for c in s)


def _lines(lines, first=False):
    """Lines of a table.  Behind \\\\ a bracket would be a distance and a star another command;
    behind \\begin{aligned}, a place."""
    return " \\\\ ".join("{}" + s if (i or first) and s.startswith(("[", "*")) else s
                        for i, s in enumerate(lines))


def _bracket(c):
    """A bracket after \\left or \\right; None if TeX does not take the character there."""
    if c == "":
        return "."
    if c in "()[]|/<>":
        return c
    return _NAME.get(c) if c in "\\‖↑↓⇑⇓↕⇕" + OPENERS + CLOSERS else None


class _LatexWriter:
    def row(self, node):
        out = ""
        previous = None
        for n in as_row(node).items:
            s = self.node(n)
            if isinstance(n, Ch) and n.c in "+−-±∓" and (previous is None or isinstance(
                    previous, Ch) and previous.c in _BEFORE_SIGN):
                s = s.strip()       # a sign, not an operation
            if not isinstance(n, Space):
                previous = n
            if out and s[:1].isalpha() and re.search(r"\\[A-Za-z]+$", out):
                out += " "
            if isinstance(n, Ch) and n.c in "°'" and (out[-1:] == "}" or n.c == "°" and out[-1:] == "'"):
                out += "{}"         # two superscripts in a row need something between them
            out += s
        return out

    def group(self, node):
        return "{%s}" % self.row(node)

    def node(self, n):
        return getattr(self, "w_" + type(n).__name__.lower())(n)

    def w_row(self, n):
        return self.group(n)

    def w_ch(self, n):
        c = n.c
        if c in ALPHA_OF and not c.isascii():
            name, letter = ALPHA_OF[c]
            if c not in _NAME:
                return "\\math%s{%s}" % (name, letter)
        s = _NAME.get(c, c)
        if c in RELATIONS and not s.startswith("\\") or c in "+−-":
            s = " %s " % s if c != ":" else s
        elif c == ",":
            s = ", "
        if n.style and c.isalpha():
            wrap = {"b": "mathbf", "bi": "boldsymbol", "it": "mathit", "up": "mathrm"}[n.style]
            return "\\%s{%s}" % (wrap, s)
        return s

    def w_text(self, n):
        if n.kind == "num":
            if is_digits(n.s):
                return n.s
            return self.row(Row([Text(c, "num") if is_digits(c) else Ch(c) for c in n.s]))
        if n.kind == "func":
            name = {"lim sup": "limsup", "lim inf": "liminf"}.get(n.s, n.s)
            if name in _TEX_FUNCTIONS:
                return "\\" + name
            return "\\operatorname{%s}" % _plain(n.s)
        word = "\\textbf{" if n.bold else "\\text{"
        s = word + "".join("}%s%s" % (_NAME[c], word) if c in "\\^" else _plain(c) for c in n.s) + "}"
        return s.replace(word + "}", "") or s

    def w_space(self, n):
        w = n.width or 0
        return "\\quad " * (w // 18) if w >= 18 else "\\;" if w >= 5 else "\\," if w else ""

    def scripts(self, n):
        out = ""
        if n.sub is not None:
            out += "_" + self.group(n.sub)
        if n.sup is not None:
            items = as_row(n.sup).items
            k = 0
            while k < len(items) and is_primes(Row(items[k:k + 1])):
                k += 1
            marks = "'" * sum("′″‴".index(i.c) + 1 for i in items[:k])
            if marks and not items[k:]:
                return marks + out
            out += "^{%s%s}" % ("\\prime" * len(marks) + (" " if marks else ""),
                                self.row(Row(items[k:])))
        return out

    def w_script(self, n):
        base = simplify(n.base)
        s = self.node(base)
        if n.pre:
            return "{}" + self.scripts(n) + s
        if not isinstance(base, (Ch, Text, Fence)) or base == Ch("°"):
            s = "{%s}" % s.strip("{}") if s == "{}" else "{%s}" % s
        return s.strip() + self.scripts(n)

    def w_frac(self, n):
        word = {"small": "tfrac", "binom": "binom"}.get(n.kind, "frac")
        if n.kind == "slash":
            return "{%s}/{%s}" % (self.row(n.num), self.row(n.den))
        return "\\%s%s%s" % (word, self.group(n.num), self.group(n.den))

    def w_root(self, n):
        index = "" if n.index is None else self.row(n.index)
        if index:
            index = ("[{%s}]" if "]" in index else "[%s]") % index
        return "\\sqrt%s%s" % (index, self.group(n.body))

    def w_fence(self, n):
        body = simplify(n.body)
        if isinstance(body, Matrix) and (n.left, n.right) != ("", ""):
            for name, pair in _MATRIX.items():
                if pair and pair == n.left + n.right:
                    return self.w_matrix(body, name)
        if n.left == "{" and n.right == "" and isinstance(body, (Stack, Matrix)):
            rows = body.rows if isinstance(body, Matrix) else [[r] for r in body.rows]
            return self.table(rows, "cases")

        left, right = _bracket(n.left), _bracket(n.right)
        if left is None or right is None:   # what TeX cannot stretch stands inside as itself
            return self.w_fence(Fence(
                "" if left is None else n.left, "" if right is None else n.right,
                Row([Ch(n.left)] * (left is None) + as_row(n.body).items + [Ch(n.right)] * (right is None))))
        return "\\left%s %s\\right%s" % (left, self.row(n.body), right) + \
            (" " if right[-1:].isalpha() else "")

    def w_mid(self, n):
        return "\\middle| "

    def w_bigop(self, n):
        s = _BIG_NAME.get(n.op, "\\mathop{%s}" % _NAME.get(n.op, n.op))
        integral = n.op in "∫∬∭∮∯∰∲∳"
        if integral == bool(n.limits) and (n.sub is not None or n.sup is not None):
            s += "\\limits" if n.limits else "\\nolimits"
        s += self.scripts(n)
        body = self.row(n.body)
        return s + (" " + body if body else " ")

    def w_underover(self, n):
        base = simplify(n.base)
        arrows = {"⟶": "xrightarrow", "⟵": "xleftarrow", "⟷": "xleftrightarrow",
                  "⇌": "xrightleftharpoons"}
        if isinstance(base, Ch) and base.c in arrows:
            under = "" if n.under is None else "[%s]" % self.group(n.under)
            return "\\%s%s%s" % (arrows[base.c], under, self.group(n.over))
        if isinstance(base, Text) and base.kind == "func" and base.s in _LIMITED \
                and n.over is None:
            return self.w_text(base) + "_" + self.group(n.under)
        s = self.node(base) if not isinstance(base, Row) else self.row(base)
        if n.under is not None:
            s = "\\underset{%s}{%s}" % (self.row(n.under), s)
        if n.over is not None:
            s = "\\overset{%s}{%s}" % (self.row(n.over), s)
        return s

    def w_accent(self, n):
        single = isinstance(simplify(n.base), Ch)
        body = self.group(n.base)
        if n.kind == "dbar":
            word = "\\underline" if n.under else "\\overline"
            return "%s{%s%s}" % (word, word, body)
        table = _UACC if n.under else _ACC
        names = [k for k, v in table.items() if v == n.kind]
        if names:
            wide = [x for x in names if x.startswith(("wide", "over"))]
            return "\\%s%s" % (wide[0] if wide and not single else names[0], body)
        from .starmath import _MARK
        mark = {"dot": "\\cdot", "ddot": "\\cdot\\cdot", "dddot": "\\cdots", "tilde": "\\sim",
                "ddddot": "\\cdots\\cdot", "arc": "\\frown", "smile": "\\smile",
                "lharpoon": "\\leftharpoonup", "harpoon": "\\rightharpoonup",
                "joint": "-"}.get(n.kind) or _NAME.get(_MARK[n.kind], _MARK[n.kind])
        return "\\%s{%s}%s" % ("underset" if n.under else "overset", mark, body)

    def w_brace(self, n):
        word = ("over" if n.top else "under") + ("bracket" if n.square else "brace")
        note = "" if not as_row(n.note).items else ("^" if n.top else "_") + self.group(n.note)
        return "\\%s%s%s" % (word, self.group(n.body), note)

    @staticmethod
    def env(name, body, arg=""):
        return "\\begin{%s}%s%s\\end{%s}" % (name, arg, body, name)

    def table(self, rows, name, arg=""):
        return self.env(name, _lines((" & ".join(self.row(c).strip() for c in r) for r in rows),
                                     name in ("aligned", "gathered")), arg)

    def w_matrix(self, n, name="matrix"):
        if n.align in ("l", "r") and name == "matrix":
            return self.table(n.rows, "array", "{%s}" % (n.align * max(map(len, n.rows))))
        return self.table(n.rows, name)

    def w_stack(self, n):
        if n.align == "=":
            return self.table([split_relation(as_row(r)) for r in n.rows], "aligned")
        if n.align == "l":
            return self.table([[Row(), r] for r in n.rows], "aligned")
        return self.table([[r] for r in n.rows], "gathered" if n.align == "c" else "array",
                          "" if n.align == "c" else "{r}")

    def w_strike(self, n):
        word = {"up": "cancel", "down": "bcancel", "x": "xcancel", "h": "sout"}[n.kind]
        return "\\%s%s" % (word, self.group(n.body))

    def w_box(self, n):
        return "\\boxed" + self.group(n.body)

    def w_color(self, n):
        name = {v: k for k, v in COLOURS.items()}.get(n.colour)
        return "\\textcolor%s%s" % ("{%s}" % name if name else "[HTML]{%s}" % n.colour,
                                   self.group(n.body))

    def w_longdiv(self, n):
        s = "\\overline{\\left)%s\\right.}" % self.row(n.body)
        return s if n.quotient is None else "\\overset{%s}{%s}" % (self.row(n.quotient), s)


_BEFORE_SIGN = RELATIONS | BINARY | set(OPENERS + ",;")
_TEX_FUNCTIONS = FUNCTIONS - {"lcm", "mod", "tg", "ctg", "sgn", "arccot", "sech", "csch",
                              "arsinh", "arcosh", "artanh"}


def to_latex(tree):
    """Equation tree -> LaTeX math, without surrounding $."""
    s = _LatexWriter().row(tree)
    return re.sub(r" {2,}", " ", s).strip()
