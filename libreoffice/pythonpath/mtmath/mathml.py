"""MathML (as written by LibreOffice Math) -> equation tree."""
import html
import re
import unicodedata
import xml.etree.ElementTree as ET

from .ast import *  # noqa: F401,F403
from .ast import as_row, simplify
from .chars import ALPHA_OF, COLOURS, FUNCTIONS, GREEK_UC, RELATIONS
from .latex import restyle
from .mtef import attach, push_digit

_BIGOPS = "∑∏∐∫∬∭∮∯∰∲∳⋃⋂⨁⨂⨀⋁⋀"
_INTEGRALS = "∫∬∭∮∯∰∲∳"
_MARKS = {"^": "hat", "ˆ": "hat", "̂": "hat", "~": "tilde", "˜": "tilde", "̃": "tilde",
          "¯": "bar", "̄": "bar", "̅": "bar", "‾": "bar", "̲": "bar", "_": "bar", "⃗": "vec",
          "→": "vec", "⃑": "harpoon", "⇀": "harpoon", "˙": "dot", "̇": "dot", "¨": "ddot",
          "̈": "ddot", "⃛": "dddot", "⃜": "ddddot", "....": "ddddot", "ˇ": "check",
          "̌": "check", "˘": "breve", "̆": "breve", "´": "acute", "́": "acute", "`": "grave",
          "̀": "grave", "˚": "ring", "̊": "ring", "←": "lvec", "↔": "lrvec", "↼": "lharpoon",
          "⌢": "arc", "⌣": "smile"}
_CHARS = {"-": "−", "*": "∗", "〈": "⟨", "〉": "⟩", "\u2061": "", "\u2062": "", "\u2063": "",
          "\ue091": "̂", "⬚": "□", "\u2751": "□", "∙": "·"}
_OVER, _UNDER = "⏞︷", "⏟︸"


def _tag(e):
    return e.tag.rsplit("}", 1)[-1]


def _text(e):
    return "".join(e.itertext()).strip()


def _row(elements):
    items = []
    elements = list(elements)
    nodes = [_node(e) for e in elements]
    for found in nodes:
        for n in found:
            if isinstance(n, Text) and n.kind == "num":
                for c in n.s:
                    if c.isdigit():
                        push_digit(items, items.append, c)
                    else:
                        items.append(Ch(c))
            else:
                items.append(n)
    # LibreOffice writes "operator, operand" as one two-element mrow.
    if len(elements) == 2:
        first = nodes[0]
        if len(first) == 1 and isinstance(first[0], BigOp) and first[0].body is None:
            op = first[0]
            return [BigOp(op.op, op.sub, op.sup, Row(nodes[1]), op.limits)]
    return items


def _children(e):
    return [c for c in e if _tag(c) not in ("annotation", "annotation-xml")]


def _arg(e):
    return Row(_row([e]))


def _bold(items):
    """Mathematical bold letters -> plain letters with a style."""
    out = []
    for n in items:
        if isinstance(n, Ch) and 0x1D400 <= ord(n.c) < 0x1D7D0 and n.c not in ALPHA_OF:
            name = unicodedata.name(n.c, "")
            style = {(True, True): "bi", (True, False): "b", (False, True): ""}.get(
                ("BOLD" in name, "ITALIC" in name))
            if style is not None and "SANS" not in name and "SCRIPT" not in name:
                n = Ch(unicodedata.normalize("NFKC", n.c), style)
        out.append(n)
    return out


def _node(e):
    f = globals().get("_e_" + _tag(e))
    items = _bold(f(e)) if f else _row(_children(e))
    colour = (e.get("mathcolor") or e.get("color") or "").strip()
    colour = COLOURS.get(colour.lower(), colour.lstrip("#").upper())
    if items and re.fullmatch("[0-9A-F]{6}", colour) and colour != "000000":
        return [Color(Row(items), colour)]
    return items


def _is_fence(e, form):
    return _tag(e) == "mo" and e.get("fence") == "true" and e.get("form") == form \
        and e.get("stretchy") == "true"


