"""Equation tree -> LibreOffice Math (StarMath) text."""
import zlib

from .i18n import tr
from .ast import *  # noqa: F401,F403
from .ast import as_row, simplify
from .chars import ALPHA_OF, CLOSERS, GREEK_LC, GREEK_UC, OPENERS, RELATIONS, MAX_PADDING, is_digits, padding
from .errors import MtefError

_REL = {"=": "=", "<": "<", ">": ">", "≤": "<=", "≥": ">=", "≠": "<>", "≈": "approx",
        "≡": "equiv", "∼": "sim", "≃": "simeq", "∈": "in", "∉": "notin", "∋": "owns",
        "⊂": "subset", "⊃": "supset", "⊆": "subseteq", "⊇": "supseteq", "⊄": "nsubset",
        "⊅": "nsupset", "⊈": "nsubseteq", "⊉": "nsupseteq", "∝": "prop", "⊥": "ortho",
        "∥": "parallel", "∣": "divides", "∤": "ndivides", "≪": "<<", "≫": ">>", "→": "toward",
        "≺": "prec", "≻": "succ", "≼": "preccurlyeq", "≽": "succcurlyeq", "≾": "precsim",
        "≿": "succsim", "⊀": "nprec", "⊁": "nsucc", "⩽": "leslant", "⩾": "geslant",
        "⇒": "drarrow", "⇐": "dlarrow", "⇔": "dlrarrow", "≝": "def"}
_BIN = {"×": "times", "⋅": "cdot", "·": "cdot", "÷": "div", "∗": "*", "*": "*", "∩": "intersection",
        "∪": "union", "∧": "and", "∨": "or", "⊕": "oplus", "⊖": "ominus", "⊗": "otimes",
        "⊙": "odot", "⊘": "odivide", "∖": "setminus", "\\": "setminus", "/": "slash", "∘": "circ"}
_SUM = {"+": "+", "−": "-", "-": "-", "±": "+-", "∓": "-+"}
_ATOM = {"∞": "infinity", "∂": "partial", "∇": "nabla", "∀": "forall", "∃": "exists",
         "∄": "notexists", "∅": "emptyset", "ℵ": "aleph", "ℏ": "hbar", "ℑ": "Im", "ℜ": "Re",
         "℘": "wp", "ℝ": "setR", "ℕ": "setN", "ℤ": "setZ", "ℚ": "setQ", "ℂ": "setC",
         "…": "dotslow", "⋯": "dotsaxis", "⋮": "dotsvert", "⋱": "dotsdown", "⋰": "dotsup",
         "←": "leftarrow", "↑": "uparrow", "↓": "downarrow", ",": ",", ":": ":", ";": ";",
         "!": "!", ".": ".", "?": "?", "ƛ": "lambdabar", "¬": "neg {}",
         "(": "\\(", ")": "\\)", "[": "\\[", "]": "\\]", "{": "\\lbrace", "}": "\\rbrace",
         "|": "\\lline", "‖": "\\ldline", "⟨": "\\langle", "⟩": "\\rangle", "⌊": "\\lfloor",
         "⌋": "\\rfloor", "⌈": "\\lceil", "⌉": "\\rceil", "⟦": "\\ldbracket",
         "⟧": "\\rdbracket"}
_LEFT = {"(": "(", "[": "[", "{": "lbrace", "⟨": "langle", "⌊": "lfloor", "⌈": "lceil",
         "⟦": "ldbracket", "|": "lline", "‖": "ldline", "": "none"}
_RIGHT = {")": ")", "]": "]", "}": "rbrace", "⟩": "rangle", "⌋": "rfloor", "⌉": "rceil",
          "⟧": "rdbracket", "|": "rline", "‖": "rdline", "": "none"}
_KNOWN = {"sin", "cos", "tan", "cot", "sinh", "cosh", "tanh", "coth", "arcsin", "arccos",
          "arctan", "arccot", "arsinh", "arcosh", "artanh", "ln", "log", "exp"}
