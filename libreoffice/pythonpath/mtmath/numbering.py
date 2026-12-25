"""Equation numbers and references to them.

Both are ordinary Writer fields: a number is a "Number range" field of the
sequence Equation and a reference is a cross-reference to it.  They follow when
equations are moved, and become SEQ and REF fields in Word.
"""
import re

import uno
from com.sun.star.style import TabStop
from com.sun.star.style.NumberingType import ARABIC, NUMBER_NONE
from com.sun.star.style.ParagraphAdjust import CENTER as CENTER_LINE, LEFT
from com.sun.star.style.TabAlign import CENTER, RIGHT
from com.sun.star.text.ControlCharacter import PARAGRAPH_BREAK
from com.sun.star.text.ReferenceFieldPart import ONLY_SEQUENCE_NUMBER
from com.sun.star.text.ReferenceFieldSource import SEQUENCE_FIELD
from com.sun.star.text.SetVariableType import SEQUENCE

from .i18n import tr
from .office import Undo, insert_equation, is_equation, objects, paragraph_at

SEQUENCE_NAME = "Equation"
STYLE = "MTDisplayEquation"             # the name MathType uses for this layout
_MASTER = "com.sun.star.text.FieldMaster.SetExpression."
_DISPLAY = re.compile(r"\s*[.,;:]?\s*")


# ------------------------------------------------------------- reading

def _is_number(field):
    return field.supportsService("com.sun.star.text.TextField.SetExpression") \
        and field.getTextFieldMaster().SubType == SEQUENCE \
        and field.getTextFieldMaster().Name == SEQUENCE_NAME


def numbers(doc):
    """All equation numbers in the document, in order."""
    fields = doc.getTextFields().createEnumeration()
    found = []
    while fields.hasMoreElements():
        field = fields.nextElement()
        if _is_number(field):
            found.append(field)
    return sorted(found, key=lambda f: _order(f.getPresentation(False)))


def _order(text):
    return [int(n) for n in re.findall(r"\d+", text)]


def number_in_paragraph(rng):
    """The equation number in the paragraph of rng, or None."""
    paragraphs = paragraph_at(rng).createEnumeration()
    while paragraphs.hasMoreElements():
        portions = paragraphs.nextElement().createEnumeration()
        while portions.hasMoreElements():
            portion = portions.nextElement()
            if portion.TextPortionType == "TextField" and _is_number(portion.TextField):
                return portion.TextField
    return None


def is_display(rng):
    """True when the paragraph holds nothing but equations (and punctuation)."""
    return _DISPLAY.fullmatch(paragraph_at(rng).getString()) is not None


# ------------------------------------------------------------- layout

def _column_width(doc, rng):
    """Text width at rng, or None in table cells, frames and notes."""
    if not rng.getText().supportsService("com.sun.star.text.Text") or \
            rng.getText().getImplementationName() != doc.getText().getImplementationName():
        return None
    styles = doc.getStyleFamilies().getByName("PageStyles")
    name = rng.PageStyleName
    page = styles.getByName(name if name and styles.hasByName(name) else "Standard")
    width = page.Width - page.LeftMargin - page.RightMargin
    columns = [page.TextColumns]
    if rng.TextSection is not None:
        columns.append(rng.TextSection.TextColumns)
    for c in columns:
        n = c.getColumnCount()
        if n > 1:
            width = (width - c.AutomaticDistance * (n - 1)) // n
    return width


