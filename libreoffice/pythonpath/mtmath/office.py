"""LibreOffice side: rendering, and equations inside Writer documents."""
import os
import re
import shutil
import tempfile

import uno
from com.sun.star.beans import PropertyValue
from com.sun.star.embed.EmbedMapUnits import TWIP
from com.sun.star.text.TextContentAnchorType import AS_CHARACTER

from . import docx, settings
from .equations import (discard, insert_picture, is_picture, picture_style, picture_tree, pictures,
                        stored, text_size, typeset)
from .engine import (coloured, from_latex, from_mathml, read_equation, to_latex, to_mathml,
                     to_omml, to_starmath, uncoloured, write_mtef, write_ole)
from .errors import LatexError, MtefError, UnsupportedVersion
from .files import add_mtef_to_wmf, extract_mtef
from .i18n import tr
from .starmath import stored_source, with_source, without_source

MATH_CLSID = "078B7ABA-54FC-457F-8551-6147e776a997"
_LATEX = (r"\[(tex|latex)\].+?\[/\1\]|\$\$[^$]+\$\$|\\\[.+?\\\]|\\\(.+?\\\)|\$(?![\s$])[^$]*(?<![\s\\])\$(?![0-9])")


def prop(name, value):
    p = PropertyValue()
    p.Name, p.Value = name, value
    return p


def _space(found):
    """LibreOffice writes ` as 0.5 em and ~ as 2 em; to_starmath uses them for \\, and \\quad."""
    wide, thin = divmod(float(found[2]), 2)
    return '%s%.3fem"' % (found[1], wide + round(thin * 2) / 6)


def formula_for(tree):
    """Tree -> (formula text for LibreOffice Math, warnings)."""
    text, warnings = to_starmath(tree)
    if _depth(text) > _DEEPEST or _longest(text) > _LONGEST:
        raise MtefError(tr("formula nested too deeply"))
    if warnings:
        text = with_source(text, to_latex(tree))
    return text, warnings


_DEEPEST = 80       # LibreOffice's own reader gives up a little above 100, without an error that Python hears


_LONGEST = 1800     # nor more than about 1,000 signs like + in a row


def _longest(text):
    """The most parts that one group of a StarMath formula has; a group within it is one part."""
    open_groups = [0]
    longest = 0
    for part in re.findall(r'"[^"]*"|\\[{}]|[{}]|[^\s{}"\\]+', text):
        if part == "}" and len(open_groups) > 1:
            open_groups.pop()
            continue
        open_groups[-1] += 1
        longest = max(longest, open_groups[-1])
        if part == "{":
            open_groups.append(0)
    return longest


def _depth(text):
    """How deep the groups of a StarMath formula stand in each other."""
    depth = deepest = 0
    for part in re.findall(r'"[^"]*"|\\[{}]|[{}]|\bleft\b|\bright\b', text):
        if part in ("{", "left"):
            depth += 1
            deepest = max(deepest, depth)
        elif part in ("}", "right"):
            depth -= 1
    return deepest


class MathEngine:
    """A hidden LibreOffice Math document used to draw and to read formulas."""

    def __init__(self, ctx):
        self.ctx, self._doc = ctx, None
        self.desktop = ctx.ServiceManager.createInstanceWithContext(
            "com.sun.star.frame.Desktop", ctx)
        self.dir = tempfile.mkdtemp(prefix="mtmath")

    @property
    def doc(self):
        """Opened only when it is needed."""
        if self._doc is None:
            self._doc = self.desktop.loadComponentFromURL(
                "private:factory/smath", "_blank", 0, (prop("Hidden", True),))
        return self._doc

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.close()

    def close(self):
        if self._doc is not None:
            self._doc.close(True)
            self._doc = None
        shutil.rmtree(self.dir, ignore_errors=True)

    def picture(self, formula, kind="image/png", size=12):
        """-> (bytes, width, height, descent) with sizes in points."""
        self.doc.BaseFontHeight = size
        self.doc.Formula = formula
        flavor = next(f for f in self.doc.getTransferDataFlavors()
                      if f.MimeType.startswith(kind))
        data = self.doc.getTransferData(flavor)
        area = self.doc.getVisualAreaSize(1)
        mm100 = 72 / 2540.0
        unit = 1 / 20.0 if self.doc.getMapUnit(1) == TWIP else mm100
        height = area.Height * unit
        base = getattr(self.doc, "BaseLine", 0) * mm100
        return (getattr(data, "value", data), area.Width * unit, height,
                max(0, height - base) if base else 0)

    def tree(self, formula):
        """Equation tree of a LibreOffice Math formula."""
        source = stored_source(formula)
        if source:
            try:
                return from_latex(source)
            except LatexError:
                pass
        self.doc.Formula = without_source(formula)
        path = os.path.join(self.dir, "f.mml")
        self.doc.storeToURL(uno.systemPathToFileUrl(path),
                            (prop("FilterName", "MathML XML (Math)"),))
        with open(path, encoding="utf-8") as f:
            return from_mathml(re.sub(r'(<mspace width=")([\d.]+)em"', _space, f.read()))

    def old_mathtype(self, data):
        """Formula of an Equation Editor / MathType 3 object (LibreOffice reads those)."""
        path = os.path.join(self.dir, "old.bin")
        with open(path, "wb") as f:
            f.write(data)
        doc = self.desktop.loadComponentFromURL(
            uno.systemPathToFileUrl(path), "_blank", 0,
            (prop("Hidden", True), prop("FilterName", "MathType 3.x")))
        if doc is None:
            raise MtefError("LibreOffice cannot read this equation")
        try:
            return doc.Formula
        finally:
            doc.close(True)


