"""The Python modules that work where the Rust library cannot.  python3 tests/test_fallback.py"""
import logging
import os
import struct
import sys
import time
import tracemalloc

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "pythonpath"))
os.environ["BERUMUS_CORE"] = "python"
said = []
handler = logging.Handler()
handler.emit = lambda r: said.append(r.getMessage())
logging.getLogger("berumus").addHandler(handler)
from mtmath import cfb, engine  # noqa: E402
from mtmath.ast import BigOp, Ch, Fence, Matrix, Row, Text  # noqa: E402
from mtmath.errors import LatexError, MtefError  # noqa: E402


def refused(kind, work, *args):
    try:
        work(*args)
    except kind:
        return True
    raise AssertionError("not refused: %r" % (args,))


# It says that it is used, and why.
assert engine.CORE == "python" and engine.WHY and engine.WHY in said[0]

# Whatever is wrong with an equation, there is one kind of error.
for command in (r"\sqrt", r"\hat", r"\mathbf", "{", r"\frac{1}", r"\left("):
    refused(LatexError, engine.from_latex, command * 2000 + "x")
assert engine.to_latex(engine.from_latex(r"\sqrt{" * 60 + "x" + "}" * 60))
for text in ("<math>", "<math><mfrac/></math>", "<math>" + "<mrow>" * 3000 + "</mrow>" * 3000 + "</math>", "x"):
    refused(MtefError, engine.from_mathml, text)
for data in (b"", b"\5", cfb.MAGIC + bytes(600), b"AppsMFCC", b"AppsMFCC\0\0\xff\xff"):
    refused(MtefError, engine.read_equation, data)

# Signs that TeX gives a meaning of their own are read again as the same signs.
for c in "^~#$%&_{}":
    latex = engine.to_latex(Row([Ch(c), Ch("x")]))
    assert engine.from_latex(latex).items[0] == Ch(c), latex
for kind in ("num", "func", "text"):
    latex = engine.to_latex(Row([Text("^^1{\\a", kind)]))
    assert "^^" not in latex and "\\a" not in latex.replace("\\backslash", ""), latex
latex = engine.to_latex(Row([Fence("^", "a", Row([Ch("x")]))]))
assert latex.startswith(r"\left.") and latex.endswith(r"\right."), latex
for write in (engine.to_asciimath, lambda t: engine.to_starmath(t)[0]):
    assert '"1 over x"' in write(Row([Text("1 over x", "num")]))

# Work grows with the equation, not faster.
begun = time.process_time()
deep = Ch("x")
for _ in range(14):
    deep = Row([Matrix([[Row([Ch("a")]), Row([Ch("="), deep])]], "=")])
engine.Picture(deep)
engine.to_asciimath(engine.from_latex("a_{bb" * 24 + "x" + "}" * 24))
engine.from_mathml("<math>" + "<mrow>" * 24 + "<mi>x</mi>" + "<mi>y</mi></mrow>" * 24 + "</math>")
engine.write_mtef(Row([BigOp("∑", None, None, None, True)] * 2000))
refused(MtefError, engine.to_starmath, Row([Matrix([[Row()] * 1000] + [[Row()]] * 1000, "c")]))
n = 1000        # sectors that name each other again and again
head = bytearray(512)
head[:8] = cfb.MAGIC
struct.pack_into("<HHHHH", head, 24, 0x3E, 3, 0xFFFE, 9, 6)
struct.pack_into("<9I", head, 44, 1, 0, 0, 4096, 0xFFFFFFFE, 0, 0, n, 0)
struct.pack_into("<109I", head, 76, *[n - 1] * 109)
body = b"".join(struct.pack("<128I", *[n - 1] * 127, i + 1 if i < n - 2 else 0xFFFFFFFE) for i in range(n - 1))
tracemalloc.start()
refused(MtefError, engine.read_equation, bytes(head) + body + b"\xff" * 512)
assert tracemalloc.get_traced_memory()[1] < 40e6, tracemalloc.get_traced_memory()
tracemalloc.stop()
refused(MtefError, engine.read_equation, b"AppsMFCC\1\0" + struct.pack("<II", 1 << 30, 1 << 30) + b"x\0" + bytes(50))
refused(LatexError, engine.from_latex, "x+" * 20000 + "x")
refused(MtefError, engine.to_mathml, Row([Ch("x")] * 40000))
assert time.process_time() - begun < 4, time.process_time() - begun

# A drawing takes colours only.
svg = engine.Picture(Row([Ch("x")]), colour='0" class="a').svg()
assert "class" not in svg, svg
space = engine.from_mathml('<math><mi>a</mi><mspace width="1e3em"/><mspace width="99999999em"/><mi>b</mi></math>')
assert len(engine.to_starmath(space)[0]) < 1000
refused(MtefError, engine.from_mathml, '<!DOCTYPE math [<!ENTITY a "b">]><math><mi>&a;</mi></math>')
assert engine.to_latex(Row([Matrix([], "c")]))
print("fallback all right")