def _set_tabs(target, width):
    stops = []
    for position, align in ((width // 2, CENTER), (width, RIGHT)):
        stop = TabStop()
        stop.Position, stop.Alignment = position, align
        stop.DecimalChar, stop.FillChar = ".", " "
        stops.append(stop)
    uno.invoke(target, "setPropertyValue", (
        "ParaTabStops", uno.Any("[]com.sun.star.style.TabStop", tuple(stops))))


def _apply_layout(doc, paragraph, width):
    """Equation centred, number at the right margin."""
    styles = doc.getStyleFamilies().getByName("ParagraphStyles")
    if not styles.hasByName(STYLE):
        style = doc.createInstance("com.sun.star.style.ParagraphStyle")
        styles.insertByName(STYLE, style)
        style.setParentStyle("Standard")
        style.ParaAdjust = LEFT
        style.ParaFirstLineIndent = style.ParaLeftMargin = style.ParaRightMargin = 0
        style.ParaTopMargin = style.ParaBottomMargin = 212      # 6 pt, about as LaTeX
        _set_tabs(style, width)
    paragraph.ParaStyleName = STYLE
    for name in ("ParaAdjust", "ParaTabStops", "ParaLeftMargin", "ParaRightMargin",
                 "ParaFirstLineIndent"):
        paragraph.setPropertyToDefault(name)
    if abs(max(t.Position for t in paragraph.ParaTabStops) - width) > 5:
        _set_tabs(paragraph, width)     # other page format or columns


# ------------------------------------------------------------- numbers

def _master(doc):
    masters = doc.getTextFieldMasters()
    if masters.hasByName(_MASTER + SEQUENCE_NAME):
        return masters.getByName(_MASTER + SEQUENCE_NAME)
    master = doc.createInstance("com.sun.star.text.FieldMaster.SetExpression")
    master.Name = SEQUENCE_NAME
    master.SubType = SEQUENCE
    return master


def _new_number(doc):
    field = doc.createInstance("com.sun.star.text.TextField.SetExpression")
    field.NumberingType = ARABIC
    field.Content = SEQUENCE_NAME + "+1"
    field.attachTextFieldMaster(_master(doc))
    return field


def _brackets(chosen):
    pair = chosen["brackets"]
    return (pair[0], pair[1]) if len(pair) == 2 else ("", "")


def use_chapters(doc, chapters):
    """Number by chapter, as (2.1).  -> False when the headings have no numbers."""
    master = _master(doc)
    master.ChapterNumberingLevel = 0 if chapters else -1
    master.NumberingSeparator = "."
    return not chapters or any(
        p.Name == "NumberingType" and p.Value != NUMBER_NONE
        for p in doc.getChapterNumberingRules().getByIndex(0))


def add_number(doc, rng, chosen, left=False):
    """Number the display equation in the paragraph of rng.

    chosen: the settings; left puts the number at the left margin."""
    if not numbers(doc):
        use_chapters(doc, chosen["chapters"])
    before, after = _brackets(chosen)
    text = rng.getText()
    width = _column_width(doc, paragraph_at(rng))
    if width:
        _apply_layout(doc, paragraph_at(rng), width)
        if not paragraph_at(rng).getString().startswith("\t"):
            text.insertString(paragraph_at(rng).getStart(), "\t", False)
    gap = "\t" if width else "\u2003"

    at = paragraph_at(rng)
    if left:
        at.collapseToStart()
        if not width:
            text.insertString(at, gap, False)
            at.gotoStartOfParagraph(False)
    else:
        at.collapseToEnd()
        text.insertString(at, gap, False)
        at.collapseToEnd()
    field = _new_number(doc)
    text.insertString(at, before, False)
    at.collapseToEnd()
    text.insertTextContent(at, field, False)
    at.collapseToEnd()
    text.insertString(at, after, False)
    return field


def lay_out(doc, rng):
    """Centre an equation without a number, ready to get one later."""
    width = _column_width(doc, paragraph_at(rng))
    if width:
        _apply_layout(doc, paragraph_at(rng), width)
        if not paragraph_at(rng).getString().startswith("\t"):
            rng.getText().insertString(paragraph_at(rng).getStart(), "\t", False)
    else:
        paragraph_at(rng).ParaAdjust = CENTER_LINE


def number_equation(doc, rng, chosen, left=False):
    """-> "done", "numbered" (already) or "inline" (text around it)."""
    if number_in_paragraph(rng) is not None:
        return "numbered"
    if not is_display(rng):
        return "inline"
    with Undo(doc, tr("Number equation")):
        add_number(doc, rng, chosen, left)
        refresh(doc)
    return "done"


def number_all(doc, chosen):
    """Number every equation that stands on its own line.  -> count"""
    done = 0
    with Undo(doc, tr("Number equations")):
        for obj in objects(doc):
            if not is_equation(doc, obj):
                continue
            anchor = obj.getAnchor()
            if number_in_paragraph(anchor) is None and is_display(anchor):
                add_number(doc, anchor, chosen)
                done += 1
        refresh(doc)
    return done


def insert_display(ctx, doc, cursor, tree, chosen, number=None, style=None):
    """Insert an equation in its own paragraph.  number: None, "right" or "left"."""
    text = cursor.getText()
    at = text.createTextCursorByRange(cursor.getStart())
    if not at.isStartOfParagraph():
        text.insertControlCharacter(at, PARAGRAPH_BREAK, False)
    if not at.isEndOfParagraph():
        text.insertControlCharacter(at, PARAGRAPH_BREAK, False)
        at.goLeft(1, False)
    obj, warnings = insert_equation(ctx, doc, at, tree, True, style)
    if number:
        add_number(doc, obj.getAnchor(), chosen, number == "left")
        refresh(doc)
    else:
        lay_out(doc, obj.getAnchor())
    return obj, warnings


def format_numbers(doc, chosen):
    """Give existing numbers and references other brackets.  -> as use_chapters"""
    with Undo(doc, tr("Format equation numbers")):
        fields = doc.getTextFields().createEnumeration()
        found = []
        while fields.hasMoreElements():
            field = fields.nextElement()
            if _is_number(field) or _is_reference(field):
                found.append(field)
        for field in found:
            _rebracket(field.getAnchor(), *_brackets(chosen))
        numbered = use_chapters(doc, chosen["chapters"])
        refresh(doc)
    return numbered


def _rebracket(anchor, before, after):
    text = anchor.getText()
    for place, new, known, move in ((anchor.getStart(), before, "([{<", "goLeft"),
                                    (anchor.getEnd(), after, ")]}>", "goRight")):
        cursor = text.createTextCursorByRange(place)
        getattr(cursor, move)(1, True)
        if not cursor.getString() or cursor.getString() not in known:
            cursor = text.createTextCursorByRange(place)
        if cursor.getString() != new:
            cursor.setString(new)


# ------------------------------------------------------------- references

def equation_beside(doc, rng):
    """The equation object in the paragraph of rng, or None."""
    here = paragraph_at(rng)
    text = here.getText()
    for obj in objects(doc):
        anchor = obj.getAnchor()
        try:
            if text.compareRegionStarts(here, anchor) >= 0 \
                    and text.compareRegionEnds(anchor, here) >= 0 \
                    and is_equation(doc, obj):
                return obj
        except Exception:               # in another text (cell, frame ...)
            continue
    return None


def _is_reference(field):
    return field.supportsService("com.sun.star.text.TextField.GetReference") \
        and field.ReferenceFieldSource == SEQUENCE_FIELD and field.SourceName == SEQUENCE_NAME


def insert_reference(doc, cursor, field, chosen):
    """Insert "(n)" that follows the number."""
    before, after = _brackets(chosen)
    ref = doc.createInstance("com.sun.star.text.TextField.GetReference")
    ref.ReferenceFieldSource = SEQUENCE_FIELD
    ref.SourceName = SEQUENCE_NAME
    ref.SequenceNumber = field.SequenceValue
    ref.ReferenceFieldPart = ONLY_SEQUENCE_NUMBER
    text = cursor.getText()
    at = text.createTextCursorByRange(cursor.getStart())
    with Undo(doc, tr("Equation reference")):
        text.insertString(at, before, False)
        at.collapseToEnd()
        text.insertTextContent(at, ref, False)
        at.collapseToEnd()
        text.insertString(at, after, False)
        refresh(doc)
    return ref


def refresh(doc):
    doc.getTextFields().refresh()
