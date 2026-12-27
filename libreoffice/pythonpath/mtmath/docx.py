"""Put MathType objects or Word equations into a DOCX file written by LibreOffice.

The caller has replaced every equation by a marker text; here each marker
becomes a Word OLE object that MathType can open, or a Word equation.
"""
import re
import secrets
import zipfile
from xml.sax.saxutils import escape

from .i18n import tr

# Plain ASCII: LibreOffice splits a run where the script type changes.
# Another one in every session, so that no text in a document looks like it.
_WORD = "MTMATHxq%sq" % secrets.token_hex(6)
MARK = _WORD + "%06dqxMTMATH"
_MARK = re.compile(_WORD + r"(\d{6})qxMTMATH")
_REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
_OMML = "http://schemas.openxmlformats.org/officeDocument/2006/math"
_RUN = re.compile(r"<w:r(?: [^>]*)?>(?:(?!</w:r>|<w:r[ >]).)*?" + _WORD + ".*?</w:r>", re.S)

_OBJECT = (
    '<w:object xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" '
    'xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office" '
    'xmlns:r="%s" w:dxaOrig="{dxa}" w:dyaOrig="{dya}">'
    '<v:shapetype id="_x0000_t75" coordsize="21600,21600" o:spt="75" o:preferrelative="t" '
    'path="m@4@5l@4@11@9@11@9@5xe" filled="f" stroked="f"><v:stroke joinstyle="miter"/>'
    '<v:formulas><v:f eqn="if lineDrawn pixelLineWidth 0"/><v:f eqn="sum @0 1 0"/>'
    '<v:f eqn="sum 0 0 @1"/><v:f eqn="prod @2 1 2"/><v:f eqn="prod @3 21600 pixelWidth"/>'
    '<v:f eqn="prod @3 21600 pixelHeight"/><v:f eqn="sum @0 0 1"/><v:f eqn="prod @6 1 2"/>'
    '<v:f eqn="prod @7 21600 pixelWidth"/><v:f eqn="sum @8 21600 0"/>'
    '<v:f eqn="prod @7 21600 pixelHeight"/><v:f eqn="sum @10 21600 0"/></v:formulas>'
    '<v:path o:extrusionok="f" gradientshapeok="t" o:connecttype="rect"/>'
    '<o:lock v:ext="edit" aspectratio="t"/></v:shapetype>'
    '<v:shape id="mtmath{n}" type="#_x0000_t75" style="width:{w:.2f}pt;height:{h:.2f}pt" '
    'o:ole=""><v:imagedata r:id="{img}" o:title=""/></v:shape>'
    '<o:OLEObject Type="Embed" ProgID="Equation.DSMT4" ShapeID="mtmath{n}" '
    'DrawAspect="Content" ObjectID="_{oid}" r:id="{ole}"/></w:object>') % _REL


class Equation:
    """One equation: OLE bytes, preview (WMF bytes), size and descent in points."""

    def __init__(self, ole, wmf, width, height, descent):
        self.ole, self.wmf = ole, wmf
        self.width, self.height, self.descent = width, height, descent


class WordEquation:
    """One equation as <m:oMath> markup."""

    def __init__(self, markup):
        self.markup = markup.replace("<m:oMath>", '<m:oMath xmlns:m="%s">' % _OMML, 1)


# A chapter number is text to LibreOffice's DOCX export: give Word fields for both parts.
_SEQUENCE = re.compile(
    r'(<w:r(?: [^>]*)?>(?:(?!</w:r>).)*?<w:fldChar w:fldCharType="begin"(?:/>|></w:fldChar>)(?:(?!</w:r>).)*?</w:r>'
    r'<w:r(?: [^>]*)?>(?:(?!</w:r>).)*?<w:instrText[^>]*>) SEQ Equation \\\* ARABIC '
    r'(</w:instrText></w:r>(?:(?!<w:t[ >]).)*?<w:t(?: [^>]*)?>)([\d.]+)\.(\d+)(</w:t></w:r>'
    r'(?:(?!</w:r>).)*?</w:r>)', re.S)


def _chapter_numbers(xml):
    def fields(m):
        level = m.group(3).count(".") + 1
        return "".join((
            m.group(1), " STYLEREF %d \\s " % level, m.group(2), m.group(3), m.group(5),
            "<w:r><w:t>.</w:t></w:r>",
            m.group(1), " SEQ Equation \\* ARABIC \\s %d " % level, m.group(2), m.group(4),
            m.group(5)))
    return _SEQUENCE.sub(fields, xml)


# Word counts again when it updates its fields, so a number that does not follow the one
# before it has to say where it starts.
_PLAIN = re.compile(
    r'(<w:instrText[^>]*> SEQ Equation \\\* ARABIC )(</w:instrText></w:r>(?:(?!<w:t[ >]|<w:instrText).)*?'
    r'<w:t(?: [^>]*)?>(\d+)</w:t>)', re.S)


def _restarts(xml):
    last = [0]

    def field(m):
        n, before = int(m.group(3)), last[0]
        last[0] = n
        return m.group(0) if n == before + 1 else m.group(1) + "\\r %d " % n + m.group(2)
    return _PLAIN.sub(field, xml)


def _with_position(rpr, half_points):
    rpr = re.sub(r"<w:position [^>]*/>", "", rpr or "<w:rPr></w:rPr>")
    if rpr == "<w:rPr/>":
        rpr = "<w:rPr></w:rPr>"
    if not half_points:
        return rpr
    # w:position must come before w:sz and the elements after it.
    tag = '<w:position w:val="%d"/>' % -half_points
    m = re.search(r"<w:(?:sz|szCs|highlight|u|effect|bdr|shd|fitText|vertAlign|rtl|cs|em|lang|"
                  r"eastAsianLayout|specVanish|oMath)[ />]|</w:rPr>", rpr)
    return rpr[:m.start()] + tag + rpr[m.start():]


