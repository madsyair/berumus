"""The equation functions of engine.py, done by Berumus's Rust library.

Importing this raises ImportError or OSError where the library cannot run.
Trees are the library's own JSON values; other modules only pass them on."""
import os
import platform
import sys
import sysconfig

from .errors import LatexError, MtefError, UnsupportedVersion
from .berumus import Core, EquationError
from .i18n import tr

HERE = os.path.dirname(os.path.abspath(__file__))
_FONTS = {"latinmodern": "latinmodern.otf", "stixtwo": "stixtwo.ttf"}
# By the kind of the running Python: Windows also runs programs made for other processors.
_LIBRARIES = {"linux-x86_64": "libberumus-x86_64.so",
              "linux-aarch64": "libberumus-aarch64.so",
              "win-amd64": "berumus-x86_64.dll", "win32": "berumus-i686.dll",
              "win-arm64": "berumus-aarch64.dll",
              "darwin-x86_64": "libberumus-x86_64.dylib",
              "darwin-arm64": "libberumus-aarch64.dylib"}

# A Mac's name for itself has the version of the system in it, and may stand for both processors.
_library = _LIBRARIES.get("darwin-" + platform.machine() if sys.platform == "darwin"
                          else sysconfig.get_platform())
if _library is None:
    raise ImportError("no library for this computer")
_core = Core(os.path.join(HERE, "lib", _library))
_loaded = set()


def _message(e):
    text = e.message.replace("MathType equation", "equation object")    # our word for it; the library says it the old way
    return tr(text, e.arg) if e.arg is not None else tr(text)


def _call(op, **request):
    try:
        return _core.call(op, **request)
    except EquationError as e:
        if e.key == "err.version":
            raise UnsupportedVersion(_message(e)) from None
        raise MtefError(_message(e)) from None


def from_latex(source):
    try:
        return _core.call("fromLatex", latex=source)
    except EquationError as e:
        text = _message(e)
        if e.position is not None:
            text = tr("%s (position %d)", text, e.position)
        raise LatexError(text) from None


def to_latex(tree):
    return _call("toLatex", tree=tree)


def from_mathml(source):
    return _call("fromMathml", xml=source)


def to_mathml(tree, display=False):
    return _call("toMathml", tree=tree, display=display)


def to_asciimath(tree):
    return _call("toAsciimath", tree=tree)


def to_omml(tree, **look):
    """-> <m:oMath> markup.  look: size (points), colour; what is missing follows the paragraph"""
    return _call("toOmml", tree=tree, **look)


def to_starmath(tree):
    """-> (formula text, sorted list of warnings)"""
    answer = _call("toStarmath", tree=tree)
    return answer["text"], sorted(tr(w) for w in answer["warnings"])


def read_equation(data):
    """MathType object (.bin) or picture (.wmf) -> tree"""
    return _call("readFile", data=bytes(data))


def write_mtef(tree, inline=True, size=12):
    return _call("toMtef", tree=tree, inline=inline, size=size)


def write_ole(tree, inline=True, size=12):
    return _call("toOle", tree=tree, inline=inline, size=size)


def command_names():
    return _call("commands")


def coloured(tree, colour):
    body = tree if tree["t"] == "Row" else {"t": "Row", "items": [tree]}
    return {"t": "Row", "items": [{"t": "Color", "body": body, "colour": colour}]}


def uncoloured(tree):
    """Without the colour given to the whole equation."""
    while tree["t"] == "Row" and len(tree["items"]) == 1 and tree["items"][0]["t"] == "Color":
        tree = tree["items"][0]["body"]
    return tree


def system_font(path, number, folder):
    """An installed math font -> name for Picture, or None if it cannot be used."""
    try:
        if path not in _loaded and _core.load_font(path, path):
            _loaded.add(path)
    except OSError:
        return None
    return path if path in _loaded else None


class Picture:
    """A typeset equation; sizes in points.

    half_point: the part below the line is a multiple of half a point, as Word needs it."""

    def __init__(self, tree, font="latinmodern", size=12.0, display=True, colour=None,
                 half_point=False):
        if font not in _loaded:
            _core.load_font(font, os.path.join(HERE, "fonts", _FONTS[font]))
            _loaded.add(font)
        self._request = {"tree": tree, "font": font, "size": size, "display": display,
                         "colour": colour or "", "halfPoint": half_point}
        measures = _call("picture", svg=True, shared=True, **self._request)
        self._svg = measures["svg"]
        for name in ("width", "height", "ascent", "descent"):
            setattr(self, name, measures[name])

    def svg(self):
        """The picture, with its LaTeX as description."""
        return self._svg

    def wmf(self):
        return _call("picture", wmf=True, **self._request)["wmf"]
