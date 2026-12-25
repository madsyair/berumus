"""Mathematical font data: outlines, metrics and the OpenType MATH table.

The bundled fonts were converted with extract() (see tools/make_fonts.py).
Other OpenType math fonts, such as an installed Cambria Math, are converted the
same way on first use, which needs the fontTools package.
"""
import gzip
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
_loaded = {}


class MathFont:
    def __init__(self, data):
        self.upem = data["upem"]
        self.const = data["const"]
        self.glyphs = data["glyphs"]        # name -> [advance, x0, y0, x1, y1, path]
        self.cmap = {int(k): v for k, v in data["cmap"].items()}
        self.italic = data["italic"]
        self.attach = data["attach"]
        self.vertical = data["vertical"]    # name -> [[variant, size], ...]
        self.horizontal = data["horizontal"]
        self.vparts = data["vparts"]        # name -> [[part, start, end, full, extender], ...]
        self.hparts = data["hparts"]
        self.overlap = data["overlap"]
        self.script = data["script"]        # name -> [script size form, second level form]


def load(name):
    """A bundled font by name, or a converted one by the path of its .json.gz."""
    if name not in _loaded:
        path = name if os.path.isabs(name) else os.path.join(HERE, "fonts", name + ".json.gz")
        with gzip.open(path, "rt", encoding="utf-8") as f:
            _loaded[name] = MathFont(json.load(f))
    return _loaded[name]


def extract(path, number=-1):
    """OpenType font file -> data for MathFont."""
    from fontTools.pens.boundsPen import BoundsPen
    from fontTools.pens.svgPathPen import SVGPathPen
    from fontTools.ttLib import TTFont

    font = TTFont(path, fontNumber=number)
    math = font["MATH"].table
    outlines, cmap = font.getGlyphSet(), font.getBestCmap()
    const = {k: getattr(v, "Value", v) for k, v in vars(math.MathConstants).items()}
    info, variants = math.MathGlyphInfo, math.MathVariants

    def values(table, records, coverage="Coverage"):
        if table is None:
            return {}
        return {g: r.Value for g, r in zip(getattr(table, coverage).glyphs, getattr(table, records))}

    def constructions(coverage, records):
        sizes, parts = {}, {}
        for g, c in zip(coverage.glyphs if coverage else (), records or ()):
            sizes[g] = [[v.VariantGlyph, v.AdvanceMeasurement]
                        for v in c.MathGlyphVariantRecord or ()]
            if c.GlyphAssembly:
                parts[g] = [[p.glyph, p.StartConnectorLength, p.EndConnectorLength,
                             p.FullAdvance, p.PartFlags & 1] for p in c.GlyphAssembly.PartRecords]
        return sizes, parts

    vertical, vparts = constructions(variants.VertGlyphCoverage, variants.VertGlyphConstruction)
    horizontal, hparts = constructions(variants.HorizGlyphCoverage,
                                       variants.HorizGlyphConstruction)
    script = {}
    if "GSUB" in font:
        gsub = font["GSUB"].table
        wanted = {i for r in gsub.FeatureList.FeatureRecord if r.FeatureTag == "ssty"
                  for i in r.Feature.LookupListIndex}
        for i in sorted(wanted):
            for sub in gsub.LookupList.Lookup[i].SubTable:
                sub = getattr(sub, "ExtSubTable", sub)
                if hasattr(sub, "alternates"):
                    script.update({g: list(a[:2]) for g, a in sub.alternates.items()})
                elif hasattr(sub, "mapping"):
                    script.update({g: [a] for g, a in sub.mapping.items()})

    keep = {c: g for c, g in cmap.items()
            if c < 0x250 or 0x370 <= c < 0x400 or 0x2000 <= c < 0x2C00 or 0x300 <= c < 0x370
            or 0x1D400 <= c < 0x1D800 or 0x3008 <= c < 0x3012}
    names = set(keep.values())
    for g in list(names):
        names.update(script.get(g, ()))
    for g in list(names):
        for table in (vertical, horizontal):
            names.update(v[0] for v in table.get(g, ()))
        for table in (vparts, hparts):
            names.update(p[0] for p in table.get(g, ()))
    glyphs = {}
    for g in names:
        pen, box = SVGPathPen(outlines, lambda v: "%g" % round(v, 1)), BoundsPen(outlines)
        outlines[g].draw(pen)
        outlines[g].draw(box)
        glyphs[g] = [outlines[g].width] + [round(v) for v in box.bounds or (0, 0, 0, 0)] \
            + [pen.getCommands()]

    def only(table):
        return {g: v for g, v in table.items() if g in names}
    return {"upem": font["head"].unitsPerEm, "const": const, "glyphs": glyphs, "cmap": keep,
            "italic": only(values(info.MathItalicsCorrectionInfo, "ItalicsCorrection")),
            "attach": only(values(info.MathTopAccentAttachment, "TopAccentAttachment",
                                  "TopAccentCoverage")),
            "vertical": only(vertical), "horizontal": only(horizontal),
            "vparts": only(vparts), "hparts": only(hparts),
            "overlap": variants.MinConnectorOverlap, "script": only(script)}


def system_font(path, number, folder):
    """An installed math font -> path of its converted copy, or None if it cannot be used."""
    target = os.path.join(folder, "mtmath-cambria.json.gz")
    if not os.path.exists(target) or os.path.getmtime(target) < os.path.getmtime(path):
        try:
            save(extract(path, number), target)
        except Exception:       # fontTools missing, or an unusable font
            return None
    return target


def save(data, path):
    with open(path, "wb") as raw, \
            gzip.GzipFile(filename="", mode="wb", fileobj=raw, mtime=0) as f:
        f.write(json.dumps(data, separators=(",", ":"), sort_keys=True).encode())