# ------------------------------------------------------------- objects

def is_math(obj):
    return not is_picture(obj) and obj.CLSID.lower() == MATH_CLSID.lower()


_LARGEST = 8        # megabytes; what is larger is a table or a film, no equation


def ole_bytes(doc, obj):
    """Raw OLE file of a foreign embedded object, or None."""
    storage = doc.getDocumentStorage()
    name = obj.StreamName
    if not storage.hasByName(name) or not storage.isStreamElement(name):
        return None
    stream = storage.cloneStreamElement(name).getInputStream()
    parts = []
    try:
        while True:
            n, chunk = stream.readBytes(None, 1 << 20)
            parts.append(getattr(chunk, "value", chunk))
            if n < 1 << 20:
                break
            if len(parts) > _LARGEST:
                return None
    finally:
        stream.closeInput()
    return b"".join(parts)


def objects(doc):
    """Everything that may be an equation."""
    items = doc.getEmbeddedObjects()
    return [items.getByName(n) for n in items.getElementNames()] + pictures(doc)


def is_mathtype(data):
    return data is not None and "Equation Native".encode("utf-16-le") in data


def left_as_pictures(ctx, doc):
    """Pictures in which MathType or Berumus kept an equation that is no object any more.
    Word can lose the object, as after a recovery of the document.  -> [(object, picture file)]"""
    page, named = doc.getDrawPage(), doc.getGraphicObjects()
    items = [page.getByIndex(i) for i in range(page.getCount())]
    items = [s for s in items if s.supportsService("com.sun.star.drawing.GraphicObjectShape")]
    items += [o for o in (named.getByName(n) for n in named.getElementNames()) if not is_picture(o)]
    found = []
    for obj in items:
        kind = getattr(obj.Graphic, "MimeType", "")
        if kind in ("image/x-wmf", "image/x-emf"):
            data = stored(ctx, obj.Graphic, kind)
            if b"AppsMFCC" in data:
                found.append((obj, data))
    return found


def lost_by_saving(doc):
    """How many equations are pictures only in the file that was just saved.

    LibreOffice leaves the words that belong to a picture out of .doc and .rtf files,
    and writes foreign objects as pictures in .rtf."""
    kind = next((p.Value for p in doc.getArgs() if p.Name == "FilterName"), "")
    if kind == "Rich Text Format":
        return sum(1 for o in objects(doc) if is_picture(o) or not is_math(o) and is_mathtype(ole_bytes(doc, o)))
    return len(pictures(doc)) if kind.startswith("MS Word 9") else 0


def save_beside(doc):
    """Save a copy in LibreOffice's own format beside the file.  -> its path; no file is overwritten"""
    base = os.path.splitext(uno.fileUrlToSystemPath(doc.getURL()))[0]
    path, n = base + ".odt", 1
    while os.path.exists(path):
        n += 1
        path = "%s (%d).odt" % (base, n)
    doc.storeToURL(uno.systemPathToFileUrl(path), (prop("FilterName", "writer8"),))
    return path


