"""Equation tree -> typeset boxes, following TeX's rules (The TeXbook, appendix G)
with the measurements of an OpenType math font.  -> SVG or WMF pictures.
"""
import math
import re
import struct
from xml.sax.saxutils import escape as _escape

from .ast import (Accent, BigOp, Box, Brace, Ch, Color, Fence, Frac, LongDiv, Matrix, Mid,
                  Root, Row, Script, Space, Stack, Strike, Text, UnderOver, as_row, simplify)
from .chars import BINARY, CLOSERS, GREEK_LC, GREEK_UC, LETTERS, OPENERS, RELATIONS
from .fontdata import load
from .latex import to_latex
from .starmath import split_relation


def escape(s):
    """Text for XML, without the characters it does not allow."""
    return _escape(re.sub("[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]", "", s))


DISPLAY, TEXT, SCRIPT, SCRIPT2 = range(4)
ORD, OP, BIN, REL, OPEN, CLOSE, PUNCT, INNER = range(8)
# Space between neighbours: 0 none, 1 thin, 2 medium, 3 thick; negative: not in scripts.
_GLUE = ((0, 1, -2, -3, 0, 0, 0, -1), (1, 1, 0, -3, 0, 0, 0, -1), (-2, -2, 0, 0, -2, 0, 0, -2),
         (-3, -3, 0, 0, -3, 0, 0, -3), (0, 0, 0, 0, 0, 0, 0, 0), (0, 1, -2, -3, 0, 0, 0, -1),
         (-1, -1, 0, -1, -1, -1, -1, -1), (-1, 1, -2, -3, -1, 0, -1, -1))
_MU = (0, 3, 4, 5)

# TeX's own parameters for Computer Modern, where the font's table has no counterpart.
_COMPUTER_MODERN = {"SuperscriptShiftUpDisplay": 413, "SubscriptShiftDownAlone": 150,
                    "StackTopDisplayStyleShiftUp": 677, "BinomDisplaySize": 2390,
                    "BinomSize": 1010, "SuperscriptBaselineDropMax": 386,
                    "SubscriptBaselineDropMin": 50}

_BIGOPS = {"∪": "⋃", "∩": "⋂"}
_INTEGRALS = "∫∬∭∮∯∰∱∲∳"
_COMBINING = {"dot": "\u0307", "ddot": "\u0308", "dddot": "\u20db", "ddddot": "\u20dc",
              "tilde": "\u0303", "hat": "\u0302", "bar": "\u0304", "vec": "\u20d7",
              "lvec": "\u20d6", "lrvec": "\u20e1", "harpoon": "\u20d1", "lharpoon": "\u20d0",
              "arc": "\u0311", "smile": "\u0306", "check": "\u030c", "breve": "\u0306",
              "acute": "\u0301", "grave": "\u0300", "ring": "\u030a", "joint": "\u0304"}
_WIDE_ARROW = {"vec": "→", "lvec": "←", "lrvec": "↔", "harpoon": "⇀", "lharpoon": "↼"}
_CURVE = {"arc": "⏜", "smile": "⏝"}
_LONG = {"⟶": "→", "⟵": "←", "⟷": "↔", "⟹": "⇒", "⟸": "⇐", "⟺": "⇔"}
_SUBSTITUTE = {"-": "−", "*": "∗", "·": "⋅", "'": "′", "ϒ": "Υ", "□": "◻", "◻": "□",
               "⃛": "\u20db", "ƛ": "λ", "\u2003": " ", "\u00a0": " "}


# ------------------------------------------------------------- characters

def math_char(c, style):
    """Unicode mathematical letter for a character and a tree style."""
    if c in "ıȷ" and style in ("", "it"):
        return chr(0x1D6A4 + "ıȷ".index(c))
    italic = style in ("it", "bi") or (style == "" and c not in GREEK_UC)
    bold = style in ("b", "bi")
    if c in LETTERS:
        if italic and not bold and c == "h":
            return "ℎ"
        start = {(0, 1): 0x1D434, (1, 0): 0x1D400, (1, 1): 0x1D468}.get((bold, italic))
        return chr(start + LETTERS.index(c)) if start else c
    if c.isdigit() and c.isascii():
        return chr(0x1D7CE + int(c)) if bold else c
    start = {(0, 1): 0x1D6E2, (1, 0): 0x1D6A8, (1, 1): 0x1D71C}.get((bold, italic))
    if start:
        i = "ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡϴΣΤΥΦΧΨΩ∇αβγδεζηθικλμνξοπρςστυφχψω∂ϵϑϰϕϱϖ".find(
            "ε" if c == "ε" else c)
        if i >= 0 and (c not in "∇∂"):
            return chr(start + i)
    return c


def char_class(c):
    if c in "∴∵" or c in RELATIONS:
        return REL
    if c in BINARY and c not in "/△":
        return BIN
    if c in "+-":
        return BIN
    if c in OPENERS:
        return OPEN
    if c in CLOSERS + "!?":
        return CLOSE
    if c in ",;":
        return PUNCT
    if c in "…⋯⋱⋰":
        return INNER
    return ORD


# ------------------------------------------------------------- boxes