def _replace_run(run, objects):
    """Split a run around the markers inside its text."""
    head = re.match(r"(<w:r(?: [^>]*)?>)(<w:rPr>.*?</w:rPr>|<w:rPr/>)?", run, re.S)
    start, rpr = head.group(1), head.group(2) or ""
    run = re.sub(r"<w:t>", '<w:t xml:space="preserve">', run)
    out, pos = [], 0
    for m in _MARK.finditer(run):
        n = int(m.group(1))
        if n not in objects:
            continue
        out.append(run[pos:m.start()] + "</w:t></w:r>")
        markup, lower = objects[n]
        out.append(markup if lower is None else
                   "<w:r>" + _with_position(rpr, lower) + markup + "</w:r>")
        out.append(start + rpr + '<w:t xml:space="preserve">')
        pos = m.end()
    text = "".join(out) + run[pos:]
    empty = start + rpr + r'<w:t xml:space="preserve">' + "</w:t></w:r>"
    return re.sub(re.escape(start + rpr) + r"<w:t(?: [^>]*)?></w:t></w:r>", "",
                  text.replace(empty, ""))


_PARAGRAPH = re.compile(r"(<w:p(?: [^>]*)?>)(<w:pPr>.*?</w:pPr>|<w:pPr/>)?((?:(?!<w:p[ >]).)*?)(</w:p>)", re.S)
_MATH = re.compile(r"<m:oMath[ >].*?</m:oMath>", re.S)
_BLANK = re.compile(r"<w:r(?: [^>]*)?>(?:<w:rPr>(?:(?!</w:rPr>).)*</w:rPr>|<w:rPr/>)?"
                    r"(?:<w:tab/>|<w:t(?: [^>]*)?></w:t>|<w:t/>)*</w:r>", re.S)


def _alone(m):
    """A Word equation that is alone in its paragraph is shown large when it is an m:oMathPara."""
    math = _MATH.findall(m.group(3))
    if len(math) != 1 or _BLANK.sub("", _MATH.sub("", m.group(3))).strip():
        return m.group(0)
    return "%s%s<m:oMathPara xmlns:m=\"%s\">%s</m:oMathPara>%s" % (
        m.group(1), m.group(2) or "", _OMML, math[0], m.group(4))


def insert_equations(source, target, equations):
    """Copy DOCX source to target, turning markers into MathType objects.

    equations: {number: Equation}.  Nothing is written if one cannot be placed."""
    placed = set()
    with zipfile.ZipFile(source) as zin:
        parts = {i.filename: zin.read(i) for i in zin.infolist() if not i.is_dir()}
        order = [i.filename for i in zin.infolist() if not i.is_dir()]
    for name in list(order):
        if not re.match(r"word/[^/]+\.xml$", name):
            continue
        xml = parts[name].decode("utf-8")
        xml = _restarts(_chapter_numbers(xml))
        parts[name] = xml.encode("utf-8")
        # A text box is written twice (DrawingML and VML), so a number can repeat.
        numbers = sorted({int(n) for n in _MARK.findall(xml)} & set(equations))
        if not numbers:
            continue
        rels_name = "word/_rels/%s.rels" % name[5:]
        rels = parts.get(rels_name, b"").decode("utf-8") or (
            '<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.'
            'openxmlformats.org/package/2006/relationships"></Relationships>')
        objects, extra = {}, ""
        for n in numbers:
            eq = equations[n]
            if isinstance(eq, WordEquation):
                objects[n] = eq.markup, None
                continue
            ole, img = "embeddings/mtmath%d.bin" % n, "media/mtmath%d.wmf" % n
            for path, data in ((ole, eq.ole), (img, eq.wmf)):
                parts["word/" + path] = data
                order.append("word/" + path)
            extra += ('<Relationship Id="mtOle%d" Type="%s/oleObject" Target="%s"/>'
                      '<Relationship Id="mtImg%d" Type="%s/image" Target="%s"/>') % (
                          n, _REL, escape(ole), n, _REL, escape(img))
            objects[n] = (_OBJECT.format(
                n=n, w=eq.width, h=eq.height, dxa=round(eq.width * 20),
                dya=round(eq.height * 20), img="mtImg%d" % n, ole="mtOle%d" % n,
                oid=1400000000 + n), round(eq.descent * 2))
        xml = _RUN.sub(lambda m: _replace_run(m.group(0), objects), xml)
        xml = _PARAGRAPH.sub(_alone, xml)
        placed.update(set(numbers) - {int(n) for n in _MARK.findall(xml)})
        parts[name] = xml.encode("utf-8")
        parts[rels_name] = rels.replace("</Relationships>", extra + "</Relationships>").encode()
        if rels_name not in order:
            order.append(rels_name)
    if len(placed) != len(equations):
        raise IOError(tr("%d of %d equations could not be placed",
                         len(equations) - len(placed), len(equations)))
    types = parts["[Content_Types].xml"].decode("utf-8")
    for ext, kind in (("bin", "application/vnd.openxmlformats-officedocument.oleObject"),
                      ("wmf", "image/x-wmf")):
        if not re.search(r'Extension="%s"' % ext, types, re.I):
            types = re.sub(r"(<Types[^>]*>)", r'\1<Default Extension="%s" ContentType="%s"/>'
                           % (ext, kind), types, count=1)
    parts["[Content_Types].xml"] = types.encode("utf-8")
    with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as zout:
        for name in order:
            zout.writestr(name, parts[name])