_OPS = {"∑": "sum", "∏": "prod", "∐": "coprod", "∫": "int", "∬": "iint", "∭": "iiint",
        "∮": "lint", "∯": "llint", "∰": "lllint"}
_ACCENT = {"dot": "dot", "ddot": "ddot", "dddot": "dddot", "tilde": "tilde", "hat": "hat",
           "vec": "vec", "harpoon": "harpoon", "check": "check", "breve": "breve",
           "acute": "acute", "grave": "grave", "ring": "circle", "bar": "bar"}
_WIDE = {"tilde": "widetilde", "hat": "widehat", "vec": "widevec", "harpoon": "wideharpoon",
         "bar": "overline"}
_MARK = {"dot": "˙", "ddot": "¨", "dddot": "⃛", "ddddot": "....", "tilde": "~", "hat": "^",
         "vec": "→", "lvec": "←", "lrvec": "↔", "harpoon": "⇀", "lharpoon": "↼", "arc": "⌢",
         "smile": "⌣", "check": "ˇ", "breve": "˘", "acute": "´", "grave": "`", "ring": "˚",
         "joint": "¯"}
# How a piece of a row behaves in the StarMath grammar.
_A, _R, _B, _S, _G = "atom", "relation", "binary", "sign", "gap"


def _quote(s):
    """A backslash right before the closing quote would make it part of the text."""
    return '"%s%s"' % (s.replace('"', "”"), " " if s.endswith("\\") else "")


