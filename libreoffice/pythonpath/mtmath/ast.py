"""Equation tree shared by every reader and writer.

Readers: mtef (MathType), latex, mathml.  Writers: mtef, latex, starmath.
"""


class Node:
    _fields = ()

    def __init__(self, *args, **kw):
        for name, value in zip(self._fields, args):
            setattr(self, name, value)
        for name in self._fields[len(args):]:
            setattr(self, name, kw.pop(name, None))
        if kw or len(args) > len(self._fields):
            raise TypeError("bad arguments for " + type(self).__name__)

    def __eq__(self, other):
        return type(self) is type(other) and all(
            getattr(self, f) == getattr(other, f) for f in self._fields)

    def __repr__(self):
        return "%s(%s)" % (type(self).__name__, ", ".join(
            repr(getattr(self, f)) for f in self._fields))


def signs(tree):
    """How many characters and other single signs an equation has."""
    count, todo = 0, [tree]
    while todo:
        n = todo.pop()
        if isinstance(n, (list, tuple)):
            todo += n
        elif isinstance(n, Text):
            count += len(n.s)
        elif isinstance(n, Node):
            count += not isinstance(n, (Row, Matrix))
            todo += [getattr(n, f) for f in n._fields]
    return count


class Row(Node):
    """Horizontal sequence."""
    _fields = ("items",)

    def __init__(self, items=()):
        self.items = list(items)

    def __bool__(self):
        return bool(self.items)


class Ch(Node):
    """One character.  style: '' automatic, 'up' upright, 'b' bold upright,
    'bi' bold italic, 'it' italic."""
    _fields = ("c", "style")

    def __init__(self, c, style=""):
        self.c, self.style = c, style


class Text(Node):
    """Upright run.  kind: 'text' or 'func' (sin, log, lim ...)."""
    _fields = ("s", "kind", "bold")

    def __init__(self, s, kind="text", bold=False):
        self.s, self.kind, self.bold = s, kind, bold


class Space(Node):
    """width in 1/18 em (negative widths are ignored by writers)."""
    _fields = ("width",)


class Script(Node):
    """sub / sup around base.  pre: scripts stand left of the base."""
    _fields = ("base", "sub", "sup", "pre")

    def __init__(self, base, sub=None, sup=None, pre=False):
        self.base, self.sub, self.sup, self.pre = base, sub, sup, pre


class Frac(Node):
    """kind: '' normal, 'small', 'slash', 'binom' (no bar)."""
    _fields = ("num", "den", "kind")

    def __init__(self, num, den, kind=""):
        self.num, self.den, self.kind = num, den, kind


class Root(Node):
    _fields = ("body", "index")


class Fence(Node):
    """Growing brackets; left/right are characters or ''."""
    _fields = ("left", "right", "body")


class Mid(Node):
    """Growing vertical bar inside a Fence."""
    _fields = ()


class BigOp(Node):
    """Sum, integral ...  limits: True puts them above and below."""
    _fields = ("op", "sub", "sup", "body", "limits")


class UnderOver(Node):
    """Anything with material centred under / over it (lim, long arrows)."""
    _fields = ("base", "under", "over")


class Accent(Node):
    """kind is a key of ACCENTS; under: placed below."""
    _fields = ("base", "kind", "under")

    def __init__(self, base, kind, under=False):
        self.base, self.kind, self.under = base, kind, under


class Brace(Node):
    """Horizontal brace (square: bracket) with a note; top: above."""
    _fields = ("body", "note", "top", "square")

    def __init__(self, body, note, top, square=False):
        self.body, self.note, self.top, self.square = body, note, top, square


class Stack(Node):
    """Lines on top of each other.  align: l c r, or '=' (relations)."""
    _fields = ("rows", "align")


class Matrix(Node):
    _fields = ("rows", "align")


class Strike(Node):
    """kind: 'h', 'up', 'down', 'x'."""
    _fields = ("body", "kind")


class Box(Node):
    _fields = ("body",)


class Color(Node):
    """colour is RRGGBB."""
    _fields = ("body", "colour")


class LongDiv(Node):
    _fields = ("body", "quotient")


def simplify(node):
    """Unwrap a Row that holds exactly one item."""
    while isinstance(node, Row) and len(node.items) == 1:
        node = node.items[0]
    return node


def as_row(node):
    if node is None:
        return Row()
    return node if isinstance(node, Row) else Row([node])


def coloured(tree, colour):
    return Row([Color(as_row(tree), colour)])


def uncoloured(tree):
    """Without the colour given to the whole equation."""
    while isinstance(tree, Row) and len(tree.items) == 1 and isinstance(tree.items[0], Color):
        tree = tree.items[0].body
    return tree