class HBox:
    """Drawing with a reference point.  Items, y upwards:
    ("g", x, y, glyph, scale, colour), ("r", x, y, w, h, colour) rule,
    ("l", x1, y1, x2, y2, thickness, colour) line."""

    def __init__(self, width=0.0, height=0.0, depth=0.0, items=()):
        self.w, self.h, self.d, self.items = width, height, depth, list(items)
        self.italic = 0.0       # correction to add behind it, not part of w
        self.single = False     # one character: scripts attach by TeX's rule 18a
        self.skew = None        # where an accent goes

    def place(self, other, x, y=0.0):
        """Draw other here and grow vertically (not horizontally)."""
        for i in other.items:
            if i[0] == "l":
                self.items.append(("l", i[1] + x, i[2] + y, i[3] + x, i[4] + y) + i[5:])
            else:
                self.items.append((i[0], i[1] + x, i[2] + y) + i[3:])
        self.h, self.d = max(self.h, other.h + y), max(self.d, other.d - y)
        return self

    def rule(self, x, y, w, h, colour=None):
        self.items.append(("r", x, y, w, h, colour))
        self.h, self.d = max(self.h, y + h), max(self.d, -y)

    def coloured(self, colour):
        self.items = [i if i[-1] else i[:-1] + (colour,) for i in self.items]
        return self


def boxed(b):
    """The same box, treated as a composite nucleus."""
    out = HBox(b.w + b.italic, b.h, b.d, b.items)
    return out


class Style:
    def __init__(self, level, cramped=False):
        self.level, self.cramped = level, cramped

    def sup(self):
        return Style(SCRIPT if self.level < SCRIPT else SCRIPT2, self.cramped)

    def sub(self):
        return Style(SCRIPT if self.level < SCRIPT else SCRIPT2, True)

    def num(self):
        return Style(min(self.level + 1, SCRIPT2), self.cramped)

    def den(self):
        return Style(min(self.level + 1, SCRIPT2), True)

    def cramp(self):
        return Style(self.level, True)


# ------------------------------------------------------------- typesetting

