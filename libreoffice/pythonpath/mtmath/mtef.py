"""MathType equation data (MTEF version 5): reader and writer.

Written from the published MTEF 5 description (MathType 4 and later).
A MathType OLE object holds a stream "Equation Native": 28 header bytes,
then the MTEF bytes.
"""
import struct
import unicodedata

from .ast import *  # noqa: F401,F403
from .ast import as_row, simplify
from .cfb import CfbError, CompoundFile, build_compound
from .chars import (ACCENTS, ALPHA_PUA, FUNCTIONS, GREEK_LC, GREEK_UC, MTEXTRA, PRIVATE,
                    RELATIONS, SPACES, SYMBOL, SYMBOL_DECODE, MAX_OPERANDS)
from .errors import MtefError, UnsupportedVersion

STREAM = "Equation Native"
CLSID = bytes.fromhex("03ce020000000000c000000000000046")
MAX_DEPTH = 60


# --------------------------------------------------------------- reader

_EMB_OVER = {v[0]: k for k, v in ACCENTS.items() if v[0]}
_EMB_UNDER = {v[1]: k for k, v in ACCENTS.items() if v[1]}
_PRIMES = {5: "′", 6: "″", 18: "‴"}
_STRIKES = {10: "up", 16: "h", 21: "x", 22: "up", 23: "down"}
_BIGOPS = {16: "∑", 17: "∏", 18: "∐", 19: "⋃", 20: "⋂"}
_FENCES = {0: "⟨⟩", 1: "()", 2: "{}", 3: "[]", 4: "||", 5: "‖‖", 6: "⌊⌋", 7: "⌈⌉", 8: "⟦⟧"}
_ALIGN = {1: "l", 2: "c", 3: "r", 4: "=", 5: "r"}


class _Null(Row):
    """A slot MathType marks as absent."""


