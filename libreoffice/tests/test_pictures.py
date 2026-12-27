"""What is read from a picture's title and from a chosen file, without LibreOffice: python3 tests/test_pictures.py"""
import contextlib
import io
import json
import os
import re
import sys
import tempfile
import types

HERE = os.path.dirname(os.path.abspath(__file__))
PATH = os.path.join(HERE, "..", "pythonpath")
sys.path.insert(0, PATH)

# The names of LibreOffice that the module takes in; nothing here calls them.
for name, value in (("uno", None), ("com.sun.star.beans", "PropertyValue"),
                    ("com.sun.star.text.TextContentAnchorType", "AS_CHARACTER"),
                    ("com.sun.star.text.VertOrientation", "NONE")):
    parts = name.split(".")
    for n in range(1, len(parts) + 1):
        sys.modules.setdefault(".".join(parts[:n]), types.ModuleType(".".join(parts[:n])))
    if value:
        setattr(sys.modules[name], value, object)

from mtmath.equations import picture_style  # noqa: E402


def style(title):
    return picture_style(types.SimpleNamespace(Title=title, Description="x"))


assert style("mtmath:word 14 FF0000 inline") == {"look": "word", "size": 14, "colour": "FF0000", "display": False}
usual = {"look": "latex", "size": 12, "colour": "000000", "display": True}
for title in ("mtmath:", "mtmath:other nan red display", "mtmath:latex 1e9 FF00000", "mtmath:latex -3 FF00 x", "mtmath:latex inf"):
    assert style(title) == usual, (title, style(title))

# Every package of the picture reader has one version and the hashes of its files.
lines = open(os.path.join(PATH, "mtmath", "ocr_packages.txt"), encoding="utf-8").read().replace("\\\n", " ").splitlines()
packages = [line for line in lines if line.strip() and not line.startswith("#")]
assert len(packages) > 5
for line in packages:
    assert re.match(r"[a-z0-9-]+==[0-9.]+(post\d+)? ", line) and re.search(r"--hash=sha256:[0-9a-f]{64}(\s|$)", line), line

# The reader's own Python sees neither the packages nor the pip settings of the user, and reports nothing.
from mtmath import ocr  # noqa: E402
with tempfile.TemporaryDirectory() as folder:
    ocr.folder = lambda: os.path.join(folder, "ocr")
    ran = []
    ocr._own_python = lambda cancelled: None
    ocr._run, ocr._is = lambda command, cancelled=None: ran.append(command), lambda path, wanted: open(path, "a").close() or True
    ocr.install(lambda *a: None, lambda: False)
    assert [c[1] for c in ran] == ["-I", "-I"] and "--isolated" in ran[0] and "--require-hashes" in ran[0], ran
    assert ocr._environment()["ORT_DISABLE_TELEMETRY"] == "1"

    # Without its Python it is not ready; one that fails is set up again.
    assert not ocr.ready()
    os.makedirs(os.path.dirname(ocr._python()))
    open(ocr._python(), "w").close()
    assert ocr.ready()

    def fails(command, cancelled=None):
        raise ocr.OcrError("broken")
    ocr._run = fails
    try:
        ocr.read("x.png")
        raise AssertionError("read without a reader")
    except ocr.OcrError as e:
        assert "damaged" in str(e) and not ocr.ready()

    # A folder that is a link: what else is in there stays.
    if os.name != "nt":
        other = os.path.join(folder, "other")
        os.rename(ocr.folder(), other)
        open(os.path.join(other, "mine"), "w").close()
        os.symlink(other, ocr.folder())
        ocr.remove()
        assert os.listdir(other) == ["mine"] and not os.path.lexists(ocr.folder())

# The picture reader looks at the size of a picture before it opens it, and takes only the usual kinds.
sys.modules.setdefault("onnxruntime", types.ModuleType("onnxruntime"))
try:
    import numpy  # noqa: F401
    from PIL import Image
except ImportError:
    print("pictures all right (without Pillow and numpy)")
    sys.exit()
from mtmath import ocr_worker  # noqa: E402

with tempfile.TemporaryDirectory() as folder:
    def saved(name, kind, size):
        path = os.path.join(folder, name)
        Image.new("L", size, 255).save(path, kind)
        return path

    def answer(path):
        """What the reader says, with a model that finds nothing."""
        ocr_worker.Reader = lambda _: types.SimpleNamespace(read=lambda image: image.load() and [])
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            ocr_worker.main(folder, path)
        return json.loads(out.getvalue())

    assert answer(saved("a.png", "PNG", (300, 100))) == {"latex": []}
    assert "error" in answer(saved("b.png", "PNG", (5000, 4001)))
    try:
        answer(saved("c.png", "PPM", (30, 10)))
        raise AssertionError("another kind of picture was opened")
    except OSError:
        pass
print("pictures all right")