class Typesetter:
    def __init__(self, font="latinmodern", size=12.0):
        self.font, self.size = load(font), float(size)
        self.modern = font == "latinmodern"
        self.const = dict(self.font.const)
        if font == "latinmodern":
            self.const.update(_COMPUTER_MODERN)
        elif font == "stixtwo":             # its small fractions stand too far apart
            self.const.update(FractionNumeratorShiftUp=450, FractionDenominatorShiftDown=400)
        c = self.const
        self.scales = [1.0, 1.0, c["ScriptPercentScaleDown"] / 100.0,
                       c["ScriptScriptPercentScaleDown"] / 100.0]
        self.missing = set()

    # -- measures
    def em(self, st):
        return self.size * self.scales[st.level]

    def c(self, name, st, default=None):
        value = self.const.get(name)
        if value is None:
            value = self.const[default]
        return value * self.em(st) / self.font.upem

    def axis(self, st):
        return self.c("AxisHeight", st)

    # -- glyphs
    def glyph(self, name, st):
        g, s = self.font.glyphs[name], self.em(st) / self.font.upem
        b = HBox(g[0] * s, max(g[4] * s, 0.0), max(-g[2] * s, 0.0),
                 [("g", 0.0, 0.0, name, s, None)])
        b.italic = self.font.italic.get(name, 0) * s
        attach = self.font.attach.get(name)
        b.skew = attach * s if attach is not None else (g[0] / 2.0) * s
        b.single = True
        return b

    def name_of(self, c, st):
        name = self.font.cmap.get(ord(c))
        if name and st.level >= SCRIPT:
            forms = self.font.script.get(name)
            if forms:
                form = forms[min(st.level - SCRIPT, len(forms) - 1)]
                if form in self.font.glyphs:
                    return form
        return name

    def char(self, c, st, style="up"):
        for candidate in (math_char(c, style), c, _SUBSTITUTE.get(c, "")):
            name = candidate and self.name_of(candidate, st)
            if name:
                return self.glyph(name, st)
        self.missing.add(c)
        b = HBox(0.6 * self.em(st), 0.65 * self.em(st), 0.0)    # a visible empty frame
        t, w, h = 0.04 * self.em(st), b.w, b.h
        for r in ((t, 0, w - 2 * t, t), (t, h - t, w - 2 * t, t), (t, 0, t, h), (w - 2 * t, 0, t, h)):
            b.rule(*r)
        return b

    def text(self, s, st, style="up"):
        out = HBox()
        out.single = len(s) == 1
        for c in s:
            if c.isspace():
                out.w += 0.333 * self.em(st)
                continue
            b = self.char(c, st, style)
            out.place(b, out.w)
            out.w += b.w
            out.skew = b.skew
        if len(s) != 1:
            out.skew = None
        return out

    def tall(self, c, size, st, axis=True, base=None):
        """Bracket or root of at least the given total height."""
        name = self.font.cmap.get(ord(c)) or self.font.cmap.get(ord(_SUBSTITUTE.get(c, c)))
        if name is None:
            return self.char(c, st)
        s = self.em(st) / self.font.upem
        if c in "|‖" and axis:              # plain lines instead of joined pieces
            g, bar = self.font.glyphs[name], self.font.glyphs[self.font.cmap[ord("|")]]
            thick, out = (bar[3] - bar[1]) * s, HBox(g[0] * s)
            low = self.axis(st) - max(size, (g[4] - g[2]) * s) / 2.0
            for x in {g[1] * s, g[3] * s - thick}:
                out.rule(x, low, thick, 2 * (self.axis(st) - low))
            return out
        chosen = None
        for variant, height in self.font.vertical.get(name, ()):
            chosen = variant
            if height * s >= size * 0.995:      # sizes in the tables are rounded
                break
        else:
            if self.font.vparts.get(name):
                chosen = None
            elif chosen is None:
                chosen = name
        b = self.glyph(chosen, st) if chosen else self.assemble(
            self.font.vparts[name], size, st, True)
        b.single = False
        if axis:
            shift = (b.d - b.h) / 2.0 + self.axis(st)
            out = HBox(b.w)
            out.h = out.d = -1e9
            out.place(b, 0, shift)
            out.italic = b.italic
            return out
        return b

    def assemble(self, parts, size, st, vertical):
        s = self.em(st) / self.font.upem
        overlap = self.font.overlap
        n = 0
        while True:
            row = [p for p in parts for _ in range(n if p[4] else 1)]
            if row:
                joins = [min(a[2], b[1]) for a, b in zip(row, row[1:])]
                most = sum(p[3] for p in row) - overlap * len(joins)
                least = sum(p[3] for p in row) - sum(joins)
                if most * s >= size or n > 400 or not any(p[4] for p in parts):
                    break
            n += 1
        excess = max(0.0, most - max(size / s, least))
        room = sum(j - overlap for j in joins) or 1.0
        out, at = HBox(), 0.0
        for i, p in enumerate(row):
            g = self.font.glyphs[p[0]]
            if vertical:
                out.items.append(("g", 0.0, (at - g[2]) * s, p[0], s, None))
                out.w = max(out.w, g[0] * s)
            else:
                out.items.append(("g", (at - g[1]) * s if g[0] == 0 else at * s, 0.0, p[0], s,
                                  None))
                out.h, out.d = max(out.h, g[4] * s), max(out.d, -g[2] * s)
            at += p[3]
            if i < len(joins):
                at -= overlap + excess * (joins[i] - overlap) / room
        if vertical:
            out.h = at * s
        else:
            out.w = at * s
        return out

    def wide(self, c, width, st, at_least=False):
        """Horizontal sign near the given width (at_least: covering it)."""
        name = self.font.cmap.get(ord(c))
        if name is None:
            return None
        s = self.em(st) / self.font.upem
        best = name
        for variant, size in self.font.horizontal.get(name, ()):
            if at_least:
                best = variant
                if size * s >= width:
                    return self._trimmed(best, st)
            elif size * s <= width + 1e-6:
                best = variant
        if at_least and self.font.hparts.get(name):
            return self.assemble(self.font.hparts[name], width, st, False)
        return self._trimmed(best, st)

    def _trimmed(self, name, st):
        """Glyph moved so that its ink starts at x = 0."""
        g, s = self.font.glyphs[name], self.em(st) / self.font.upem
        out = HBox((g[3] - g[1]) * s, 0.0, 0.0)
        out.h, out.d = g[4] * s, -g[2] * s
        out.items = [("g", -g[1] * s, 0.0, name, s, None)]
        return out

    # -- rows
    def row(self, node, st):
        return self.join(self.atoms(as_row(node).items, st), st)

    def atoms(self, items, st):
        """-> [(class or None for space, box)]"""
        out = []
        for n in items:
            if isinstance(n, Space):
                out.append((None, HBox((n.width or 0) * self.em(st) / 18.0)))
            elif isinstance(n, Row):
                out.append((ORD, boxed(self.row(n, st))))
            elif isinstance(n, Color):
                inner = self.atoms(as_row(n.body).items, st)
                out += [(k, b.coloured(n.colour)) for k, b in inner]
            elif isinstance(n, BigOp):
                out.append((OP, self.bigop(n, st)))
                if n.body is not None:
                    out += self.atoms(as_row(n.body).items, st)
            else:
                out.append(self.atom(n, st))
        return out

    def join(self, atoms, st):
        kinds = [k for k, _ in atoms]
        previous = None
        for i, k in enumerate(kinds):       # rules 5 and 6: + as a sign, not an operation
            if k is None:
                continue
            if k == BIN and previous in (None, BIN, OP, REL, OPEN, PUNCT):
                kinds[i] = k = ORD
            if k in (REL, CLOSE, PUNCT) and previous == BIN:
                kinds[last] = ORD
            previous, last = k, i
        if previous == BIN:
            kinds[last] = ORD
        out, previous = HBox(), None
        for k, (_, b) in zip(kinds, atoms):
            if k is None:
                out.w += b.w
                continue
            if previous is not None:
                glue = _GLUE[previous][k]
                if glue > 0 or glue < 0 and st.level < SCRIPT:
                    out.w += _MU[abs(glue)] * self.em(st) / 18.0
            out.place(b, out.w)
            out.w += b.w + b.italic
            previous = k
        if len(atoms) == 1:
            out.w -= atoms[0][1].italic
            out.italic, out.skew = atoms[0][1].italic, atoms[0][1].skew
            out.single = atoms[0][1].single
        return out

    def atom(self, n, st):
        """-> (class, box)"""
        if isinstance(n, Ch):
            if n.c.isspace():
                return ORD, HBox(0.333 * self.em(st))
            k = char_class(n.c)
            letter = n.c.isalpha() and (n.c in LETTERS or n.c in GREEK_LC + GREEK_UC or n.c in "ıȷ")
            b = self.char(n.c, st, n.style if letter or n.style in ("b", "bi") else "up")
            return k, b
        if isinstance(n, Text):
            style = "b" if n.bold else "up"
            if n.kind == "func":
                words = n.s.split(" ")
                b = self.text(words[0], st, style)
                for w in words[1:]:
                    b.w += self.em(st) / 6.0
                    more = self.text(w, st, style)
                    b.place(more, b.w)
                    b.w += more.w
                b.single = False
                return OP, b
            return ORD, self.text(n.s, st, style)
        return getattr(self, "a_" + type(n).__name__.lower())(n, st)

    def nucleus(self, node, st):
        """-> (class, box) of the thing scripts or accents belong to."""
        n = simplify(node)
        if isinstance(n, Row):
            return ORD, boxed(self.row(n, st))
        if isinstance(n, BigOp) and n.body is None:
            return OP, self.bigop(n, st)
        if isinstance(n, (Color, BigOp, Space)):
            return ORD, self.row(n, st)
        return self.atom(n, st)

    # -- scripts (rule 18)
    def a_script(self, n, st):
        kind, base = self.nucleus(n.base, st) if n.base is not None else (ORD, HBox())
        if isinstance(simplify(n.base), Text) and simplify(n.base).kind == "num":
            base.single = True          # TeX's scripts belong to the last digit alone
        if n.pre:
            left = self.scripts(HBox(0, base.h, base.d), n.sub, n.sup, st, align_right=True)
            left.h, left.d = max(left.h, base.h), max(left.d, base.d)
            left.place(base, left.w)
            left.w += base.w
            left.italic = base.italic
            return kind, left
        return kind, self.scripts(base, n.sub, n.sup, st)

    def scripts(self, base, sub, sup, st, align_right=False):
        out = HBox()
        out.place(base, 0)
        width = base.w + base.italic
        if base.single:
            up = down = 0.0
        else:
            up = base.h - self.c("SuperscriptBaselineDropMax", st.sup())
            down = base.d + self.c("SubscriptBaselineDropMin", st if self.modern else st.sub())
        space = self.c("SpaceAfterScript", st) if self.font.upem else 0
        space = 0.5 * self.size / 10.0 if "BinomSize" in self.const else space
        top = boxed(self.row(sup, st.sup())) if sup is not None else None
        bottom = boxed(self.row(sub, st.sub())) if sub is not None else None
        if top is not None:
            shift = "SuperscriptShiftUpCramped" if st.cramped else \
                "SuperscriptShiftUpDisplay" if st.level == DISPLAY else "SuperscriptShiftUp"
            up = max(up, self.c(shift, st, "SuperscriptShiftUp"),
                     top.d + self.c("SuperscriptBottomMin", st))
        if bottom is not None and top is None:
            down = max(down, self.c("SubscriptShiftDownAlone", st, "SubscriptShiftDown"),
                       bottom.h - self.c("SubscriptTopMax", st))
        elif bottom is not None:
            down = max(down, self.c("SubscriptShiftDown", st))
            gap = self.c("SubSuperscriptGapMin", st)
            if (up - top.d) - (bottom.h - down) < gap:
                down = gap - (up - top.d) + bottom.h
                more = self.c("SuperscriptBottomMaxWithSubscript", st) - (up - top.d)
                if more > 0:
                    up += more
                    down -= more
        widest = max([b.w for b in (top, bottom) if b is not None] or [0])
        end = width
        if top is not None:
            x = widest - top.w if align_right else width
            out.place(top, x, up)
            end = max(end, x + top.w)
        if bottom is not None:
            x = widest - bottom.w if align_right else base.w
            out.place(bottom, x, -down)
            end = max(end, x + bottom.w)
        out.w = end + (space if widest else 0)
        return out

    # -- fractions (rule 15)
    def a_frac(self, n, st):
        if n.kind == "slash":
            num, den = self.row(n.num, st), self.row(n.den, st)
            size = max(num.h + num.d, den.h + den.d)
            bar = self.tall("/", size, st)
            out = HBox()
            for b in (num, bar, den):
                out.place(b, out.w)
                out.w += b.w + b.italic
            return ORD, out
        if n.kind == "small":
            st = Style(max(st.level, TEXT), st.cramped)
        display = st.level == DISPLAY
        num, den = boxed(self.row(n.num, st.num())), boxed(self.row(n.den, st.den()))
        width = max(num.w, den.w)
        d = "DisplayStyle" if display else ""
        side = 0.12 * self.size if self.size else 0
        out = HBox()
        if n.kind == "binom":
            up = self.c("StackTop%sShiftUp" % d, st)
            down = self.c("StackBottom%sShiftDown" % d, st)
            gap = self.c("Stack%sGapMin" % d, st)
            clear = (up - num.d) - (den.h - down)
            if clear < gap:
                up += (gap - clear) / 2.0
                down += (gap - clear) / 2.0
        else:
            up = self.c("FractionNumerator%sShiftUp" % d, st)
            down = self.c("FractionDenominator%sShiftDown" % d, st)
            t, axis = self.c("FractionRuleThickness", st), self.axis(st)
            up = max(up, self.c("FractionNum%sGapMin" % d if display else
                                "FractionNumeratorGapMin", st) + num.d + axis + t / 2.0)
            down = max(down, self.c("FractionDenom%sGapMin" % d if display else
                                    "FractionDenominatorGapMin", st) + den.h - axis + t / 2.0)
            out.rule(side, axis - t / 2.0, width, t)
        out.place(num, side + (width - num.w) / 2.0, up)
        out.place(den, side + (width - den.w) / 2.0, -down)
        out.w = width + 2 * side
        if n.kind == "binom":
            size = self.const.get("BinomDisplaySize" if display else "BinomSize")
            size = size * self.em(st) / self.font.upem if size else self.fence_size(out, st)
            whole, inner = HBox(), HBox(width, out.h, out.d)
            inner.place(out, -side)
            for b in (self.tall("(", size, st), inner, self.tall(")", size, st)):
                whole.place(b, whole.w)
                whole.w += b.w
            return ORD, whole
        return ORD, out        # LaTeX puts the fraction in braces

    # -- roots (rule 11)
    def a_root(self, n, st):
        body = boxed(self.row(n.body, st.cramp()))
        t = self.c("RadicalRuleThickness", st)
        gap = self.c("RadicalDisplayStyleVerticalGap" if st.level == DISPLAY
                     else "RadicalVerticalGap", st)
        sign = self.tall("√", body.h + body.d + gap + t, st, axis=False)
        extra = (sign.h + sign.d) - (body.h + body.d + gap + t)
        if extra > 0:
            gap += extra / 2.0
        top = body.h + gap + t                      # upper edge of the rule
        out, x = HBox(), 0.0
        if n.index is not None:
            index = boxed(self.row(n.index, Style(SCRIPT2)))
            total = sign.h + sign.d
            x = self.c("RadicalKernBeforeDegree", st) + index.w
            raised = self.const["RadicalDegreeBottomRaisePercent"] / 100.0 * total \
                - (total - top) + index.d
            out.place(index, x - index.w, raised)
            x = max(0.0, x + self.c("RadicalKernAfterDegree", st))
        out.place(sign, x, top - sign.h)
        x += sign.w
        out.rule(x, top - t, body.w, t)
        out.place(body, x)
        out.w = x + body.w
        out.h = max(out.h, top + self.c("RadicalExtraAscender", st))
        return ORD, out

    # -- brackets
    def fence_size(self, b, st):
        axis = self.axis(st)
        reach = max(b.h - axis, b.d + axis)
        return max(reach * 1.802, 2 * reach - 0.5 * self.size)

    def a_fence(self, n, st):
        parts, current = [], []
        for x in as_row(n.body).items:
            if isinstance(x, Mid):
                parts.append(current)
                current = []
            else:
                current.append(x)
        parts.append(current)
        boxes = []
        for p in parts:
            inner = simplify(Row(p))
            if n.left == "{" and not n.right and isinstance(inner, (Matrix, Stack)):
                boxes.append(self.table(inner, st, cases=True))
            else:
                boxes.append(boxed(self.row(Row(p), st)))
        around = HBox(0, max(b.h for b in boxes), max(b.d for b in boxes))
        size, side = self.fence_size(around, st), 0.12 * self.size
        out = HBox()

        def bracket(c):
            if not c:
                out.w += side
                return
            b = self.tall(c, size, st)
            out.place(b, out.w)
            out.w += b.w
        bracket(n.left)
        for i, b in enumerate(boxes):
            if i:
                bracket("|")
            out.place(b, out.w)
            out.w += b.w
        bracket(n.right)
        return INNER, out

    def a_mid(self, n, st):
        return ORD, self.char("|", st)

    # -- large operators and limits (rule 13)
    def bigop(self, n, st):
        c = _BIGOPS.get(n.op, n.op)
        name = self.font.cmap.get(ord(c))
        if name is None:
            op = self.char(c, st)
        else:
            if st.level == DISPLAY:
                least = self.const["DisplayOperatorMinHeight"]
                for variant, height in self.font.vertical.get(name, ()):
                    name = variant
                    if height >= least:
                        break
            op = self.glyph(name, st)
        op.single = False
        # The advance of a slanted integral already contains its correction.
        slant = 0.7 * op.italic if c in _INTEGRALS else 0.0
        shifted = HBox(op.w - slant)
        shifted.h = shifted.d = -1e9
        shifted.place(op, 0, (op.d - op.h) / 2.0 + self.axis(st))
        shifted.italic = slant
        if n.limits and (st.level == DISPLAY or c in _INTEGRALS):
            return self.limits(shifted, n.sub, n.sup, st)
        if n.sub is None and n.sup is None:
            return shifted
        return self.scripts(shifted, n.sub, n.sup, st)

    def limits(self, base, under, over, st):
        """Material centred below and above."""
        delta = base.italic
        top = boxed(self.row(over, st.sup())) if over is not None else None
        bottom = boxed(self.row(under, st.sub())) if under is not None else None
        w = base.w + delta
        width = max([w] + [b.w for b in (top, bottom) if b is not None])
        out = HBox(width)
        out.place(base, (width - w) / 2.0)
        if top is not None:
            gap, rise = [0.2 * self.em(st)] * 2 if self.modern else (
                self.c("UpperLimitGapMin", st), self.c("UpperLimitBaselineRiseMin", st))
            shift = base.h + max(gap + top.d, rise)
            out.place(top, (width - top.w) / 2.0 + delta / 2.0, shift)
            out.h = shift + top.h
        if bottom is not None:
            shift = base.d + max(self.c("LowerLimitGapMin", st) + bottom.h,
                                 self.c("LowerLimitBaselineDropMin", st))
            out.place(bottom, (width - bottom.w) / 2.0 - delta / 2.0, -shift)
            out.d = shift + bottom.d
        return out

    def a_underover(self, n, st):
        base = simplify(n.base)
        if isinstance(base, Ch) and (base.c in _LONG or base.c in "⇌⇄"):
            return REL, self.long_arrow(base.c, n.under, n.over, st)
        kind, b = self.nucleus(n.base, st)
        if kind == OP and isinstance(base, Text) and st.level != DISPLAY:
            return OP, self.scripts(b, n.under, n.over, st)
        b = boxed(b)
        return kind, self.limits(b, n.under, n.over, st)

    def long_arrow(self, c, under, over, st):
        small = st.sup()
        notes = [boxed(self.row(x, small)) if x is not None else None for x in (under, over)]
        pad = 0.55 * self.em(small)
        width = max([b.w for b in notes if b is not None] or [0]) + 2 * pad
        arrow = self.wide(_LONG.get(c, c), max(width, 1.6 * self.em(st)), st, True)
        if arrow is None:
            arrow = self.char(c, st)
        out = HBox(arrow.w)
        out.place(arrow, 0)
        gap = 0.111 * self.em(st)
        if notes[1] is not None:
            out.place(notes[1], (arrow.w - notes[1].w) / 2.0, arrow.h + gap + notes[1].d)
        if notes[0] is not None:
            out.place(notes[0], (arrow.w - notes[0].w) / 2.0, -(arrow.d + gap + notes[0].h))
        return out

    # -- accents (rule 12)
    def a_accent(self, n, st):
        kind, base = self.nucleus(n.base, st.cramp())
        single = base.single
        if n.under:
            return kind, self.under_accent(n.kind, boxed(base), st)
        if n.kind in ("bar", "dbar") and (not single or n.kind == "dbar"):
            out = self.over_rule(boxed(base), st)
            return kind, self.over_rule(out, st) if n.kind == "dbar" else out
        body = HBox(base.w, base.h, base.d, base.items)
        full = base.w + base.italic
        if not single and n.kind in _WIDE_ARROW or not single and n.kind in _CURVE:
            sign = self.wide(_WIDE_ARROW.get(n.kind) or _CURVE[n.kind], full, st, True)
            out = HBox(full)
            out.place(boxed(base), 0)
            gap = 0.06 * self.em(st)
            out.place(sign, (full - sign.w) / 2.0, base.h + gap + sign.d)
            return ORD, out
        sign = self.wide(_COMBINING[n.kind], 0 if single else full, st)
        if sign is None:
            return kind, boxed(base)
        middle = base.skew if single and base.skew is not None else full / 2.0
        rise = max(0.0, base.h - self.c("AccentBaseHeight", st))
        body.place(sign, middle - sign.w / 2.0, rise)
        body.italic, body.single, body.skew = base.italic, single, base.skew
        return ORD if kind not in (REL, OP) else kind, body

    def over_rule(self, b, st):
        t = self.c("OverbarRuleThickness", st)
        out = HBox(b.w)
        out.place(b, 0)
        out.rule(0, b.h + self.c("OverbarVerticalGap", st), b.w, t)
        out.h += self.c("OverbarExtraAscender", st)
        return out

    def under_accent(self, kind, b, st):
        out = HBox(b.w)
        out.place(b, 0)
        if kind in _WIDE_ARROW or kind in _CURVE:
            sign = self.wide(_WIDE_ARROW.get(kind) or _CURVE[kind], b.w, st, True)
            out.place(sign, (b.w - sign.w) / 2.0, -(b.d + 0.06 * self.em(st) + sign.h))
            return out
        if kind in ("bar", "dbar", "joint"):
            for _ in range(2 if kind == "dbar" else 1):
                t = self.c("UnderbarRuleThickness", st)
                out.rule(0, -(out.d + self.c("UnderbarVerticalGap", st) + t), b.w, t)
            out.d += self.c("UnderbarExtraDescender", st)
            return out
        sign = self.wide(_COMBINING[kind], b.w, st)
        if sign is not None:
            out.place(sign, (b.w - sign.w) / 2.0, -(b.d + 0.1 * self.em(st) + sign.h))
        return out

    def a_brace(self, n, st):
        body = boxed(self.row(n.body, st))
        c = {(1, 0): "⏞", (0, 0): "⏟", (1, 1): "⎴", (0, 1): "⎵"}[bool(n.top), bool(n.square)]
        sign = self.brace(c, body.w, st) or HBox(body.w)
        width = max(body.w, sign.w)
        out, gap = HBox(width), 0.1 * self.em(st)
        out.place(body, (width - body.w) / 2.0)
        if n.top:
            out.place(sign, (width - sign.w) / 2.0, body.h + gap + sign.d)
        else:
            out.place(sign, (width - sign.w) / 2.0, -(body.d + gap + sign.h))
        note = n.note
        if note is not None:
            out = self.limits(out, None if n.top else note, note if n.top else None, st)
        return OP, out

    def brace(self, c, width, st):
        """A horizontal brace exactly as wide as asked, when the font has parts for it."""
        parts = self.font.hparts.get(self.font.cmap.get(ord(c)))
        if parts:
            fixed = sum(p[3] for p in parts if not p[4]) * self.em(st) / self.font.upem
            if width >= fixed:
                return self.assemble(parts, width, st, False)
        return self.wide(c, width, st)

    # -- arrays
    def table(self, n, st, cases=False):
        aligned = isinstance(n, Stack) and n.align == "="
        display = isinstance(n, Stack) and st.level == DISPLAY and not cases
        # LaTeX keeps a table's own size wherever it stands; Word and MathType make it smaller in scripts and small fractions.
        own = self.modern and (cases or not isinstance(n, Stack))
        em = self.em(Style(TEXT) if own else st)
        inner = Style(DISPLAY if display else TEXT if own else max(st.level, TEXT))
        if isinstance(n, Stack):
            rows = [split_relation(as_row(r)) if aligned else (r,) for r in n.rows]
        else:
            rows = n.rows
        cells = []
        for r in rows:
            line = [boxed(self.row(x, inner)) for x in (r[:1] if aligned else r)]
            if aligned:             # {} in front of the relation, as in TeX's aligned
                line.append(boxed(self.join(
                    [(ORD, HBox())] + self.atoms(as_row(r[1]).items, inner), inner)))
            cells.append(line)
        columns = max(map(len, cells), default=0)
        widths = [max([r[i].w for r in cells if i < len(r)] or [0]) for i in range(columns)]
        gap = 0.0 if aligned else em if cases else 1.0 * em
        stretch = 1.2 if cases else 1.0
        skip = 1.2 * em
        strut_h, strut_d = 0.7 * skip * stretch, 0.3 * skip * stretch
        jot = 0.3 * self.size if display else 0.0
        heights = [(max([strut_h] + [b.h for b in r]), max([strut_d] + [b.d for b in r]))
                   for r in cells]
        total = sum(h + d for h, d in heights) + jot * (len(cells) - 1)
        y = total / 2.0 + self.axis(st)
        out = HBox(sum(widths) + gap * (columns - 1))
        for r, (h, d) in zip(cells, heights):
            y -= h
            x = 0.0
            for i, b in enumerate(r):
                align = ("r", "l")[i] if aligned else "l" if cases else n.align or "c"
                shift = {"l": 0.0, "r": widths[i] - b.w}.get(align, (widths[i] - b.w) / 2.0)
                out.place(b, x + shift, y)
                x += widths[i] + gap
            y -= d + jot
        out.h = total / 2.0 + self.axis(st)
        out.d = total / 2.0 - self.axis(st)
        return out

    def a_matrix(self, n, st):
        return ORD, self.table(n, st)

    a_stack = a_matrix

    # -- lines and frames
    def a_strike(self, n, st):
        b = boxed(self.row(n.body, st))
        t = self.c("FractionRuleThickness", st)
        out = HBox(b.w)
        out.place(b, 0)
        if n.kind == "h":
            out.rule(0, (b.h - b.d) / 2.0 - t / 2.0, b.w, t)
        if n.kind in ("up", "x"):
            out.items.append(("l", 0.0, -b.d, b.w, b.h, t, None))
        if n.kind in ("down", "x"):
            out.items.append(("l", 0.0, b.h, b.w, -b.d, t, None))
        return ORD, out

    def a_box(self, n, st):
        b = boxed(self.row(n.body, Style(min(st.level, TEXT) if st.level else DISPLAY)))
        t, sep = 0.04 * self.size, 0.3 * self.size
        w, low, high = b.w + 2 * (sep + t), b.d + sep + t, b.h + sep + t
        out = HBox(w)
        out.place(b, sep + t)
        out.rule(0, -low, w, t)
        out.rule(0, high - t, w, t)
        out.rule(0, -low, t, high + low)
        out.rule(w - t, -low, t, high + low)
        return ORD, out

    def a_longdiv(self, n, st):
        b = boxed(self.row(n.body, st))
        t, gap = self.c("OverbarRuleThickness", st), self.c("OverbarVerticalGap", st)
        sign = self.tall(")", b.h + b.d + 2 * gap, st, axis=False)
        out = HBox()
        out.place(sign, 0, b.h + gap + t - sign.h)
        x = sign.w
        out.place(b, x)
        out.rule(sign.w * 0.35, b.h + gap, b.w + sign.w * 0.65, t)
        out.w = x + b.w
        if n.quotient is not None:
            q = boxed(self.row(n.quotient, st))
            out.place(q, out.w - q.w, b.h + 2 * gap + t + q.d)
        return ORD, out


