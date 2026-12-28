"""Equations in a Writer document, whatever they are made of:

- MathType objects,
- LibreOffice Math formulas,
- pictures typeset by engine.py.  Such a picture keeps its LaTeX as alternative
  text (Description) and its look in the Title: "mtmath:latex 12 000000 display".
"""
import os
import re
import tempfile

import uno
from com.sun.star.beans import PropertyValue
from com.sun.star.text.TextContentAnchorType import AS_CHARACTER
from com.sun.star.text.VertOrientation import NONE

from . import settings
from .engine import Picture, from_latex, to_latex
from .errors import LatexError

MARK = "mtmath:"
_MM100 = 2540 / 72.0


def _marks(obj):
    """-> (style words, LaTeX).  Word files keep both in the alternative text."""
    title, latex = obj.Title, obj.Description
    if not title and latex.startswith(MARK):
        title, _, latex = latex.partition("\n")
    return title, latex


def is_picture(obj):
    return obj.supportsService("com.sun.star.text.TextGraphicObject") \
        and _marks(obj)[0].startswith(MARK)


def pictures(doc):
    items = doc.getGraphicObjects()
    return [o for o in (items.getByName(n) for n in items.getElementNames()) if is_picture(o)]


def picture_tree(obj):
    """-> tree, or None when the alternative text was damaged."""
    try:
        return from_latex(_marks(obj)[1])
    except LatexError:
        return None


def picture_style(obj):
    """-> dict with look, size, colour, display"""
    words = _marks(obj)[0][len(MARK):].split() + [""] * 4
    try:
        size = float(words[1])
    except ValueError:
        size = 12.0
    if not 1 <= size <= 2000:           # also what is not a number
        size = 12.0
    colour = words[2] if re.fullmatch("[0-9A-Fa-f]{6}", words[2]) else "000000"
    return {"look": words[0] if words[0] in ("latex", "mathtype", "word") else "latex",
            "size": size, "colour": colour, "display": words[3] != "inline"}


def graphic(ctx, data):
    """Bytes of an image file -> XGraphic."""
    smgr = ctx.ServiceManager
    stream = smgr.createInstanceWithContext("com.sun.star.io.SequenceInputStream", ctx)
    stream.initialize((uno.ByteSequence(data),))
    p = PropertyValue()
    p.Name, p.Value = "InputStream", stream
    return smgr.createInstanceWithContext(
        "com.sun.star.graphic.GraphicProvider", ctx).queryGraphic((p,))


def stored(ctx, picture, kind="image/png"):
    """XGraphic, or the bytes of an image file -> bytes of a file of this kind."""
    if isinstance(picture, bytes):
        picture = graphic(ctx, picture)
    handle, path = tempfile.mkstemp(suffix=".png", prefix="mtmath")
    os.close(handle)
    try:
        values = []
        for name, value in (("URL", uno.systemPathToFileUrl(path)), ("MimeType", kind)):
            p = PropertyValue()
            p.Name, p.Value = name, value
            values.append(p)
        uno.invoke(ctx.ServiceManager.createInstanceWithContext(
            "com.sun.star.graphic.GraphicProvider", ctx), "storeGraphic", (
                picture, uno.Any("[]com.sun.star.beans.PropertyValue", tuple(values))))
        with open(path, "rb") as f:
            return f.read()
    finally:
        discard(path)


def discard(path):
    """Remove a temporary file; Windows refuses while another program looks at it."""
    try:
        os.unlink(path)
    except OSError:
        pass


def typeset(ctx, tree, look, size, colour="000000", display=True, half_point=False):
    font = settings.font_for(ctx, look) or settings.FONTS["mathtype"]
    return Picture(tree, font, size, display, None if colour == "000000" else colour,
                   half_point)


def text_size(rng, default=12.0):
    try:
        return float(rng.CharHeight)
    except Exception:           # mixed sizes
        return default


def _fill(ctx, obj, tree, style):
    picture = typeset(ctx, tree, style["look"], style["size"], style["colour"], style["display"])
    latex = to_latex(tree)
    obj.Graphic = graphic(ctx, picture.svg().encode("utf-8"))
    size = uno.createUnoStruct("com.sun.star.awt.Size")
    size.Width, size.Height = round(picture.width * _MM100), round(picture.height * _MM100)
    obj.Size = size
    obj.VertOrient = NONE
    obj.VertOrientPosition = -round(picture.ascent * _MM100)
    obj.Title = "%s%s %g %s %s" % (MARK, style["look"], style["size"], style["colour"],
                                   "display" if style["display"] else "inline")
    obj.Description = latex


def insert_picture(ctx, doc, text, where, tree, style, absorb=False):
    obj = doc.createInstance("com.sun.star.text.TextGraphicObject")
    obj.AnchorType = AS_CHARACTER
    names = doc.getGraphicObjects()
    n = names.getCount() + 1
    if names.hasByName("Equation %d" % n):      # one look at all names; trying them in turn takes a look each
        found = (re.fullmatch(r"Equation (\d{1,9})", name) for name in names.getElementNames())
        n = max(int(m[1]) for m in found if m) + 1
    obj.Name = "Equation %d" % n
    for side in ("LeftMargin", "RightMargin", "TopMargin", "BottomMargin"):
        setattr(obj, side, 0)
    _fill(ctx, obj, tree, style)
    text.insertTextContent(where, obj, absorb)
    return obj


def update_picture(ctx, obj, tree, **changes):
    style = picture_style(obj)
    style.update(changes)
    _fill(ctx, obj, tree, style)
