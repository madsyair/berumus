"""Equation tree -> MathML and AsciiMath."""
import re

from .ast import Ch, Row, Stack, Text, as_row, simplify
from .chars import (ALPHA_OF, BINARY, CLOSERS, COLOURS, GREEK_LC, GREEK_UC, LETTERS, OPENERS,
                    RELATIONS, is_digits)
from .render import _BIGOPS, _COMBINING, _INTEGRALS, escape, math_char
from .starmath import split_relation

_MARK = {"dot": "˙", "ddot": "¨", "tilde": "~", "hat": "^", "bar": "¯", "vec": "→",
         "lvec": "←", "lrvec": "↔", "harpoon": "⇀", "lharpoon": "↼", "arc": "⏜", "smile": "⏝",
         "check": "ˇ", "breve": "˘", "acute": "´", "grave": "`", "ring": "˚", "joint": "¯",
         "dbar": "¯"}


class _MathML:
    def row(self, node):
        parts = [self.node(n) for n in as_row(node).items]
        return parts[0] if len(parts) == 1 else "<mrow>%s</mrow>" % "".join(parts)

    def node(self, n):
        return getattr(self, "m_" + type(n).__name__.lower())(n)

    @staticmethod
    def op(c, attributes=""):
        return "<mo%s>%s</mo>" % (attributes, escape(c))

    def m_row(self, n):
        return self.row(n)

    def m_ch(self, n):
        c = n.c
        if c.isspace():
            return "<mtext>\u00a0</mtext>"
        if c.isdigit():
            return "<mn>%s</mn>" % c
        if c in LETTERS or c in GREEK_LC + GREEK_UC:
            if n.style == "up" or not n.style and c in GREEK_UC:
                return '<mi mathvariant="normal">%s</mi>' % c
            if n.style in ("b", "bi"):
                return "<mi>%s</mi>" % math_char(c, n.style)
            return "<mi>%s</mi>" % c
        if c in ALPHA_OF or c.isalpha() or c in "∞∂∇∅ℏ□…":
            return "<mi>%s</mi>" % escape(c)
        if c in OPENERS + CLOSERS + "|‖":
            return self.op(c, ' stretchy="false"')
        return self.op(c)

    def m_text(self, n):
        if n.kind == "num":
            return "<mn>%s</mn>" % escape(n.s)
        if n.kind == "func":
            return '<mi mathvariant="normal">%s</mi><mo>\u2061</mo>' % escape(n.s)
        return "<mtext%s>%s</mtext>" % (' mathvariant="bold"' if n.bold else "",
                                        escape(n.s.replace(" ", "\u00a0")))

    def m_space(self, n):
        return '<mspace width="%.3gem"/>' % ((n.width or 0) / 18.0)

    def base(self, node):
        n = simplify(node)
        if isinstance(n, Text) and n.kind == "func":
            return self.m_text(n).replace("<mo>\u2061</mo>", "")
        return self.row(as_row(node))

    def m_script(self, n):
        base = self.base(n.base)
        if n.pre:
            return "<mmultiscripts>%s<mprescripts/>%s%s</mmultiscripts>" % (
                base, "<none/>" if n.sub is None else self.row(n.sub),
                "<none/>" if n.sup is None else self.row(n.sup))
        return self.attach(base, n.sub, n.sup, "msub", "msup", "msubsup")

    def attach(self, base, low, high, one, two, both):
        if low is None and high is None:
            return base
        if high is None:
            return "<%s>%s%s</%s>" % (one, base, self.row(low), one)
        if low is None:
            return "<%s>%s%s</%s>" % (two, base, self.row(high), two)
        return "<%s>%s%s%s</%s>" % (both, base, self.row(low), self.row(high), both)

    def m_frac(self, n):
        num, den = self.row(n.num), self.row(n.den)
        if n.kind == "slash":
            return "<mrow>%s<mo>/</mo>%s</mrow>" % (num, den)
        inside = num + den
        if n.kind == "binom":
            return '<mrow><mo>(</mo><mfrac linethickness="0">%s</mfrac><mo>)</mo></mrow>' % inside
        return "<mfrac>%s</mfrac>" % inside

    def m_root(self, n):
        if n.index is None:
            return "<msqrt>%s</msqrt>" % self.row(n.body)
        return "<mroot>%s%s</mroot>" % (self.row(n.body), self.row(n.index))

    def m_fence(self, n):
        left = self.op(n.left, ' fence="true" form="prefix" stretchy="true"')
        right = self.op(n.right, ' fence="true" form="postfix" stretchy="true"')
        return "<mrow>%s%s%s</mrow>" % (left, self.row(n.body), right)

    def m_mid(self, n):
        return self.op("|", ' stretchy="true"')

    def m_bigop(self, n):
        op = self.op(_BIGOPS.get(n.op, n.op))
        if n.limits:
            op = self.attach(op, n.sub, n.sup, "munder", "mover", "munderover")
        else:
            op = self.attach(op, n.sub, n.sup, "msub", "msup", "msubsup")
        return op if n.body is None else op + self.row(n.body)

    def m_underover(self, n):
        return self.attach(self.base(n.base), n.under, n.over, "munder", "mover", "munderover")

    def m_accent(self, n):
        mark = self.op(_MARK.get(n.kind) or _COMBINING[n.kind],
                       "" if n.kind != "bar" else ' stretchy="true"')
        if n.under:
            return '<munder accentunder="true">%s%s</munder>' % (self.row(n.base), mark)
        return '<mover accent="true">%s%s</mover>' % (self.row(n.base), mark)

    def m_brace(self, n):
        tag = "mover" if n.top else "munder"
        sign = self.op(("⎴" if n.square else "⏞") if n.top else ("⎵" if n.square else "⏟"))
        inner = "<%s>%s%s</%s>" % (tag, self.row(n.body), sign, tag)
        if n.note is None:
            return inner
        return "<%s>%s%s</%s>" % (tag, inner, self.row(n.note), tag)

    def table(self, rows, attributes=""):
        return "<mtable%s>%s</mtable>" % (attributes, "".join("<mtr>%s</mtr>" % "".join(
            "<mtd>%s</mtd>" % self.row(c) for c in r) for r in rows))

    def m_matrix(self, n):
        side = {"l": ' columnalign="left"', "r": ' columnalign="right"'}.get(n.align, "")
        return self.table(n.rows, side)

    def m_stack(self, n):
        if n.align == "=":
            return self.table([split_relation(as_row(r)) for r in n.rows],
                              ' displaystyle="true" columnspacing="0" columnalign="right left"')
        return self.m_matrix(type("M", (), {"rows": [[r] for r in n.rows], "align": n.align}))

    def m_strike(self, n):
        how = {"h": "horizontalstrike", "up": "updiagonalstrike", "down": "downdiagonalstrike",
               "x": "updiagonalstrike downdiagonalstrike"}[n.kind]
        return '<menclose notation="%s">%s</menclose>' % (how, self.row(n.body))

    def m_box(self, n):
        return '<menclose notation="box">%s</menclose>' % self.row(n.body)

    def m_color(self, n):
        return '<mstyle mathcolor="#%s">%s</mstyle>' % (n.colour, self.row(n.body))

    def m_longdiv(self, n):
        out = '<menclose notation="longdiv">%s</menclose>' % self.row(n.body)
        return out if n.quotient is None else "<mover>%s%s</mover>" % (out, self.row(n.quotient))