class _Reader:
    def __init__(self, data):
        self.d, self.p = data, 0
        self.fonts, self.styles, self.colours = [], [], []

    # -- primitives
    def u8(self):
        if self.p >= len(self.d):
            raise MtefError("unexpected end of data")
        self.p += 1
        return self.d[self.p - 1]

    def u16(self):
        return self.u8() | self.u8() << 8

    def uint(self):
        b = self.u8()
        return self.u16() if b == 255 else b

    def sint(self):
        b = self.u8()
        return self.u16() - 32768 if b == 255 else b - 128

    def cstr(self):
        end = self.d.find(b"\0", self.p)
        if end < 0:
            raise MtefError("unterminated string")
        s = self.d[self.p:end].decode("latin-1")
        self.p = end + 1
        return s

    def nudge(self, options):
        if options & 8:
            if (self.u8(), self.u8()) == (128, 128):
                self.p += 4

    def dimensions(self):
        count, half = self.u8(), None
        for _ in range(count):
            first = True
            while True:
                if half is None:
                    b = self.u8()
                    nib, half = b >> 4, b & 15
                else:
                    nib, half = half, None
                if nib == 15 and not first:
                    break
                first = False

    # -- records
    def equation(self):
        version = self.u8()
        if version != 5:
            raise UnsupportedVersion("MathType format version %d" % version)
        self.p += 4
        self.cstr()
        self.u8()
        items = [self.assemble([(t, o)]) for t, o in self.objects(0) if t < 6]
        return simplify(Row(items)) if len(items) == 1 else Row(items)

    def objects(self, depth):
        """Records up to END, as (type, node); definitions are absorbed."""
        if depth > MAX_DEPTH:
            raise MtefError("nested too deeply")
        out = []
        while True:
            if depth == 0 and self.p >= len(self.d):
                return out          # some writers drop the final END
            t = self.u8()
            if t == 0:
                return out
            if t == 1:
                out.append((1, self.line(depth)))
            elif t == 2:
                out.append((2, self.char(depth)))
            elif t == 3:
                out.append((3, self.template(depth)))
            elif t == 4:
                out.append((4, self.pile(depth)))
            elif t == 5:
                out.append((5, self.matrix(depth)))
            elif t == 6:
                self.nudge(self.u8())
                out.append((6, self.u8()))
            elif t == 7:
                self.ruler()
            elif t == 8:
                font = self.uint()
                self.styles.append((font, self.u8()))
            elif t == 9:
                b = self.u8()
                self.p += {101: 2, 100: 3}.get(b, 1)
            elif 10 <= t <= 14:
                pass
            elif t == 15:
                i = self.uint()
                out.append((15, self.colours[i - 1] if 0 < i <= len(self.colours) else None))
            elif t == 16:
                o = self.u8()
                v = [min(self.u16() / 1000.0, 1.0) for _ in range(4 if o & 1 else 3)]
                if o & 1:               # CMYK
                    v = [(1 - x) * (1 - v[3]) for x in v[:3]]
                self.colours.append("%02X%02X%02X" % tuple(round(x * 255) for x in v))
                if o & 4:
                    self.cstr()
            elif t == 17:
                self.uint()
                self.fonts.append(self.cstr())
            elif t == 18:
                self.u8()
                self.dimensions()
                self.dimensions()
                for _ in range(self.u8()):
                    if self.uint():
                        self.u8()
            elif t == 19:
                self.cstr()
            elif t >= 100:
                n = self.uint()
                self.p += n
            else:
                raise MtefError("unknown record %d" % t)

    def ruler(self):
        self.p += 3 * self.u8()

    def line(self, depth):
        o = self.u8()
        self.nudge(o)
        if o & 4:
            self.u16()
        if o & 2:
            if self.u8() != 7:
                raise MtefError("ruler expected")
            self.ruler()
        if o & 1:
            return _Null()
        return self.assemble(self.objects(depth + 1))

    def pile(self, depth):
        o = self.u8()
        self.nudge(o)
        align = _ALIGN.get(self.u8(), "l")
        self.u8()
        if o & 2:
            if self.u8() != 7:
                raise MtefError("ruler expected")
            self.ruler()
        rows = [as_row(n) for t, n in self.objects(depth + 1) if t != 15]
        return rows[0] if len(rows) == 1 else Stack(rows, align)

    def matrix(self, depth):
        self.nudge(self.u8())
        self.u8()
        align = _ALIGN.get(self.u8(), "c")
        self.u8()
        rows, cols = self.u8(), self.u8()
        self.p += (2 * (rows + 1) + 7) // 8 + (2 * (cols + 1) + 7) // 8
        cells = [as_row(n) for t, n in self.objects(depth + 1) if t in (1, 4)]
        if not cols or len(cells) != rows * cols:
            raise MtefError("matrix size does not match its contents")
        return Matrix([cells[i:i + cols] for i in range(0, len(cells), cols)],
                      "c" if align == "=" else align)

    def char(self, depth):
        o = self.u8()
        self.nudge(o)
        face = self.sint()
        code = None if o & 32 else self.u16()
        pos = self.u8() if o & 4 else self.u16() if o & 16 else None
        if code is None:
            symbol = face in (4, 5, 6)
            c = SYMBOL_DECODE.get(pos) if symbol else None
            code = ord(c) if c else (pos or 63)
        embells = [e for t, e in self.objects(depth + 1) if t == 6] if o & 1 else []
        bold = italic = False
        if face < 0 and -face <= len(self.styles):
            style = self.styles[-face - 1][1]
            bold, italic = bool(style & 1), bool(style & 2)
        return _RawChar(code, face, bool(o & 2), embells, bold, italic)

    # -- from flat records to a tree
    def assemble(self, objs):
        items = []
        pre = None              # scripts waiting for the item to their right

        def push(node):
            nonlocal pre
            if pre is not None and not isinstance(node, Space):
                node = Script(node, pre.sub, pre.sup, True)
                pre = None
            items.append(node)

        colour, start = None, 0
        for t, n in objs + [(15, None)]:
            if t == 15:
                if colour and len(items) > start:
                    items[start:] = [Color(Row(items[start:]), colour)]
                colour, start = None if n == "000000" else n, len(items)
            elif t == 2:
                self.push_char(items, push, n)
            elif t == 6:
                continue        # belongs to a character
            elif isinstance(n, Script) and n.base is None:
                if n.pre:
                    pre = n
                else:
                    attach(items, n.sub, n.sup)
            elif isinstance(n, Row):
                for i in n.items:
                    push(i)
            else:
                push(n)
        if pre is not None:
            items.append(Script(Row(), pre.sub, pre.sup, True))
        return Row(items)

    def push_char(self, items, push, r):
        last = items[-1] if items else None
        if r.code in SPACES and r.face != 1:
            if SPACES[r.code]:
                push(Space(SPACES[r.code]))
            return
        c = r.text()
        if r.face in (1, 12) or (r.face < 0 and not r.italic and c.isalpha() and c.isascii()):
            if c == "\xa0":
                c = " "
            if c in GREEK_LC + GREEK_UC:
                push(r.embellish(Ch(c, "b" if r.bold else "up")))
                return
            if isinstance(last, Text) and last.kind == "text" and last.bold == r.bold \
                    and not r.embells:
                last.s += c
                return
            push(r.embellish(Text(c, "text", r.bold)))
            return
        if r.face == 2 and c.isalpha():
            if isinstance(last, Text) and last.kind == "func" and not r.start and not r.embells:
                last.s += c
                return
            push(r.embellish(Text(c, "func")))
            return
        if c.isdigit() and c.isascii() and not r.embells and r.face != 7 and not r.bold:
            push_digit(items, push, c)
            return
        style = ""
        if r.face == 7 or (r.bold and not r.italic):
            style = "b"
        elif r.bold:
            style = "bi"
        push(r.embellish(Ch(c, style)))

    def template(self, depth):
        o = self.u8()
        self.nudge(o)
        sel, var = self.u8(), self.u8()
        if var & 0x80:
            var = (var & 0x7F) | self.u8() << 8
        self.u8()
        objs = self.objects(depth + 1)
        slots = [as_row(n) for t, n in objs if t in (1, 4)]
        chars = [n for t, n in objs if t == 2]

        def slot(i):
            return slots[i] if i < len(slots) else _Null()

        def opt(i):
            s = slot(i)
            return None if isinstance(s, _Null) else s

        if sel <= 8:
            l, r = _FENCES[sel]
            return Fence(l if var & 1 else "", r if var & 2 else "", slot(0))
        if sel == 9:
            return Fence("()[]"[var & 3], "()[]"[var >> 4 & 3], slot(0))
        if sel == 10:
            return Root(slot(0), opt(1) if var & 1 else None)
        if sel == 11:
            return Frac(slot(0), slot(1), "slash" if var & 2 else "small" if var & 1 else "")
        if sel in (12, 13):
            return Accent(slot(0), "dbar" if var & 1 else "bar", sel == 12)
        if sel == 14:
            if var & 1:
                arrow = "⇄"
            elif var & 2:
                arrow = "⇌"
            else:
                arrow = {0x10: "⟵", 0x20: "⟶"}.get(var & 0x30, "⟷")
            return UnderOver(Ch(arrow), opt(1), opt(0))
        if 15 <= sel <= 22:
            if sel == 15:
                n = min(var & 3 or 1, 3) - 1
                loop = var >> 2 & 3
                op = "∫∬∭"[n] if not loop else "∮∯∰"[n] if loop == 1 or n else \
                    "∲" if loop == 2 else "∳"
            elif sel in _BIGOPS:
                op = _BIGOPS[sel]
            else:
                op = chars[0].text() if chars else ""
                if not op and len(slots) > 3:
                    s = simplify(slots[3])
                    op = getattr(s, "c", "")
                op = op or "∑"
            return BigOp(op, opt(1) if var & 0x10 else None, opt(2) if var & 0x20 else None,
                         slot(0), bool(var & 0x40))
        if sel == 23:
            return UnderOver(simplify(slot(0)), opt(1), opt(2))
        if sel in (24, 25):
            return Brace(slot(0), slot(1), bool(var & 1), sel == 25)
        if sel == 26:
            return LongDiv(slot(0), opt(1) if var & 1 else None)
        if sel in (27, 28, 29):
            return Script(None, opt(0) if sel != 28 else None, opt(1) if sel != 27 else None,
                          bool(var & 1))
        if sel == 30:
            left, right = slot(0), slot(1)
            if var & 3 == 3:
                return Fence("⟨", "⟩", Row(left.items + [Mid()] + right.items))
            return Fence("⟨", "|", left) if var & 1 else Fence("|", "⟩", right)
        if sel == 31:
            left, right, harpoon = var & 1, var & 2, var & 8
            kind = "lrvec" if left and right else "lvec" if left else "vec"
            if harpoon:
                kind = "lharpoon" if left else "harpoon"
            return Accent(slot(0), kind, bool(var & 4))
        if 32 <= sel <= 35:
            return Accent(slot(0), ("tilde", "hat", "arc", "joint")[sel - 32])
        if sel == 36:
            kind = "h" if var & 1 else {6: "x", 4: "down"}.get(var & 6, "up")
            return Strike(slot(0), kind)
        if sel == 37:
            return Box(slot(0))
        raise MtefError("unknown template %d" % sel)