def is_equation(doc, obj):
    return is_picture(obj) or is_math(obj) or is_mathtype(ole_bytes(doc, obj))


def insert_formula(doc, text, where, formula, absorb=False):
    """Insert an editable formula; it takes the size of the text around it."""
    obj = doc.createInstance("com.sun.star.text.TextEmbeddedObject")
    obj.CLSID = MATH_CLSID
    obj.AnchorType = AS_CHARACTER
    try:
        size = where.CharHeight
    except Exception:           # mixed sizes
        size = None
    text.insertTextContent(where, obj, absorb)
    model = obj.getEmbeddedObject()
    if size:
        model.BaseFontHeight = int(round(size))
    model.Formula = formula
    options = doc.createInstance("com.sun.star.document.Settings")
    if options.getPropertySetInfo().hasPropertyByName("MathBaselineAlignment"):
        options.MathBaselineAlignment = True
    return obj


def current_style(ctx):
    """The look new equations get."""
    chosen = settings.load(ctx)
    return {"look": chosen["look"], "size": chosen["size"], "colour": chosen["colour"]}


def insert_equation(ctx, doc, where, tree, display, style=None, absorb=False):
    """Insert an equation in the chosen look.  -> (object, warnings)"""
    style, text = dict(style or current_style(ctx)), where.getText()
    if style["look"] == "math":
        formula, warnings = formula_for(_tinted(tree, style["colour"]))
        obj = insert_formula(doc, text, where, formula, absorb)
        if style["size"]:
            obj.getEmbeddedObject().BaseFontHeight = int(round(style["size"]))
        return obj, warnings
    style["size"] = style["size"] or text_size(where)
    style["display"] = display
    return insert_picture(ctx, doc, text, where, tree, style, absorb), []


def _tinted(tree, colour):
    return tree if colour == "000000" else coloured(tree, colour)


def style_of(ctx, doc, obj):
    """Look of an existing equation, to keep it when only its content changes."""
    if is_picture(obj):
        return picture_style(obj)
    if is_math(obj):
        return {"look": "math", "size": obj.getEmbeddedObject().BaseFontHeight,
                "colour": "000000"}
    return current_style(ctx)


def replace_object(ctx, doc, obj, tree, style=None):
    """Put an equation in the place of obj.  -> (object, warnings)"""
    anchor = obj.getAnchor()
    if protected(anchor):
        raise MtefError(tr("this part of the document is protected"))
    display = shown_large(obj)
    new = insert_equation(ctx, doc, anchor.getStart(), tree, display, style)
    anchor.getText().removeTextContent(obj)
    return new


class Undo:
    """Groups everything into one undo step.  The pages are laid out once, at the end, not after each change."""

    def __init__(self, doc, title):
        self.doc, self.manager, self.title = doc, doc.getUndoManager(), title

    def __enter__(self):
        self.manager.enterUndoContext(self.title)
        self.doc.lockControllers()

    def __exit__(self, *_):
        try:
            self.doc.unlockControllers()
        finally:
            self.manager.leaveUndoContext()


# ------------------------------------------------------- whole documents

def convert_mathtype(ctx, doc):
    """MathType objects -> editable equations.  -> (count, warnings, errors)"""
    done, warnings, errors = 0, set(), []
    with MathEngine(ctx) as engine, Undo(doc, tr("Convert equation objects")):
        for obj in objects(doc):
            if is_picture(obj) or is_math(obj) or not is_mathtype(ole_bytes(doc, obj)):
                continue
            try:
                notes = replace_object(ctx, doc, obj, object_tree(engine, doc, obj))[1]
            except Exception as e:      # leave this one as it is
                errors.append("%s: %s" % (obj.Name, tr(str(e))))
                continue
            warnings.update(notes)
            done += 1
        for obj, data in left_as_pictures(ctx, doc):
            try:
                warnings.update(replace_object(ctx, doc, obj, read_equation(data))[1])
                done += 1
            except Exception as e:
                errors.append("%s: %s" % (obj.Name, tr(str(e))))
    return done, sorted(warnings), errors