def _e_mrow(e):
    kids = _children(e)
    left = right = None
    if kids and _is_fence(kids[0], "prefix"):
        left = kids.pop(0)
    if kids and _is_fence(kids[-1], "postfix"):
        right = kids.pop()
    if left is None and right is None:
        items = _row(kids)
        if len(items) == 3 and items[0] == Ch("(") and items[2] == Ch(")") and \
                isinstance(items[1], Frac) and items[1].kind == "binom":
            return [items[1]]
        return items
    fix = {"∣": "|", "∥": "‖"}
    l, r = [_CHARS.get(c, fix.get(c, c)) for c in
            ("" if x is None else _text(x) for x in (left, right))]
    body = Row(_row(kids))
    if (l, r) == ("⟨", "⟩"):
        body = Row([Mid() if isinstance(n, Ch) and n.c in "|∣" else n for n in body.items])
    return [Fence(l, r, body)]


def _e_mi(e):
    s, variant = _text(e), e.get("mathvariant")
    if len(s) == 1:
        return [_char(s, "up" if variant == "normal" and s.isalpha() and s not in GREEK_UC
                      and s.isascii() else "")]
    if variant == "italic" or (variant is None and s not in FUNCTIONS and not s.isalpha()):
        return [_char(c) for c in s]
    return [Text(s, "func")]


def _char(c, style=""):
    return Ch(_CHARS.get(c, c) or " ", style)


def _e_mn(e):
    return [Text(_text(e), "num")]


def _e_mo(e):
    s = _text(e)
    if s in _CHARS and not _CHARS[s]:
        return []
    if len(s) == 1:
        if s in _BIGOPS:
            return [BigOp(s, None, None, None, s not in _INTEGRALS)]
        return [_char(s)]
    return [Text(s, "func")] if s.isalpha() else [_char(c) for c in s]


def _e_mtext(e):
    s = "".join(e.itertext())
    if len(s) == 1 and not (s.isascii() and s.isalnum()) and not s.isspace():
        return [BigOp(s, None, None, None, True)] if s in _BIGOPS else [_char(s)]
    return [Text(s, "text")] if s else []


def _e_mspace(e):
    if e.get("linebreak") == "newline":
        return []
    m = re.fullmatch(r"\s*(-?[\d.]+)\s*(em|ex|px|pt)?\s*", e.get("width") or "0")
    if not m:
        return [Space(3)]
    unit = {"em": 18, "ex": 8, "px": 1.125, "pt": 1.5}.get(m.group(2), 18)
    width = round(float(m.group(1)) * unit)
    return [Space(min(width, 720))] if width > 0 else []


def _e_mstyle(e):
    items = _row(_children(e))
    style = {"bold": "b", "bold-italic": "bi", "italic": "it", "normal": "up"}.get(
        e.get("mathvariant"))
    if not style:
        return items
    if style == "b":
        for n in items:
            if isinstance(n, Text) and n.kind == "text":
                n.bold = True
    if style == "it":
        return items
    if style == "up":
        items = [Ch(n.c) if isinstance(n, Ch) and n.c in GREEK_UC else n for n in items]
        style = "up" if not any(isinstance(n, Ch) and n.c in GREEK_UC for n in items) else ""
        if not style:
            return items
    return [restyle(n, style) for n in items]


def _e_mfrac(e):
    a, b = _children(e)
    if e.get("linethickness") in ("0", "0pt"):
        return [Frac(_arg(a), _arg(b), "binom")]
    return [Frac(_arg(a), _arg(b), "slash" if e.get("bevelled") == "true" else "")]


def _e_msqrt(e):
    return [Root(Row(_row(_children(e))), None)]


def _e_mroot(e):
    a, b = _children(e)
    return [Root(_arg(a), _arg(b))]


def _scripted(base, sub, sup):
    b = _arg(base)
    n = simplify(b)
    if isinstance(n, BigOp) and n.body is None and n.sub is None and n.sup is None:
        return [BigOp(n.op, sub, sup, None, False)]
    if isinstance(n, Row) and n.items:
        items = list(n.items)       # keep ( a )^2 as a flat run
        if isinstance(items[-1], Ch) and items[-1].c in ")]}":
            attach(items, sub, sup)
            return items
        return [Script(n, sub, sup)]
    items = [n]
    attach(items, sub, sup)
    return items