class _RawChar:
    def __init__(self, code, face, start, embells, bold, italic):
        self.code, self.face, self.start, self.embells = code, face, start, embells
        self.bold, self.italic = bold, italic

    def text(self):
        c = PRIVATE.get(self.code)
        if c is None:
            c = "\ufffd" if 0xE000 <= self.code < 0xF900 or 0xD800 <= self.code < 0xE000 \
                or self.code < 32 else chr(self.code)
        return {"-": "−", "'": "′"}.get(c, c) if self.face != 1 else c

    def embellish(self, node):
        primes = ""
        for e in self.embells:
            if e in _PRIMES:
                primes += _PRIMES[e]
            elif e == 7:
                node = Script(node, None, Row([Ch("‵")]), True)
            elif e in _STRIKES:
                if e == 10 and isinstance(node, Ch):
                    joined = unicodedata.normalize("NFC", node.c + "\u0338")
                    if len(joined) == 1:
                        node = Ch(joined, node.style)
                        continue
                node = Strike(node, _STRIKES[e])
            elif e in _EMB_OVER:
                node = Accent(node, _EMB_OVER[e])
            elif e in _EMB_UNDER:
                node = Accent(node, _EMB_UNDER[e], True)
        return Script(node, None, Row([Ch(p) for p in primes])) if primes else node