def format_equations(ctx, doc, targets, style):
    """Give equations (not MathType objects) another look.  -> (count, warnings, errors)"""
    done, warnings, errors = 0, set(), []
    with MathEngine(ctx) as engine, Undo(doc, tr("Format equations")):
        for obj in targets:
            if not (is_picture(obj) or is_math(obj)):
                continue
            try:
                tree = object_tree(engine, doc, obj)
                if tree is None:
                    raise MtefError("the text kept with this equation is damaged")
                warnings.update(replace_object(ctx, doc, obj, uncoloured(tree), style)[1])
                done += 1
            except Exception as e:
                errors.append("%s: %s" % (obj.Name, tr(str(e))))
    return done, sorted(warnings), errors


def convert_math(ctx, doc, to_math, targets=None):
    """Equations of any kind -> formulas of LibreOffice Math, or those -> equations in the
    chosen look.  -> (count, warnings, errors)"""
    done, warnings, errors = 0, set(), []
    look = settings.look_for(settings.load(ctx), "math" if to_math else "object")
    with MathEngine(ctx) as engine, Undo(doc, tr("Convert equations")):
        for obj in objects(doc) if targets is None else targets:
            if is_math(obj) == to_math or (to_math and not is_equation(doc, obj)):
                continue
            try:
                tree = object_tree(engine, doc, obj)
                if tree is None:
                    raise MtefError("the text kept with this equation is damaged")
                style = dict(style_of(ctx, doc, obj), look=look)
                warnings.update(replace_object(ctx, doc, obj, tree, style)[1])
                done += 1
            except Exception as e:      # leave this one as it is
                errors.append("%s: %s" % (obj.Name, tr(str(e))))
    return done, sorted(warnings), errors


def latex_to_formulas(ctx, doc, selection=None, at=None, look=None):
    """$...$, $$...$$, \\(...\\), \\[...\\], [tex]...[/tex] -> equations.  -> (count, errors)

    selection: convert only inside this range; at: only the LaTeX around this place;
    look: another than the settings say, such as "math" for formulas of LibreOffice Math."""
    chosen = settings.load(ctx)
    style = dict(current_style(ctx), look=look or settings.look_for(chosen, settings.made(chosen)))
    from .numbering import lay_out
    search = doc.createSearchDescriptor()
    search.SearchRegularExpression = True
    search.SearchString = _LATEX
    found = doc.findAll(search)
    ranges = [found.getByIndex(i) for i in range(found.getCount())]
    done, errors, inputs = 0, [], _input_fields(doc)
    with Undo(doc, tr("LaTeX to formulas")):
        for r in reversed(ranges):
            if selection is not None and not _inside(r, selection):
                continue
            if at is not None and not _inside(at, r):
                continue
            source = r.getString()
            if not source:
                continue
            try:
                if protected(r):
                    raise LatexError(tr("this part of the document is protected"))
                if not _only_text(r) or any(_inside(r, f) for f in inputs):
                    raise LatexError(tr("there is more than text in it, so it was left as it is"))
                tree = from_latex(source)
            except LatexError as e:
                errors.append("%s: %s" % (source[:60], e))
                continue
            display = source[:2] in ("$$", "\\[") or (
                source[0] == "[" and paragraph_at(r).getString().strip() == source.strip())
            large = display or "\\displaystyle" in source[:16]
            text = r.getText()
            # Before the last character, so that a bookmark or comment around the source is around the equation.
            place = text.createTextCursorByRange(r.getEnd())
            place.goLeft(1, False)
            try:
                obj = insert_equation(ctx, doc, place, tree, large, style)[0]
            except (LatexError, MtefError) as e:
                errors.append("%s: %s" % (source[:60], e))
                continue
            # The source goes only when the equation is there.
            old = text.createTextCursorByRange(obj.getAnchor().getStart())
            old.goLeft(len(source) - 1, True)       # counts characters, also those outside the BMP
            last = text.createTextCursorByRange(obj.getAnchor().getStart())
            last.goRight(1, False)                  # over the equation
            last.goRight(1, True)
            if old.getString() + last.getString() != source:
                text.removeTextContent(obj)
                errors.append("%s: %s" % (source[:60], tr("there is more than text in it, so it was left as it is")))
                continue
            last.setString("")
            old.setString("")
            if display and re.fullmatch(r"\s*[.,;:]?\s*",
                                        paragraph_at(obj.getAnchor()).getString()):
                lay_out(doc, obj.getAnchor())
            done += 1
    return done, errors[::-1]