class StarMathWriter:
    def __init__(self):
        self.warnings, self.padding = set(), 0

    # -- rows
    def row(self, node):
        return self.join(self.nest(as_row(node).items))

    @staticmethod
    def join(parts):
        """Put pieces together, adding {} where an operator lacks an operand."""
        out = []
        operand = False         # is there something an operator can bind to?
        for i, (text, kind) in enumerate(parts):
            if kind in (_R, _B) and not operand:
                out.append("{}")
            out.append(text)
            if kind == _G:
                continue
            operand = kind == _A
            if not operand:
                following = next((k for _, k in parts[i + 1:] if k != _G), None)
                if following in (None, _R, _B):
                    out.append("{}")
                    operand = True
        return " ".join(out)

    def nest(self, items):
        """Pieces of a row, with matching plain brackets grouped."""
        stack = [[None, []]]
        for n in items:
            script = isinstance(n, Script) and not n.pre
            c = simplify(n.base) if script else n
            c = c.c if isinstance(c, Ch) else ""
            if c and c in OPENERS and not script:
                stack.append([c, []])
                continue
            if c and c in CLOSERS and len(stack) > 1 and \
                    OPENERS.index(stack[-1][0]) == CLOSERS.index(c):
                left, inner = stack.pop()
                text = "%s %s %s" % (_LEFT[left], self.join(inner) or "{}", _RIGHT[c])
                if script:
                    text += self.scripts(n)
                stack[-1][1].append((text, _A))
                continue
            stack[-1][1].append(self.piece(n))
        while len(stack) > 1:   # unmatched openers stay single characters
            left, inner = stack.pop()
            stack[-1][1] += [(_ATOM[left], _A)] + inner
        return stack[0][1]

    def group(self, node):
        return "{%s}" % self.row(node)

    def arg(self, node):
        """Operand: bare when it is a single plain symbol, else in braces."""
        n = simplify(node)
        if isinstance(n, Text) and n.kind == "num" or isinstance(n, Ch) and not n.style \
                and n.c.isalpha() and n.c.isascii():
            return self.piece(n)[0]
        return self.group(node)

    # -- single nodes -> (text, class)
    def piece(self, n):
        name = type(n).__name__.lower()
        if name == "ch":
            return self.char(n)
        if name == "space":
            w = n.width or 0
            return (" ".join("~" * (w // 18)) if w >= 18 else "`", _G)
        return getattr(self, "p_" + name)(n), _A

    def char(self, n):
        c = n.c
        if n.style and c.isalpha():
            c = c if c.isascii() or c in GREEK_LC + GREEK_UC else _quote(c)
            return {"b": "bold nitalic ", "bi": "bold ital ", "up": "nitalic ",
                    "it": "ital "}[n.style] + c, _A
        if c == "□":
            return "<?>", _A
        for table, kind in ((_REL, _R), (_BIN, _B), (_SUM, _S), (_ATOM, _A)):
            if c in table:
                if table is _REL and c in "⇒⇐⇔" or c == "∘":
                    return table[c], _A     # LibreOffice treats these as symbols
                return table[c], kind
        if c in GREEK_UC:
            return "nitalic " + c, _A
        if c in GREEK_LC or (c.isalpha() and ord(c) < 0x250):
            return c, _A
        if c in "′″‴" or c in ALPHA_OF or c.isalnum():
            return _quote(c), _A
        if c == "'":
            return _quote("′"), _A
        return _quote(c), _A

    def p_row(self, n):
        return self.group(n)

    def p_text(self, n):
        if n.kind == "num" and is_digits(n.s):
            return n.s
        if n.kind == "func":
            if n.s in _KNOWN:
                return n.s
            if n.s.isalpha() and n.s.isascii():
                return "func " + n.s
        return ("bold " if n.bold else "") + _quote(n.s)

    def scripts(self, n):
        out = ""
        if n.sub is not None:
            out += "_" + self.group(n.sub)
        if n.sup is not None:
            out += "^" + self.group(n.sup)
        return out

    def base(self, node):
        """Something scripts may be attached to."""
        n = simplify(node)
        if isinstance(n, (Fence, Text)) and not getattr(n, "bold", False):
            return self.piece(n)[0]
        return self.arg(node)

    def p_script(self, n):
        if n.pre:
            out = self.group(n.base)
            if n.sub is not None:
                out += " lsub " + self.group(n.sub)
            if n.sup is not None:
                out += " lsup " + self.group(n.sup)
            return "{%s}" % out
        return self.base(n.base) + self.scripts(n)

    def p_frac(self, n):
        num, den = self.group(n.num), self.group(n.den)
        if n.kind == "slash":
            return "{%s wideslash %s}" % (num, den)
        if n.kind == "binom":
            return "left ( binom %s %s right )" % (num, den)
        return "{%s over %s}" % (num, den)

    def p_root(self, n):
        if n.index is not None:
            return "{nroot %s %s}" % (self.group(n.index), self.group(n.body))
        return "{sqrt %s}" % self.group(n.body)

    def p_fence(self, n):
        left = _LEFT.get(n.left) or _RIGHT.get(n.left) or "none"
        right = _RIGHT.get(n.right) or _LEFT.get(n.right) or "none"
        return "left %s %s right %s" % (left, self.row(n.body) or "{}", right)

    def p_mid(self, n):
        return "mline"

    def limits(self, under, over):
        return ("" if under is None else " csub " + self.group(under)) + \
               ("" if over is None else " csup " + self.group(over))

    def p_bigop(self, n):
        body = self.group(n.body)
        op = _OPS.get(n.op)
        if op is None and n.op in "∲∳":
            op = "lint"
            self.warnings.add(tr("the direction of a contour integral is not shown"))
        if op is None:
            op = "{size *1.5 %s}" % _quote({"∪": "⋃", "∩": "⋂"}.get(n.op, n.op))
            scripts = self.limits(n.sub, n.sup) if n.limits else self.scripts(n)
        elif n.limits:
            scripts = ("" if n.sub is None else " from " + self.group(n.sub)) + \
                      ("" if n.sup is None else " to " + self.group(n.sup))
        else:
            scripts = self.scripts(n)
        return "%s%s %s" % (op, scripts, body)

    def p_underover(self, n):
        base = simplify(n.base)
        if isinstance(base, Ch) and base.c in "⟶⟵⟷":
            base = Text({"⟶": "→", "⟵": "←", "⟷": "↔"}[base.c])
        return "{%s%s}" % (self.group(base), self.limits(n.under, n.over))

    def p_accent(self, n):
        single = isinstance(simplify(n.base), Ch)
        if n.kind == "dbar":
            word = "underline" if n.under else "overline"
            return "{%s {%s %s}}" % (word, word, self.group(n.base))
        if n.under:
            if n.kind == "bar":
                return "{underline %s}" % self.group(n.base)
        else:
            word = (None if single else _WIDE.get(n.kind)) or _ACCENT.get(n.kind)
            if word:
                return "{%s %s}" % (word, self.arg(n.base))
        mark = Text(_MARK[n.kind])
        return "{%s%s}" % (self.group(n.base), self.limits(mark if n.under else None,
                                                          None if n.under else mark))

    def p_brace(self, n):
        if n.square:
            self.warnings.add(tr("a horizontal square bracket became a curly brace"))
        return "{%s %s %s}" % (self.group(n.body), "overbrace" if n.top else "underbrace",
                               self.group(n.note))

    def p_stack(self, n):
        if n.align == "=":
            return self.aligned(n)
        word = {"l": "alignl ", "r": "alignr "}.get(n.align, "")
        return "stack{%s}" % " # ".join(word + (self.row(r) or "{}") for r in n.rows)

    def aligned(self, n):
        lines = []
        for r in n.rows:
            left, right = split_relation(as_row(r))
            lines.append("alignr %s # alignl %s" % (self.group(left), self.row(right) or "{}"))
        return "matrix{%s}" % " ## ".join(lines)

    def p_matrix(self, n):
        word = {"l": "alignl ", "r": "alignr "}.get(n.align, "")
        cols = max(map(len, n.rows), default=0)
        self.padding += padding(n.rows)
        if self.padding > MAX_PADDING:
            raise MtefError(tr("the equation is too large"))
        return "matrix{%s}" % " ## ".join(
            " # ".join(word + ((self.row(r[i]) if i < len(r) else "") or "{}")
                       for i in range(cols)) for r in n.rows)

    def p_strike(self, n):
        if n.kind != "h":
            self.warnings.add(tr("a slanted strike became a horizontal strike"))
        return "{overstrike %s}" % self.group(n.body)

    def p_box(self, n):
        self.warnings.add(tr("the box around the formula was left out"))
        return self.group(n.body)

    def p_color(self, n):
        rgb = [int(n.colour[i:i + 2], 16) for i in (0, 2, 4)]
        return "{color rgb %d %d %d %s}" % (*rgb, self.group(n.body))

    def p_longdiv(self, n):
        out = '{"⟌" overline %s}' % self.group(n.body)
        return out if n.quotient is None else "{%s csup %s}" % (out, self.group(n.quotient))


def split_relation(row):
    """Split a line in front of its first relation sign."""
    for i, x in enumerate(row.items):
        if isinstance(x, Ch) and x.c in RELATIONS and x.c not in ":":
            return Row(row.items[:i]), Row(row.items[i:])
    return row, Row()


def with_source(text, latex):
    """Remember, in a formula comment, what StarMath cannot express."""
    return "%s\n%%%%mtmath:%08x %s" % (text, zlib.crc32(text.encode()), latex.replace("\n", " "))


def stored_source(formula):
    """LaTeX kept by with_source, unless the formula was edited since."""
    text, _, comment = formula.partition("\n%%mtmath:")
    if comment[:8] == "%08x" % zlib.crc32(text.encode()):
        return comment[9:]
    return None


def without_source(formula):
    return formula.partition("\n%%mtmath:")[0]


def to_starmath(tree):
    """-> (formula text, sorted list of warnings)"""
    w = StarMathWriter()
    text = w.row(tree)
    return text, sorted(w.warnings)