def push_digit(items, push, c):
    """Collect digits (and an inner '.' or ',') into one number."""
    last = items[-1] if items else None
    if isinstance(last, Text) and last.kind == "num":
        last.s += c
    elif (isinstance(last, Ch) and last.c in ".," and not last.style and len(items) > 1
          and isinstance(items[-2], Text) and items[-2].kind == "num"):
        items.pop()
        items[-1].s += last.c + c
    else:
        push(Text(c, "num"))


def attach(items, sub, sup):
    """Hang scripts on the last item, merging with scripts already there."""
    if not items or isinstance(items[-1], Space):
        items.append(Script(Row(), sub, sup))
        return
    last = items.pop()
    if isinstance(last, Script) and not last.pre:
        primes = last.sup is not None and is_primes(last.sup)
        if (last.sub is None or sub is None) and (last.sup is None or sup is None or primes):
            if sup is not None and last.sup is not None:
                sup = Row(last.sup.items + as_row(sup).items)
            items.append(Script(last.base, last.sub if sub is None else sub,
                                last.sup if sup is None else sup))
            return
    items.append(Script(last, sub, sup))


def is_primes(row):
    return bool(row.items) and all(isinstance(i, Ch) and i.c in "′″‴" for i in row.items)


MAX_BYTES = 2 << 20         # of one equation; the largest that MAX_SIGNS allows has far fewer


def parse_mtef(data):
    """MTEF bytes -> equation tree."""
    if len(data) > MAX_BYTES:
        raise MtefError("the equation is too large")
    return _Reader(bytes(data)).equation()


def parse_ole(data):
    """MathType OLE object (compound file) -> equation tree."""
    return parse_mtef(native_mtef(data))


def native_mtef(data):
    try:
        native = CompoundFile(data).read(STREAM)
    except KeyError:
        raise MtefError("no equation data in this object")
    except (CfbError, struct.error) as e:
        raise MtefError(str(e))
    if len(native) < 29:
        raise MtefError("equation data too short")
    return native[struct.unpack_from("<H", native)[0]:]


# --------------------------------------------------------------- writer

def _open(n):
    """A slot that still has to be filled in: MathType shows its own box there."""
    n = as_row(n)
    return Row([]) if len(n.items) == 1 and isinstance(n.items[0], Ch) and n.items[0].c == "□" else n


_SIZES = ("2:%s", "4:58", "4:42", "4:150", "4:100", "4:75", "4:150", "2:1")
_SPACINGS = ("4:150 4:150 4:100 4:45 4:25 4:8 4:25 4:100 4:100 4:35 4:100 4:8 4:5 4:2.5 4:8 4:8 4:100 4:100 4:0 4:8 4:17 4:8 "
             "4:100 4:12.5 4:45 4:5 4:5 4:5 4:5 4:10").split()
_STYLES = ((1, 0), (1, 0), (1, 2), (2, 2), (2, 0), (2, 0), (1, 1), (1, 0), (3, 0), (1, 0),
           (4, 0), (0, 0))
_BOLD_ITALIC = 1        # index of the only FONT_STYLE_DEF record we write