def _input_fields(doc):
    """The places a user fills in.  They hold text, and nothing else may be put there."""
    fields, found = doc.getTextFields().createEnumeration(), []
    while fields.hasMoreElements():
        field = fields.nextElement()
        if field.supportsService("com.sun.star.text.TextField.Input"):
            found.append(field.getAnchor())
    return found


def _only_text(rng):
    """No field, note, picture or tracked change in this range?  All of it may be a tracked insertion."""
    text, begun, over = rng.getText(), False, False
    paragraphs = text.createTextCursorByRange(rng).createEnumeration()
    while paragraphs.hasMoreElements():
        portions = paragraphs.nextElement().createEnumeration()
        while portions.hasMoreElements():
            portion = portions.nextElement()
            kind = portion.TextPortionType
            if kind == "Text" and portion.getString():
                if over:
                    return False
                begun = True
            elif kind == "Redline":         # where a change begins or ends; one beside the text is another's
                if portion.IsStart if begun else not portion.IsStart:
                    pass
                elif portion.RedlineType != "Insert":
                    return False
                over = begun
            elif kind == "Bookmark":        # one at an end stays
                place = portion.Bookmark.getAnchor()
                place = place.getStart() if portion.IsStart else place.getEnd()
                if text.compareRegionStarts(rng.getStart(), place) and text.compareRegionStarts(rng.getEnd(), place):
                    return False
            elif kind not in ("Text", "SoftPageBreak"):
                return False
    return True


def protected(rng):
    """Is this in a section or table cell that the user may not change?"""
    section = rng.TextSection
    while section is not None:
        if section.IsProtected:
            return True
        section = section.getParentSection()
    return rng.Cell is not None and rng.Cell.IsProtected


def _inside(r, selection):
    text = selection.getText()
    try:
        return text.compareRegionStarts(selection, r) >= 0 \
            and text.compareRegionEnds(r, selection) >= 0
    except Exception:           # different text (frame, table cell ...)
        return False


def paragraph_at(rng):
    cursor = rng.getText().createTextCursorByRange(rng.getStart())
    cursor.gotoStartOfParagraph(False)
    cursor.gotoEndOfParagraph(True)
    return cursor


def is_display(rng):
    """True when the paragraph holds only equations, punctuation and a number like (2.1)."""
    number = r"[(\[{<]?(?:[A-Z][.-])?[\d.-]+[)\]}>]?"
    return re.fullmatch(r"\s*(%s\s+)?[.,;:]?\s*(%s)?\s*" % (number, number),
                        paragraph_at(rng).getString()) is not None


def shown_large(obj):
    """Display style (large fractions and sums) instead of the style for text.

    MathType and LibreOffice Math draw every equation large."""
    return not is_picture(obj) or picture_style(obj)["display"]


def _larger(ctx, tree, large):
    """Is this equation, inside a paragraph, larger than LaTeX would make it there?"""
    if large:
        sizes = [(p.width, p.height) for p in
                 (typeset(ctx, tree, "latex", 10, display=d) for d in (True, False))]
        return any(abs(a - b) > 1 for a, b in zip(*sizes))
    return False


def object_tree(engine, doc, obj):
    """Tree of any equation object; None when obj is not an equation."""
    if is_picture(obj):
        return picture_tree(obj)
    if is_math(obj):
        return engine.tree(obj.getEmbeddedObject().Formula)
    data = ole_bytes(doc, obj)
    if not is_mathtype(data):
        return None
    try:
        return read_equation(data)
    except UnsupportedVersion:
        return engine.tree(engine.old_mathtype(data))


def formulas_to_latex(ctx, doc, targets=None):
    """Equations -> LaTeX source text: the targets, or all of the kind in the settings.  -> (count, errors)"""
    done, errors, chosen = 0, [], settings.load(ctx)
    if targets is None:
        targets = [o for o in objects(doc) if chosen["take"] not in ("object", "math")
                   or is_math(o) == (chosen["take"] == "math")]
    with MathEngine(ctx) as engine, Undo(doc, tr("Formulas to LaTeX")):
        for obj in targets:
            try:
                tree = object_tree(engine, doc, obj)
                if tree is None:
                    continue
                source = to_latex(tree)
            except Exception as e:
                errors.append("%s: %s" % (obj.Name, tr(str(e))))
                continue
            anchor = obj.getAnchor()
            if protected(anchor):
                errors.append("%s: %s" % (obj.Name, tr("this part of the document is protected")))
                continue
            alone = is_display(anchor)
            if chosen["marks"] == "tex" and paragraph_at(anchor).getString().strip():
                alone = False       # [tex] says nothing about a line of its own beside other text
            if not alone and _larger(ctx, tree, shown_large(obj)):
                source = "\\displaystyle " + source
            before, after = settings.MARKS.get(chosen["marks"], settings.MARKS["dollar"])[alone]
            anchor.getText().insertString(anchor.getStart(), before + source + after, False)
            anchor.getText().removeTextContent(obj)
            done += 1
    return done, errors