def _e_msub(e):
    a, b = _children(e)
    return _scripted(a, _arg(b), None)


def _e_msup(e):
    a, b = _children(e)
    return _scripted(a, None, _arg(b))


def _e_msubsup(e):
    a, b, c = _children(e)
    return _scripted(a, _arg(b), _arg(c))


def _e_mmultiscripts(e):
    kids = _children(e)
    split = next((i for i, k in enumerate(kids) if _tag(k) == "mprescripts"), len(kids))

    def pair(two):
        out = [None if _tag(k) == "none" else _arg(k) for k in two]
        return (out + [None, None])[:2]
    items = [simplify(_arg(kids[0]))]
    sub, sup = pair(kids[split + 1:split + 3])
    if sub is not None or sup is not None:
        items = [Script(items[0], sub, sup, True)]
    if split > 1:
        sub, sup = pair(kids[1:split][:2])
        if sub is not None or sup is not None:
            items = [Script(items[0], sub, sup)]
    return items


def _limits(base, under, over):
    b = simplify(_arg(base))
    if isinstance(b, BigOp) and b.body is None and b.sub is None and b.sup is None:
        return [BigOp(b.op, under, over, None, True)]
    if isinstance(b, Brace) and b.note is None:
        b.note = over if b.top else under
        return [b]
    mark = simplify(as_row(over if under is None else under))
    s = getattr(mark, "c", None) or getattr(mark, "s", "") or ""
    if (under is None or over is None) and s:
        if over is not None and s in _OVER or under is not None and s in _UNDER:
            return [Brace(as_row(b), None, over is not None)]
        if s in _MARKS and not (isinstance(b, Ch) and b.c in "→←↔⇌⇄"):
            return [Accent(b, _MARKS[s], under is not None)]
    if isinstance(b, Ch) and b.c in "→←↔":
        b = Ch({"→": "⟶", "←": "⟵", "↔": "⟷"}[b.c])
    return [UnderOver(b, under, over)]


def _e_munder(e):
    a, b = _children(e)
    return _limits(a, _arg(b), None)


def _e_mover(e):
    a, b = _children(e)
    return _limits(a, None, _arg(b))


def _e_munderover(e):
    a, b, c = _children(e)
    return _limits(a, _arg(b), _arg(c))


def _e_menclose(e):
    body, how = Row(_row(_children(e))), e.get("notation", "")
    up, down = "updiagonal" in how, "downdiagonal" in how
    if "strike" in how:
        return [Strike(body, "x" if up and down else "up" if up else "down" if down else "h")]
    return [Box(body)] if "box" in how else body.items


def _e_mtable(e):
    rows, aligns = [], []
    for tr in _children(e):
        cells = _children(tr)
        rows.append([_arg(td) for td in cells])
        columns = (tr.get("columnalign") or e.get("columnalign") or "center").split()
        aligns.append([(td.get("columnalign") or columns[min(i, len(columns) - 1)])[0]
                       for i, td in enumerate(cells)])
    if not rows:
        return []
    if max(map(len, rows)) == 1:
        return [Stack([r[0] if r else Row() for r in rows], aligns[0][0] if aligns[0] else "c")]
    if all(a == ["r", "l"] for a in aligns) and all(
            not r[1].items or isinstance(r[1].items[0], Ch) and r[1].items[0].c in RELATIONS
            for r in rows):
        return [Stack([Row(r[0].items + r[1].items) for r in rows], "=")]
    first = aligns[0][0]
    return [Matrix(rows, first if all(a == first for r in aligns for a in r) else "c")]


def _e_mphantom(e):
    return []


def _e_annotation(e):
    return []


def from_mathml(source):
    """MathML text -> equation tree."""
    if "<!ENTITY" in source:
        raise ValueError
    source = re.sub(r"<\?xml[^>]*\?>|<!DOCTYPE[^>]*>", "", source)
    source = re.sub(r"&(?!amp;|lt;|gt;|quot;|apos;|#)(\w+;)",
                    lambda m: html.unescape(m.group(0)), source)
    return Row(_row([ET.fromstring(source.strip())]))