# ------------------------------------------------------------- pictures

class Picture:
    """A typeset equation; sizes in points."""

    def __init__(self, tree, font="latinmodern", size=12.0, display=True, colour=None,
                 half_point=False):
        self.tree = tree
        if not re.fullmatch("[0-9A-Fa-f]{6}", colour or ""):
            colour = None
        self.setter = Typesetter(font, size)
        box = self.setter.row(tree, Style(DISPLAY if display else TEXT))
        self.box = box.coloured(colour) if colour else box
        # Ink may reach beyond the box (italic letters, accents, slanted integrals).
        left, right = 0.0, box.w + box.italic
        low, high = box.d, box.h
        for i in self.box.items:
            if i[0] == "g":
                g = self.setter.font.glyphs[i[3]]
                left, right = min(left, i[1] + g[1] * i[4]), max(right, i[1] + g[3] * i[4])
                low, high = max(low, -(i[2] + g[2] * i[4])), max(high, i[2] + g[4] * i[4])
        # A little air: programs round pictures to pixels and would cut the edges off.
        self.left = 0.4 - left
        self.width = max(right - left, 1.0) + 0.8
        self.descent, self.ascent = max(low, 0.0) + 0.8, max(high, 1.0) + 0.8
        if half_point:          # the step in which Word lowers objects
            self.descent = math.ceil(self.descent * 2) / 2.0
        self.height = self.ascent + self.descent

    @property
    def missing(self):
        return self.setter.missing

    def svg(self):
        """The picture, with its LaTeX as description."""
        glyphs = self.setter.font.glyphs
        out = ['<svg xmlns="http://www.w3.org/2000/svg" width="%.3fpt" height="%.3fpt" '
               'viewBox="0 0 %.3f %.3f">' % (self.width, self.height, self.width, self.height)]
        out.append("<desc>%s</desc>" % escape(to_latex(self.tree)))
        for i in self.box.items:
            colour = "#" + (i[-1] or "000000")
            x, y = i[1] + self.left, self.ascent - i[2]
            if i[0] == "g":
                path = glyphs[i[3]][5]
                if path:
                    out.append('<path fill="%s" transform="matrix(%.6g 0 0 %.6g %.3f %.3f)" '
                               'd="%s"/>' % (colour, i[4], -i[4], x, y, path))
            elif i[0] == "r":
                out.append('<rect fill="%s" x="%.3f" y="%.3f" width="%.3f" height="%.3f"/>'
                           % (colour, x, y - i[4], i[3], i[4]))
            else:
                out.append('<path fill="%s" d="%s"/>' % (colour, "M" + "L".join(
                    "%.3f %.3f" % p for p in self._line(i)) + "Z"))
        out.append("</svg>")
        return "".join(out)

    def _line(self, i):
        """Corners of a slanted line in picture coordinates."""
        x1, y1 = i[1] + self.left, self.ascent - i[2]
        x2, y2 = i[3] + self.left, self.ascent - i[4]
        length = math.hypot(x2 - x1, y2 - y1) or 1.0
        dx, dy = (y1 - y2) / length * i[5] / 2.0, (x2 - x1) / length * i[5] / 2.0
        return [(x1 + dx, y1 + dy), (x2 + dx, y2 + dy), (x2 - dx, y2 - dy), (x1 - dx, y1 - dy)]

    def polygons(self):
        """-> [(colour, [contour, ...])] with curves flattened, y downwards."""
        glyphs = self.setter.font.glyphs
        for i in self.box.items:
            colour = i[-1] or "000000"
            x, y = i[1] + self.left, self.ascent - i[2]
            if i[0] == "g":
                contours = [[(x + px * i[4], y - py * i[4]) for px, py in c]
                            for c in flatten(glyphs[i[3]][5])]
                if contours:
                    yield colour, contours
            elif i[0] == "r":
                yield colour, [[(x, y - i[4]), (x + i[3], y - i[4]), (x + i[3], y), (x, y)]]
            else:
                yield colour, [self._line(i)]

    def wmf(self):
        """Placeable Windows metafile made of filled outlines (needs no fonts)."""
        unit = min(100.0, 30000.0 / max(self.width, self.height))    # steps per point
        records, largest = [], 0

        def record(function, *words):
            nonlocal largest
            data = struct.pack("<IH", 3 + len(words), function) + \
                b"".join(struct.pack("<H", w & 0xFFFF) for w in words)
            records.append(data)
            largest = max(largest, 3 + len(words))
        w, h = round(self.width * unit), round(self.height * unit)
        record(0x0103, 8)                       # SetMapMode anisotropic
        record(0x020B, 0, 0)                    # SetWindowOrg
        record(0x020C, h, w)                    # SetWindowExt
        record(0x0106, 2)                       # SetPolyFillMode winding
        record(0x02FA, 5, 0, 0, 0, 0)           # CreatePenIndirect: no outline
        record(0x012D, 0)
        # One brush per colour, created up front, keeps the object table simple.
        colours = []
        shapes = list(self.polygons())
        for colour, _ in shapes:
            if colour not in colours:
                colours.append(colour)
                r, g, b = (int(colour[k:k + 2], 16) for k in (0, 2, 4))
                record(0x02FC, 0, r | g << 8, b, 0)
        current = None
        for colour, contours in shapes:
            if colour != current:
                record(0x012D, 1 + colours.index(colour))
                current = colour
            points = [[(round(x * unit), round(y * unit)) for x, y in c] for c in contours]
            words = [len(points)] + [len(c) for c in points]
            for c in points:
                for x, y in c:
                    words += [x, y]
            record(0x0538, *words)              # PolyPolygon
        record(0x0000)
        body = b"".join(records)
        head = struct.pack("<HHHIHIH", 1, 9, 0x0300, 9 + len(body) // 2, 1 + len(colours),
                           largest, 0)
        place = struct.pack("<IHhhhhHI", 0x9AC6CDD7, 0, 0, 0, w, h, round(72 * unit), 0)
        check = 0
        for word in struct.unpack("<10H", place):
            check ^= word
        return place + struct.pack("<H", check) + head + body