def to_mathml(tree, display=False):
    """Presentation MathML, as browsers, Word and MathType read it."""
    return '<math xmlns="http://www.w3.org/1998/Math/MathML"%s>%s</math>' % (
        ' display="block"' if display else "", _MathML().row(tree))


_ASCII = dict(zip("""
α β γ δ ε ϵ ζ η θ ϑ ι κ λ μ ν ξ π ρ σ τ υ φ ϕ χ ψ ω Γ Δ Θ Λ Ξ Π Σ Φ Ψ Ω
× ⋅ · ÷ ± ∓ ∗ ∘ ⊕ ⊗ ⊙ ∩ ∪ ∧ ∨ ≤ ≥ ≠ ≈ ≡ ≅ ∼ ∝ ∈ ∉ ⊂ ⊃ ⊆ ⊇ ≺ ≻ → ← ↔ ⇒ ⇐ ⇔ ↦ ↑ ↓
∞ ∂ ∇ ∅ ∀ ∃ ¬ ∴ ∵ ∠ … ⋯ ⋮ ⋱ ′ − ℝ ℕ ℤ ℚ ℂ ⟨ ⟩ ⌊ ⌋ ⌈ ⌉ ‖ ∣ ∥ ⊥ ℵ ⟶ ⟵ ⟹ ⟺ □
""".split(), """
alpha beta gamma delta varepsilon epsilon zeta eta theta vartheta iota kappa lambda mu nu xi pi
rho sigma tau upsilon varphi phi chi psi omega Gamma Delta Theta Lambda Xi Pi Sigma Phi Psi Omega
xx * * -: +- -+ ** @ o+ ox o. nn uu ^^ vv <= >= != ~~ -= ~= ~ prop in !in sub sup sube supe -< >-
-> larr harr => lArr <=> |-> uarr darr
oo del grad O/ AA EE not :. :' /_ ... cdots vdots ddots ' - RR NN ZZ QQ CC (: :) |__ __| |~ ~|
|| | || _|_ aleph -> larr => <=> square
""".split()))
_ASCII['"'] = "\"''\""      # alone it would begin a text
_ASCII.update((c, '"%s"' % c) for c in "^_\\`")    # and these would be commands
_ASCII_OPS = {"∑": "sum", "∏": "prod", "∫": "int", "∮": "oint", "⋃": "uuu", "⋂": "nnn",
              "∬": "int int", "∭": "int int int", "∪": "uuu", "∩": "nnn", "⋁": "vvv",
              "⋀": "^^^"}
_ASCII_ACCENT = {"hat": "hat", "bar": "bar", "vec": "vec", "dot": "dot", "ddot": "ddot",
                 "tilde": "tilde"}