def _dimensions(values):
    nibbles = []
    for v in values:
        unit, text = v.split(":")
        nibbles += [int(unit)] + ["0123456789.".index(c) for c in text] + [15]
    if len(nibbles) % 2:
        nibbles.append(0)
    return bytes([len(values)]) + bytes(
        a << 4 | b for a, b in zip(nibbles[::2], nibbles[1::2]))


def _preamble(inline, size):
    out = bytearray(b"\x05\x01\x00\x04\x00DSMT4\0")
    out.append(1 if inline else 0)
    out += b"\x13WinAllBasicCodePages\0"
    for enc, name in ((5, "Times New Roman"), (3, "Symbol"), (5, "Courier New"),
                      (4, "MT Extra")):
        out += bytes([17, enc]) + name.encode() + b"\0"
    out += b"\x12\x00" + _dimensions([_SIZES[0] % size] + list(_SIZES[1:])) + _dimensions(_SPACINGS)
    out.append(len(_STYLES))
    for font, style in _STYLES:
        out += bytes([font, style]) if font else b"\0"
    return out


class _Writer:
    def __init__(self):
        self.out = bytearray()
        self.colours, self.colour = [], "000000"
        self.operands = 0
        self.level = 0          # 0 full, 1 subscript, 2 sub-subscript

    # -- characters
    def raw_char(self, face, code, pos=None, embells=(), start=False):
        options = (4 if pos is not None else 0) | (1 if embells else 0) | (2 if start else 0)
        self.out += bytes([2, options, face + 128]) + struct.pack("<H", code)
        if pos is not None:
            self.out.append(pos)
        if embells:
            for e in embells:
                self.out += bytes([6, 0, e])
            self.out.append(0)

    def ch(self, node, embells=()):
        c, style = node.c, node.style
        if len(c) != 1:
            for x in c:
                self.ch(Ch(x, style), embells)
            return
        if c == "-":
            c = "−"
        code = ALPHA_PUA.get(c, ord(c)) if ord(c) > 0xFFFF else ord(c)
        if code > 0xFFFF:
            code = 0xF0C0 + code - 0x1D7D8 if 0x1D7D8 <= code <= 0x1D7E1 else 0xFFFD
        code = {"⟨": 0x2329, "⟩": 0x232A}.get(c, code)
        if style == "bi":
            if not self.bold_italic:
                self.out += bytes([8, 1, 3])
                self.bold_italic = True
            face, pos = -_BOLD_ITALIC, None
        elif style == "b":
            face, pos = 7, None
        elif c.isdigit():
            face, pos = 8, None
        elif style == "up" and c.isalpha() and c.isascii():
            face, pos = 1, None
        elif c in GREEK_LC:
            face, pos = 4, SYMBOL.get(c)
        elif c in GREEK_UC:
            face, pos = 5, SYMBOL.get(c)
        elif c.isalpha() and ord(c) < 0x250:
            face, pos = 3, None
        elif c in ".,;:!?'()[]{}/%&@#$\"":
            face, pos = 2, None
        elif c in MTEXTRA:
            face, pos = 11, MTEXTRA[c]
        else:
            face, pos = 6, SYMBOL.get(c)
        self.raw_char(face, code, pos, embells)

    bold_italic = False

    def text(self, node):
        face = {"func": 2, "num": 8}.get(node.kind, 7 if node.bold else 1)
        for i, c in enumerate(node.s):
            f = 2 if node.kind == "num" and not c.isdigit() else face
            code = ord(c)
            if code > 0xFFFF:
                code = 0xFFFD
            self.raw_char(f, code, None, (), node.kind == "func" and i == 0)

    # -- structure
    def line(self, content):
        if content is None:
            self.out += b"\x01\x01"
            return
        node = simplify(content)
        self.out += b"\x01\x00"
        if isinstance(node, Stack):
            self.pile(node)
        else:
            self.row(as_row(content))
        self.out.append(0)

    def lines(self, contents, level_up=False):
        """Slots; level_up writes them one script size smaller."""
        old = self.level
        if level_up:
            self.level = min(old + 1, 2)
            self.out.append(10 + self.level)
        for c in contents:
            self.line(c)
        self.level = old

    def restore(self):
        self.out.append(10 + self.level)

    def template(self, selector, variation=0, options=0):
        self.out += bytes([3, 0, selector])
        if variation > 0x7F:
            self.out += bytes([variation & 0x7F | 0x80, variation >> 8])
        else:
            self.out.append(variation)
        self.out.append(options)

    def end(self):
        self.out.append(0)

    def row(self, row):
        items = list(row.items)
        i = 0
        while i < len(items):
            n = items[i]
            i += 1
            if isinstance(n, BigOp) and n.body is None:
                # MathType keeps the summand inside the operator template.
                j = i
                while j < len(items) and not (isinstance(items[j], Ch)
                                              and items[j].c in RELATIONS | set(",;)]}")):
                    j += 1
                if self.operands >= MAX_OPERANDS:
                    j = i
                self.operands += 1
                self.node(BigOp(n.op, n.sub, n.sup, Row(items[i:j]), n.limits))
                self.operands -= 1
                i = j
                continue
            self.node(n)

    def node(self, n):
        method = getattr(self, "n_" + type(n).__name__.lower(), None)
        if method is None:
            raise MtefError("cannot write " + type(n).__name__)
        method(n)

    def n_row(self, n):
        self.row(n)

    def n_ch(self, n):
        self.ch(n)

    def n_text(self, n):
        self.text(n)

    def n_space(self, n):
        w = n.width or 0
        while w >= 18:
            self.raw_char(24, 0xEF05)
            w -= 18
        if w >= 5:
            self.raw_char(24, 0xEF04)
        elif w >= 2:
            self.raw_char(24, 0xEF02)
        elif w == 1:
            self.raw_char(24, 0xEF08)

    def n_script(self, n):
        sub, sup = n.sub, n.sup
        if not n.pre:
            base = simplify(n.base)
            primes = 0
            if sup is not None and isinstance(base, (Ch, Accent)):
                items = as_row(sup).items
                while primes < len(items) and is_primes(Row(items[primes:primes + 1])):
                    primes += 1
                count = sum("′″‴".index(i.c) + 1 for i in items[:primes])
                embells = self.embellishments(base)
                if primes and count <= 3 and embells is not None:
                    self.ch(embells[0], embells[1] + [{1: 5, 2: 6, 3: 18}[count]])
                    sup = Row(items[primes:]) if items[primes:] else None
                    if sub is None and sup is None:
                        return
                else:
                    self.node(base)
            else:
                self.node(base)
        if sub is not None and sup is not None:
            sel = 29
        else:
            sel = 27 if sup is None else 28
        self.template(sel, 1 if n.pre else 0)
        self.lines([sub, sup], True)
        self.end()
        self.restore()
        if n.pre:
            self.node(n.base)

    @staticmethod
    def embellishments(n):
        """(Ch, [codes]) when n can be written as one embellished character."""
        codes = []
        while isinstance(n, Accent):
            code = ACCENTS[n.kind][1 if n.under else 0]
            if code is None:
                return None
            codes.insert(0, code)
            n = simplify(n.base)
        return (n, codes) if isinstance(n, Ch) and len(n.c) == 1 else None

    def n_accent(self, n):
        plain = self.embellishments(n)
        if plain:
            self.ch(*plain)
            return
        kind, body = n.kind, n.base
        if kind in ("bar", "dbar"):
            self.template(12 if n.under else 13, kind == "dbar")
            char = None
        elif kind in ("vec", "lvec", "lrvec", "harpoon", "lharpoon"):
            var = {"vec": 2, "lvec": 1, "lrvec": 3, "harpoon": 10, "lharpoon": 9}[kind]
            char = {"vec": 0x20D7, "lvec": 0x20D6, "lrvec": 0x20E1, "harpoon": 0x20D1,
                    "lharpoon": 0x20D0}[kind]
            self.template(31, var | (4 if n.under else 0))
        elif kind in ("tilde", "hat", "arc", "joint") and not n.under:
            self.template({"tilde": 32, "hat": 33, "arc": 34, "joint": 35}[kind])
            char = {"tilde": 0x303, "hat": 0x302, "arc": 0x2322, "joint": 0xEE0D}[kind]
        else:                   # no such template: put the mark in a limit slot
            mark = {"check": "ˇ", "breve": "˘", "acute": "´", "grave": "`", "ring": "˚",
                    "dot": "˙", "ddot": "¨", "dddot": "⃛", "ddddot": "⃜", "smile": "⌣",
                    "tilde": "~", "hat": "^", "arc": "⌢", "joint": "¯"}[kind]
            mark = Row([Ch(mark)])
            self.n_underover(UnderOver(body, mark if n.under else None,
                                       None if n.under else mark))
            return
        self.lines([body])
        if char:
            self.raw_char(22, char)
        self.end()

    def n_frac(self, n):
        if n.kind == "binom":
            self.n_fence(Fence("(", ")", Stack([as_row(n.num), as_row(n.den)], "c")))
            return
        self.template(11, {"small": 1, "slash": 2}.get(n.kind, 0))
        self.lines([_open(n.num), _open(n.den)], n.kind == "small")
        self.end()
        self.restore()

    def n_root(self, n):
        self.template(10, 0 if n.index is None else 1)
        self.lines([_open(n.body)])
        self.lines([n.index], True)
        self.end()
        self.restore()

    _LEFT = {"|": 0xEC07, "‖": 0xEC09, "⌊": 0xF8F0, "⌈": 0xF8EE, "⟨": 0x2329, "⟦": 0x301A}
    _RIGHT = {"|": 0xEC08, "‖": 0xEC0A, "⌋": 0xF8FB, "⌉": 0xF8F9, "⟩": 0x232A, "⟧": 0x301B}

    def n_fence(self, n):
        l, r = n.left, n.right
        items = as_row(n.body).items
        mids = [i for i, x in enumerate(items) if isinstance(x, Mid)]
        if len(mids) == 1 and (l, r) == ("⟨", "⟩"):
            self.template(30, 3)
            self.lines([Row(items[:mids[0]]), Row(items[mids[0] + 1:])])
            for c in (0x2329, 0xEC07, 0x232A):
                self.raw_char(22, c)
            self.end()
            return
        body = Row([Ch("|") if isinstance(x, Mid) else x for x in items])
        for sel, pair in _FENCES.items():
            if (l or pair[0]) == pair[0] and (r or pair[1]) == pair[1] and (l or r):
                self.template(sel, (1 if l else 0) | (2 if r else 0))
                self.fence_body(body, l, r)
                return
        if l in tuple("()[]") and r in tuple("()[]"):
            self.template(9, "()[]".index(l) | "()[]".index(r) << 4)
            self.fence_body(body, l, r)
        elif not l and not r:
            self.row(body)
        elif (l, r) == ("⟨", "|") or (l, r) == ("|", "⟩"):
            self.template(30, 1 if l == "⟨" else 2)
            self.lines([body, None] if l == "⟨" else [None, body])
            self.raw_char(22, self._LEFT[l])
            self.raw_char(22, 0xEC07 if r == "|" else 0x232A)
            self.end()
        elif not (l and r):     # a lone bracket facing the other way
            (self.ch(Ch(l)), self.row(body)) if l else (self.row(body), self.ch(Ch(r)))
        else:                   # mixed pair: nest two one-sided fences
            self.n_fence(Fence(l, "", Row([Fence("", r, body)])))

    def fence_body(self, body, l, r):
        self.lines([body])
        if l:
            self.raw_char(22, self._LEFT.get(l, ord(l)))
        if r:
            self.raw_char(22, self._RIGHT.get(r, ord(r)))
        self.end()

    def n_mid(self, n):
        self.ch(Ch("|"))

    def n_bigop(self, n):
        var = (0x10 if n.sub is not None else 0) | (0x20 if n.sup is not None else 0) \
            | (0x40 if n.limits else 0)
        chars, custom = [], None
        if n.op in "∫∬∭∮∯∰∲∳":
            sel = 15
            count = {"∬": 2, "∯": 2, "∭": 3, "∰": 3}.get(n.op, 1)
            var |= count
            if n.op in "∮∯∰":
                var |= 4
                chars.append((11, 0xEE10 + count, 208 + count))
            elif n.op in "∲∳":
                var |= 8 if n.op == "∲" else 12
                chars.append((11, 0xEE01, 106) if n.op == "∲" else (11, 0xEE00, 105))
            chars += [(6, 0x222B, 242)] * count
        elif n.op in "∑∏":
            sel = 16 if n.op == "∑" else 17
            chars = [(6, ord(n.op), SYMBOL[n.op])]
        elif n.op in "∐⋃⋂∪∩":
            sel = {"∐": 18, "⋃": 19, "∪": 19}.get(n.op, 20)
            c = {"⋃": "∪", "⋂": "∩"}.get(n.op, n.op)
            chars = [(11, ord(c), MTEXTRA[c])]
        else:
            sel, custom = (22 if n.limits else 21), Row([Ch(n.op)])
        self.template(sel, var)
        self.lines([as_row(n.body)])
        self.lines([n.sub, n.sup], True)
        self.out.append(13 if self.level == 0 else 14)
        if custom:
            self.line(custom)
        for c in chars:
            self.raw_char(*c)
        self.end()
        self.restore()

    _ARROWS = {"⟵": (0x10, 0x2190), "←": (0x10, 0x2190), "⟶": (0x20, 0x2192),
               "→": (0x20, 0x2192), "⟷": (0x30, 0x2194), "↔": (0x30, 0x2194),
               "⇄": (1, 0x2192, 0x2190), "⇌": (2, 0x21C0, 0x21BD)}

    def n_underover(self, n):
        base = simplify(n.base)
        if isinstance(base, Ch) and base.c in self._ARROWS:
            var, *chars = self._ARROWS[base.c]
            self.template(14, var | (4 if n.over is not None else 0)
                          | (8 if n.under is not None else 0))
            self.lines([n.over, n.under], True)
            self.restore()
            for c in chars:
                self.raw_char(22, c)
        else:
            self.template(23, (0x10 if n.under is not None else 0)
                          | (0x20 if n.over is not None else 0))
            self.lines([n.base])
            self.lines([n.under, n.over], True)
        self.end()
        self.restore()

    def n_brace(self, n):
        self.template(25 if n.square else 24, 1 if n.top else 0)
        self.lines([n.body])
        self.lines([n.note], True)
        self.restore()
        self.raw_char(22, ((0xEC0C, 0xEC0D) if n.square else (0xFE38, 0xFE37))[bool(n.top)])
        self.end()
        self.restore()

    def pile(self, n):
        self.out += bytes([4, 0, {"l": 1, "c": 2, "r": 3, "=": 4}[n.align or "l"], 1])
        for r in n.rows:
            self.line(as_row(r))
        self.end()

    n_stack = pile

    def n_matrix(self, n):
        rows, cols = len(n.rows), max(len(r) for r in n.rows)
        if rows > 255 or cols > 255:
            raise MtefError("matrix too large")
        self.out += bytes([5, 0, 1, {"l": 1, "r": 3}.get(n.align, 2), 1, rows, cols])
        self.out += bytes((2 * (rows + 1) + 7) // 8 + (2 * (cols + 1) + 7) // 8)
        for r in n.rows:
            for i in range(cols):
                self.line(as_row(r[i]) if i < len(r) else Row())
        self.end()

    def n_strike(self, n):
        self.template(36, {"h": 1, "up": 2, "down": 4, "x": 6}[n.kind])
        self.lines([n.body])
        self.end()

    def n_box(self, n):
        self.template(37, 0x1E)
        self.lines([n.body])
        self.end()

    def n_color(self, n):
        for c in ("000000", n.colour):
            if c not in self.colours:
                self.colours.append(c)
                self.out += b"\x10\0" + b"".join(struct.pack("<H", round(
                    int(c[i:i + 2], 16) * 1000 / 255.0)) for i in (0, 2, 4))
        before, self.colour = self.colour, n.colour
        self.out += bytes([15, 1 + self.colours.index(n.colour)])
        self.row(as_row(n.body))
        self.colour = before
        self.out += bytes([15, 1 + self.colours.index(before)])

    def n_longdiv(self, n):
        self.template(26, 0 if n.quotient is None else 1)
        self.lines([n.body, n.quotient])
        self.end()


def write_mtef(tree, inline=True, size=12):
    """Equation tree -> MTEF 5 bytes.  size: of the letters, in points"""
    w = _Writer()
    w.out.append(10)
    node = simplify(tree)
    if isinstance(node, Stack):
        w.pile(node)
    else:
        w.line(as_row(tree))
    w.end()
    return bytes(_preamble(inline, "%g" % size) + w.out)


def write_ole(tree, inline=True, size=12):
    """Equation tree -> MathType OLE object (compound file)."""
    mtef = write_mtef(tree, inline, size)
    native = struct.pack("<HIHI4I", 28, 0x20000, 0, len(mtef), 0, 0, 0, 0) + mtef

    def ansi(s):
        b = s.encode("ascii") + b"\0"
        return struct.pack("<I", len(b)) + b

    comp = (b"\x01\x00\xfe\xff\x03\x0a\x00\x00\xff\xff\xff\xff" + CLSID
            + ansi("MathType Equation") + ansi("MathType EF") + ansi("Equation.DSMT4")
            + struct.pack("<4I", 0x71B239F4, 0, 0, 0))
    return build_compound([
        ("\x01Ole", b"\x01\x00\x00\x02" + bytes(16)),
        ("\x01CompObj", comp),
        ("\x03ObjInfo", b"\x00\x00\x03\x00\x01\x00"),
        (STREAM, native)], CLSID)