def _export(ctx, doc, path, make):
    """Save a DOCX copy with other equations.  -> (count, errors).  The open document is not changed.

    make(copy, obj, tree, MathType data or None) -> docx.Equation or docx.WordEquation"""
    errors, equations = [], {}
    with MathEngine(ctx) as engine:
        odt, plain = (os.path.join(engine.dir, n) for n in ("copy.odt", "copy.docx"))
        doc.storeToURL(uno.systemPathToFileUrl(odt), (prop("FilterName", "writer8"),))
        copy = engine.desktop.loadComponentFromURL(
            uno.systemPathToFileUrl(odt), "_blank", 0, (prop("Hidden", True),))
        try:
            for obj in objects(copy):
                try:
                    own = is_picture(obj) or is_math(obj)
                    data = None if own else ole_bytes(copy, obj)
                    if not own and not is_mathtype(data):
                        continue
                    tree = object_tree(engine, copy, obj)
                    if tree is None:
                        continue
                    made = make(copy, obj, tree, data)
                except Exception as e:
                    errors.append("%s: %s" % (obj.Name, tr(str(e))))
                    continue
                n = len(equations) + 1
                equations[n] = made
                anchor = obj.getAnchor()
                anchor.getText().insertString(anchor.getStart(), docx.MARK % n, False)
                anchor.getText().removeTextContent(obj)
            copy.storeToURL(uno.systemPathToFileUrl(plain),
                            (prop("FilterName", "MS Word 2007 XML"),))
        finally:
            copy.close(True)
        docx.insert_equations(plain, path, equations)
    return len(equations), errors


def export_docx(ctx, doc, path):
    """Save a DOCX copy whose equations are MathType objects.  -> (count, errors)"""
    def make(copy, obj, tree, data):
        anchor = obj.getAnchor()
        style = dict(style_of(ctx, copy, obj), display=shown_large(obj))
        if style["look"] == "math":
            style["look"] = "mathtype"
        style["size"] = style["size"] or text_size(anchor)
        ole = data or write_ole(_tinted(tree, style["colour"]), not is_display(anchor),
                                style["size"])
        shown = typeset(ctx, tree, style["look"], style["size"], style["colour"],
                        style["display"], half_point=True)
        # The picture keeps the equation too, for when Word loses the object.
        return docx.Equation(ole, add_mtef_to_wmf(shown.wmf(), extract_mtef(ole)), shown.width, shown.height, shown.descent)
    return _export(ctx, doc, path, make)


def export_word_equations(ctx, doc, path):
    """Save a DOCX copy whose equations are Word's own.  -> (count, errors)"""
    if to_omml is None:
        return _export_by_libreoffice(ctx, doc, path)

    def make(copy, obj, tree, data):
        style, look = style_of(ctx, copy, obj), {}
        if is_picture(obj) and abs(style["size"] - text_size(obj.getAnchor())) > .1:
            look["size"] = style["size"]
        if style["colour"] != "000000":
            look["colour"] = style["colour"]
        return docx.WordEquation(to_omml(tree, **look))
    return _export(ctx, doc, path, make)


def _export_by_libreoffice(ctx, doc, path):
    """The same without the Rust library.  LibreOffice's writer loses the limits of integrals."""
    with MathEngine(ctx) as engine:
        odt, plain = (os.path.join(engine.dir, n) for n in ("copy.odt", "copy.docx"))
        doc.storeToURL(uno.systemPathToFileUrl(odt), (prop("FilterName", "writer8"),))
        copy = engine.desktop.loadComponentFromURL(
            uno.systemPathToFileUrl(odt), "_blank", 0, (prop("Hidden", True),))
        try:
            errors = convert_mathtype(ctx, copy)[2]
            own = {}                        # by colour; a converted one no longer tells its own
            for o in objects(copy):
                if is_picture(o):
                    own.setdefault(picture_style(o)["colour"], []).append(o)
            count = sum(1 for o in objects(copy) if is_math(o))
            for look, items in own.items():
                done, _, failed = format_equations(
                    ctx, copy, items, {"look": "math", "size": 0, "colour": look})
                count += done
                errors += failed
            copy.storeToURL(uno.systemPathToFileUrl(plain),
                            (prop("FilterName", "MS Word 2007 XML"),))
        finally:
            copy.close(True)
        docx.insert_equations(plain, path, {})
    return count, errors