_PATH = re.compile(r"([MLHVCQZ])|(-?[\d.]+(?:e-?\d+)?)")
_flat = {}


def flatten(path):
    """SVG path (absolute commands, as made by fontTools) -> closed polygons."""
    if path in _flat:
        return _flat[path]
    out, points, values, command = [], [], [], None

    def run():
        nonlocal points, command
        v, need = values, {"M": 2, "L": 2, "H": 1, "V": 1, "C": 6, "Q": 4}.get(command, 0)
        while need and len(v) >= need:
            a, v[:] = v[:need], v[need:]
            x0, y0 = points[-1] if points else (0, 0)
            if command == "M":
                points = [tuple(a)]
                command = "L"               # further pairs are lines
            elif command == "L":
                points.append(tuple(a))
            elif command in "HV":
                points.append((a[0], y0) if command == "H" else (x0, a[0]))
            else:
                if command == "Q":
                    qx, qy, x, y = a
                    a = [x0 + 2 * (qx - x0) / 3, y0 + 2 * (qy - y0) / 3,
                         x + 2 * (qx - x) / 3, y + 2 * (qy - y) / 3, x, y]
                for k in range(1, 9):
                    t = k / 8.0
                    b0, b1, b2, b3 = (1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3
                    points.append((b0 * x0 + b1 * a[0] + b2 * a[2] + b3 * a[4],
                                   b0 * y0 + b1 * a[1] + b2 * a[3] + b3 * a[5]))
    for letter, number in _PATH.findall(path):
        if number:
            values.append(float(number))
            continue
        run()
        if letter in "MZ" and len(points) > 2:
            out.append(points)
            points = []
        command = letter
    run()
    if len(points) > 2:
        out.append(points)
    _flat[path] = out
    return out
