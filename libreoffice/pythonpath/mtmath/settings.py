"""Choices kept in the LibreOffice profile."""
import json
import os
import sys

DEFAULTS = {
    "look": "latex",            # latex, mathtype, word or math (LibreOffice's own)
    "size": 0,                  # points; 0: like the text around the equation
    "colour": "000000",
    "brackets": "()",           # around equation numbers
    "by": 0,                    # numbers through the text, 1: by chapter, 2: by section
    "separator": ".",           # (2.1) or (2-1)
    "favourites": [],           # LaTeX of the user's palette page
    "copy": "latex",
    "make": "",                 # what LaTeX becomes: object or math; empty: like the look
    "take": "all",              # what becomes LaTeX: all, object or math
    "marks": "dollar",          # how LaTeX is marked, see MARKS
}
# marks of LaTeX in a line and on a line of its own
MARKS = {
    "dollar": (("$", "$"), ("\\[", "\\]")),
    "dollars": (("$", "$"), ("$$", "$$")),
    "paren": (("\\(", "\\)"), ("\\[", "\\]")),
    "tex": (("[tex]", "[/tex]"), ("[tex]", "[/tex]")),
}
FONTS = {"latex": "latinmodern", "mathtype": "stixtwo"}


def _path(ctx, name):
    import uno
    paths = ctx.ServiceManager.createInstanceWithContext(
        "com.sun.star.util.PathSubstitution", ctx)
    return os.path.join(uno.fileUrlToSystemPath(
        paths.substituteVariables("$(user)", True)), name)


def load(ctx):
    values = dict(DEFAULTS)
    try:
        with open(_path(ctx, "mtmath.json"), encoding="utf-8") as f:
            stored = json.load(f)
        if stored.get("chapters") is True:      # up to version 0.6
            stored.setdefault("by", 1)
        values.update({k: v for k, v in stored.items()
                       if k in DEFAULTS and isinstance(v, type(DEFAULTS[k]))})
    except (OSError, ValueError, AttributeError):
        pass
    return values


def save(ctx, **changes):
    values = load(ctx)
    values.update(changes)
    with open(_path(ctx, "mtmath.json"), "w", encoding="utf-8") as f:
        json.dump(values, f, ensure_ascii=False, indent=1)
    return values


def made(values):
    """What LaTeX becomes: "object" or "math"."""
    return values["make"] or ("math" if values["look"] == "math" else "object")


def look_for(values, kind):
    """Look of an equation of this kind, "object" or "math"."""
    if kind == "math":
        return "math"
    return DEFAULTS["look"] if values["look"] == "math" else values["look"]


def word_font(ctx):
    """An installed Cambria Math, as a font for Picture, or None."""
    from .engine import system_font
    if sys.platform == "win32":
        path = os.path.join(os.environ.get("WINDIR", r"C:\Windows"), "Fonts", "cambria.ttc")
        return system_font(path, 1, os.path.dirname(_path(ctx, "x"))) \
            if os.path.exists(path) else None
    if sys.platform == "darwin":        # Word for the Mac keeps its fonts to itself
        for folder in ("~/Library/Fonts", "/Library/Fonts",
                       "/Applications/Microsoft Word.app/Contents/Resources/DFonts"):
            for name, number in (("Cambria.ttc", 1), ("Cambria Math.ttf", -1)):
                path = os.path.join(os.path.expanduser(folder), name)
                if os.path.exists(path):
                    return system_font(path, number, os.path.dirname(_path(ctx, "x")))
        return None
    import subprocess
    try:
        found = subprocess.run(["fc-match", "-f", "%{family}\t%{file}\t%{index}", "Cambria Math"],
                               capture_output=True, text=True, timeout=20).stdout.split("\t")
    except (OSError, subprocess.SubprocessError):
        return None
    if len(found) != 3 or "Cambria Math" not in found[0]:
        return None
    number = int(found[2]) & 0xFFFF if found[1].lower().endswith((".ttc", ".otc")) else -1
    return system_font(found[1], number, os.path.dirname(_path(ctx, "x")))


def font_for(ctx, look):
    """Math font of a look; None for LibreOffice's own formulas."""
    if look == "math":
        return None
    if look == "word":
        return word_font(ctx) or FONTS["mathtype"]
    return FONTS.get(look, FONTS["latex"])