def export_files(ctx, doc, folder, pattern, kinds, start=1):
    """Write every equation to files.  kinds: svg, png, wmf, tex, mml.  -> (count, errors)"""
    done, errors = 0, []
    digits = max(1, pattern.count("#"))
    with MathEngine(ctx) as engine:
        for obj in in_order(doc, [o for o in objects(doc) if is_equation(doc, o)]):
            number = start + done
            name = re.sub("#+", str(number).zfill(digits), pattern, count=1) \
                if "#" in pattern else "%s%d" % (pattern, number)
            try:
                tree = object_tree(engine, doc, obj)
                style = style_of(ctx, doc, obj)
                display = shown_large(obj)
                look = "mathtype" if style["look"] == "math" else style["look"]
                shown = typeset(ctx, tree, look, style["size"] or 12, style["colour"], display)
                for kind in kinds:
                    if kind == "svg":
                        data = shown.svg().encode("utf-8")
                    elif kind == "png":
                        data = stored(ctx, typeset(    # 300 dots per inch
                            ctx, tree, look, (style["size"] or 12) * 300 / 96,
                            style["colour"], display).svg().encode("utf-8"))
                    elif kind == "wmf":
                        data = add_mtef_to_wmf(
                            shown.wmf(), write_mtef(tree, not display, style["size"] or 12))
                    elif kind == "mml":
                        data = to_mathml(tree, display).encode("utf-8")
                    else:
                        data = (to_latex(tree) + "\n").encode("utf-8")
                    with open(os.path.join(folder, "%s.%s" % (name, kind)), "wb") as f:
                        f.write(data)
                done += 1
            except Exception as e:
                errors.append("%s: %s" % (obj.Name, tr(str(e))))
    return done, errors


def selected_equation(doc):
    """The equation that is selected, or None."""
    chosen = doc.getCurrentController().getSelection()
    if chosen is None or not hasattr(chosen, "supportsService"):
        return None
    if chosen.supportsService("com.sun.star.text.TextEmbeddedObject"):
        return chosen if is_equation(doc, chosen) else None
    return chosen if is_picture(chosen) else None


def equation_touching(doc, place):
    """The equation right before or after the cursor, or None."""
    text = place.getText()
    for obj in objects(doc):
        anchor = obj.getAnchor()
        try:
            if 0 in (text.compareRegionStarts(anchor.getStart(), place),
                     text.compareRegionStarts(anchor.getEnd(), place)) and is_equation(doc, obj):
                return obj
        except Exception:               # in another text
            continue
    return None


def neighbour(doc, forward):
    """Next or previous equation in the main text, seen from the cursor."""
    text, chosen = doc.getText(), selected_equation(doc)
    items = in_order(doc, [o for o in objects(doc) if is_equation(doc, o)])
    if not items:
        return None
    if chosen is not None:
        names = [o.Name for o in items]
        i = names.index(chosen.Name) if chosen.Name in names else 0
        return items[(i + (1 if forward else -1)) % len(items)]
    place = doc.getCurrentController().getViewCursor()
    for obj in items if forward else reversed(items):
        try:
            order = text.compareRegionStarts(obj.getAnchor(), place.getStart())
        except Exception:
            continue
        if (order <= 0) if forward else (order > 0):
            return obj
    return items[0 if forward else -1]


def in_order(doc, items):
    """Equations in reading order; those outside the main text come last."""
    import functools
    text = doc.getText()

    def compare(a, b):
        try:
            return -text.compareRegionStarts(a.getAnchor(), b.getAnchor())
        except Exception:
            return 0

    def in_text(o):
        try:
            text.compareRegionStarts(o.getAnchor(), text.getStart())
            return True
        except Exception:
            return False
    main = [o for o in items if in_text(o)]
    return sorted(main, key=functools.cmp_to_key(compare)) + \
        [o for o in items if o not in main]