class _AsciiMath:
    def row(self, node):
        out = ""
        for n in as_row(node).items:
            s = self.node(n)
            letters = out[-1:].isalnum() and s[:1].isalnum()
            digits = out[-1:].isdigit() and s[:1].isdigit()
            if letters and not digits or isinstance(n, Ch) and (
                    n.c in RELATIONS or n.c in BINARY or n.c in "+-") or \
                    re.search(r"[<>=~|+*-]$", out) or \
                    out.endswith(":") and s[:1] in (")", "}") or \
                    out.endswith(("(", "{")) and s[:1] == ":":      # (: and :) are other brackets
                out = out.rstrip() + " "
            out += s
            if isinstance(n, Ch) and (n.c in RELATIONS or n.c in BINARY or n.c in "+-") \
                    or len(s) > 1 and s[-1].isalpha():
                out += " "
        return re.sub(r" +", " ", out).strip()

    def arg(self, node):
        return self.grouped(self.row(node))

    @staticmethod
    def grouped(s):
        return s if len(s) == 1 or s.isdigit() else "(%s)" % s

    def node(self, n):
        return getattr(self, "s_" + type(n).__name__.lower(), self.other)(n)

    def other(self, n):
        return self.row(getattr(n, "body", None) or Row())

    def s_row(self, n):
        return self.row(n)

    def s_ch(self, n):
        if n.c in ALPHA_OF and n.c not in _ASCII:
            name, letter = ALPHA_OF[n.c]
            return "%s(%s)" % ({"bb": "bbb", "cal": "cc", "frak": "fr"}[name], letter)
        s = _ASCII.get(n.c, n.c)
        return "bb(%s)" % s if n.style in ("b", "bi") else s

    def s_text(self, n):
        if n.kind == "text":
            return '"%s"' % n.s.replace('"', "'")
        return n.s if is_digits(n.s) or n.kind == "func" and n.s.isalpha() else \
            '"%s"' % n.s.replace('"', "'")

    def s_space(self, n):
        return " "

    def s_script(self, n):
        out = "{::}" if n.pre else self.row(n.base)
        if len(out) > 1 and not n.pre and len(as_row(n.base).items) > 1:
            out = "(%s)" % out
        if n.sub is not None:
            out += "_" + self.arg(n.sub)
        if n.sup is not None:
            primes = self.row(n.sup)
            out += primes if set(primes) == {"'"} else "^" + self.grouped(primes)
        return out + (self.row(n.base) if n.pre else "")

    def s_frac(self, n):
        if n.kind == "binom":
            return "((%s),(%s))" % (self.row(n.num), self.row(n.den))
        return "(%s)/(%s)" % (self.row(n.num), self.row(n.den))

    def s_root(self, n):
        if n.index is None:
            return "sqrt(%s)" % self.row(n.body)
        return "root(%s)(%s)" % (self.row(n.index), self.row(n.body))

    def s_fence(self, n):
        inner = simplify(n.body)
        body = self.row(n.body)
        if type(inner).__name__ in ("Matrix", "Stack") and n.left and n.right:
            body = body[1:-1]       # the brackets of the matrix are these
        left, right = _ASCII.get(n.left, n.left) or "{:", _ASCII.get(n.right, n.right) or ":}"
        return left + body + right

    def s_mid(self, n):
        return "|"

    def s_bigop(self, n):
        out = _ASCII_OPS.get(n.op) or _ASCII.get(n.op, n.op)
        if n.sub is not None:
            out += "_" + self.arg(n.sub)
        if n.sup is not None:
            out += "^" + self.arg(n.sup)
        return out + (" " + self.row(n.body) if n.body is not None else " ")

    def s_underover(self, n):
        out = self.row(n.base)
        if n.under is not None:
            out = "%s_%s" % (out, self.arg(n.under)) if simplify(n.base) == Text("lim", "func") \
                else "underset(%s)(%s)" % (self.row(n.under), out)
        return out if n.over is None else "overset(%s)(%s)" % (self.row(n.over), out)

    def s_accent(self, n):
        if n.under:
            return "ul(%s)" % self.row(n.base)
        word = _ASCII_ACCENT.get(n.kind)
        return "%s(%s)" % (word, self.row(n.base)) if word else self.row(n.base)

    def s_brace(self, n):
        out = "%s(%s)" % ("obrace" if n.top else "ubrace", self.row(n.body))
        return out if n.note is None else out + ("^" if n.top else "_") + self.arg(n.note)

    def s_matrix(self, n):
        return "{%s}" % ",".join("(%s)" % ",".join(self.row(c) for c in r) for r in n.rows)

    def s_stack(self, n):
        rows = [split_relation(as_row(r)) for r in n.rows] if n.align == "=" else \
            [[r] for r in n.rows]
        return "{:%s:}" % self.s_matrix(Stack(rows, ""))[1:-1]

    def s_strike(self, n):
        return "cancel(%s)" % self.row(n.body)

    def s_color(self, n):
        name = {v: k for k, v in COLOURS.items()}.get(n.colour, "#" + n.colour)
        return "color(%s)(%s)" % (name, self.row(n.body))


def to_asciimath(tree):
    return _AsciiMath().row(tree)
