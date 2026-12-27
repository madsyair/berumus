"""Equation numbers and references to them.

Both are ordinary Writer fields: a number is a "Number range" field of the
sequence Equation, with the number of its chapter as text in front and a bookmark
around the two; a reference is a cross-reference to that bookmark.  They become SEQ
and REF fields in Word, the same as those of the Word add-in.
"""
import random
import re

import uno
from com.sun.star.style import TabStop
from com.sun.star.style.NumberingType import (
    ARABIC, CHARS_LOWER_LETTER, CHARS_LOWER_LETTER_N, CHARS_UPPER_LETTER, CHARS_UPPER_LETTER_N,
    ROMAN_LOWER, ROMAN_UPPER)
from com.sun.star.style.ParagraphAdjust import CENTER as CENTER_LINE, LEFT
from com.sun.star.style.TabAlign import CENTER, RIGHT
from com.sun.star.text.ControlCharacter import PARAGRAPH_BREAK
from com.sun.star.text.ReferenceFieldPart import TEXT
from com.sun.star.text.ReferenceFieldSource import BOOKMARK, SEQUENCE_FIELD
from com.sun.star.text.SetVariableType import SEQUENCE

from .counting import count_numbers, is_prefix, point_name, read_point, read_prefix, roman
from .i18n import Refused, tr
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


def _items(enumerable):
    items = enumerable.createEnumeration()
    while items.hasMoreElements():
        yield items.nextElement()


_TYPED = re.compile(r"(?:^|[(\[{<\s])((?:(?:\d{1,3}|[A-Z])[.-]){1,2})$")
_FRAME = "com.sun.star.text.TextFrame"
_OBJECT = "\ufffc"                      # stands for a picture, a note or whatever else is no text
_HOLDERS = ("Frame", "TextContent", "Footnote", "Annotation", "ControlCharacter", "ContentControl")


def read(doc):
    """What counts for the numbers, in the order of the text; see counting.py.

    A number comes with its field, its bookmark or None, the prefix it shows and the
    range of that prefix (None where the program itself puts the chapter in front)."""
    events = []
    chapters = _master(doc).ChapterNumberingLevel >= 0      # as made up to version 0.6
    _read_text(doc.getText(), events, chapters)
    return events


def _read_text(text, events, chapters):
    for paragraph in _items(text):
        if paragraph.supportsService("com.sun.star.text.TextTable"):
            for name in sorted(paragraph.getCellNames(), key=_cell):
                _read_text(paragraph.getCellByName(name), events, chapters)
            continue
        if paragraph.OutlineLevel in (1, 2) and paragraph.getString().strip():
            events.append(_heading(paragraph))
        for frame in _items_of(paragraph):
            _read_text(frame.getText(), events, chapters)
        open_marks, before = [], ""
        for portion in _items(paragraph):
            kind = portion.TextPortionType
            if kind == "Bookmark":
                name = portion.Bookmark.getName()
                if name.startswith("Eq_"):
                    if portion.IsStart:
                        open_marks.append((name, len(before), portion.Bookmark))
                    else:
                        open_marks = [m for m in open_marks if m[0] != name]
                elif portion.IsStart and read_point(name):
                    events.append(dict(read_point(name), name=name, text=paragraph.getString()))
            elif kind == "Frame":
                for frame in _items_of(portion):
                    _read_text(frame.getText(), events, chapters)
            elif kind == "TextField" and _is_number(portion.TextField):
                events.append(_number(portion.TextField, open_marks, before, chapters))
            before += portion.getString() or _OBJECT * (kind in _HOLDERS)


def _items_of(place):
    """The text frames that are anchored here."""
    return [c for c in _items(_Contents(place)) if c.supportsService(_FRAME)]


class _Contents:
    def __init__(self, place):
        self.place = place

    def createEnumeration(self):
        return self.place.createContentEnumeration("com.sun.star.text.TextContent")


def _cell(name):
    letters = name.rstrip("0123456789")
    return int(name[len(letters):] or 0) if letters.isalpha() else 0, len(letters), letters


def _heading(paragraph):
    label, letters, value = "", False, 0
    if paragraph.NumberingIsNumber and paragraph.NumberingRules is not None:
        label = paragraph.ListLabelString
        found = re.search(r"(?:^|[^A-Za-z0-9])(\d+|[A-Za-z]+)[^A-Za-z0-9]*$", label)
        if found:
            kind = next((p.Value for p in paragraph.NumberingRules.getByIndex(
                paragraph.NumberingLevel) if p.Name == "NumberingType"), ARABIC)
            shown = found.group(1)
            if shown.isdigit():
                value = int(shown)
            elif kind in (ROMAN_UPPER, ROMAN_LOWER):
                value = roman(shown)
            elif kind in (CHARS_UPPER_LETTER, CHARS_LOWER_LETTER, CHARS_UPPER_LETTER_N,
                          CHARS_LOWER_LETTER_N) and len(shown) == 1:
                value, letters = ord(shown.upper()) - 64, True
    return {"heading": paragraph.OutlineLevel, "text": paragraph.getString(), "list": value,
            "letters": letters}


def _number(field, marks, before, chapters):
    # A bookmark of a number holds nothing else; what a user marked with more in it stays as it is.
    mark = next((m for m in reversed(marks) if is_prefix(before[m[1]:])), None)
    start = int(field.Content) if field.Content.isdigit() else 0
    event = {"number": True, "field": field, "mark": mark and mark[0], "typed": 0,
             "bookmark": mark and mark[2], "start": start}
    if mark:
        event["prefix"] = before[mark[1]:]
    else:
        typed = _TYPED.search(before)
        event["prefix"] = typed.group(1) if typed else ""
        event["typed"] = len(event["prefix"])
    if chapters and not event["prefix"]:
        event["prefix"] = re.sub(r"\d+$", "", field.getPresentation(False))
    return event


def numbers(doc):
    """All equation numbers in the document, in order."""
    return [e["field"] for e in read(doc) if e.get("number")]


def label(event):
    """The whole number, such as 2.3.1."""
    shown = event["field"].getPresentation(False)
    return shown if shown.startswith(event["prefix"]) and event["prefix"] \
        else event["prefix"] + shown


def document_format(events):
    """How the numbers of the document look, or {} when it has none."""
    first = next((e for e in events if e.get("number")), None)
    if first is None:
        return {}
    chosen = read_prefix(first["prefix"])
    chosen["brackets"] = _around(*_ends(first))
    return chosen


def demand(events, chosen):
    """Numbers by chapter or section need chapters or sections."""
    found = count_numbers(events, chosen["by"], chosen["separator"])
    if chosen["by"] and not found["chapters"]:
        raise Refused(tr(
            "This document has no chapters yet. Give the chapter titles the style Heading 1, "
            "set a chapter number with \"Set chapter and section number here…\", or choose "
            "continuous numbers."))
    if chosen["by"] > 1 and not found["sections"]:
        raise Refused(tr(
            "This document has no sections yet. Give their titles the style Heading 2, set a "
            "section number with \"Set chapter and section number here…\", or number by chapter."))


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


def _ends(event):
    """The places before and after a number, with the chapter in front of it."""
    anchor = event["field"].getAnchor()
    if event["bookmark"] is not None:
        return event["bookmark"].getAnchor().getStart(), anchor.getEnd()
    start = anchor.getText().createTextCursorByRange(anchor.getStart())
    if event["typed"]:
        start.goLeft(event["typed"], False)
    return start.getStart(), anchor.getEnd()


def _around(start, end):
    """The brackets right around a place: "()", or "" when there is no pair."""
    text = start.getText()
    before, after = text.createTextCursorByRange(start), text.createTextCursorByRange(end)
    before.goLeft(1, True)
    after.goRight(1, True)
    pair = before.getString() + after.getString()
    return pair if pair in ("()", "[]", "{}", "<>") else ""


def _rebracket(start, end, brackets):
    """-> was there anything to change"""
    old = _around(start, end)
    if old == brackets:
        return False
    text = start.getText()
    for place, new, move in ((end, brackets[1:], "goRight"), (start, brackets[:1], "goLeft")):
        cursor = text.createTextCursorByRange(place)
        if old:
            getattr(cursor, move)(1, True)
        cursor.setString(new)
    return True


def _references(doc):
    """[(field, bookmark name or None, number of the field it points to)]"""
    found = []
    for field in _items(doc.getTextFields()):
        if field.supportsService("com.sun.star.text.TextField.GetReference"):
            if field.ReferenceFieldSource == SEQUENCE_FIELD and field.SourceName == SEQUENCE_NAME:
                found.append((field, None, field.SequenceNumber))
            elif field.ReferenceFieldSource == BOOKMARK and field.SourceName.startswith("Eq_"):
                found.append((field, field.SourceName, None))
    return found


def renumber(doc, chosen=None, strict=False):
    """Count again, in the format of the document or a new one, and update the references.
    -> how many numbers

    What takes the place of another number is not recorded as a change: the one that is struck out
    would be counted and shown as well.  What is only added is recorded, if the user wants that."""
    recorded = doc.RecordChanges
    try:
        return _renumber(doc, chosen, strict, recorded)
    finally:
        if doc.RecordChanges != recorded:
            doc.RecordChanges = recorded


def _renumber(doc, chosen, strict, recorded):
    events = read(doc)
    old = document_format(events)
    chosen = dict(chosen or {"by": 0, "separator": ".", "brackets": "()"}, **({} if chosen else old))
    if strict:
        demand(events, chosen)
    found = [e for e in events if e.get("number")]
    counted = count_numbers(events, chosen["by"], chosen["separator"])["numbers"]
    references = _references(doc)
    _master(doc).ChapterNumberingLevel = -1
    marks = {}
    for event, new in zip(found, counted):
        field = event["field"]
        content = str(new["n"]) if new["restart"] or new["start"] else SEQUENCE_NAME + "+1"
        if field.Content != content:
            field.Content = content
        start, end = _ends(event)
        text = start.getText()
        prefix, name = new["prefix"], event["mark"] or "Eq_%x" % random.getrandbits(40)
        cursor = text.createTextCursorByRange(start)
        cursor.gotoRange(field.getAnchor().getStart(), True)
        changed = event["mark"] is None
        there = "" if cursor.isCollapsed() else cursor.getString()  # a cursor before a field can give that
        if recorded:
            added = there in ("", prefix) \
                and _around(cursor.getStart(), field.getAnchor().getEnd()) in ("", chosen["brackets"])
            if doc.RecordChanges != added:
                doc.RecordChanges = added
        if there != prefix:
            cursor.setString(prefix)
            changed = True

        def start():
            at = text.createTextCursorByRange(field.getAnchor().getStart())
            at.goLeft(len(prefix), False)
            return at

        changed = _rebracket(start(), field.getAnchor().getEnd(), chosen["brackets"]) or changed
        if changed:                     # what is put in at its ends can get into the bookmark
            if event["bookmark"] is not None:
                text.removeTextContent(event["bookmark"])
            around = start()
            around.gotoRange(field.getAnchor().getEnd(), True)
            mark = doc.createInstance("com.sun.star.text.Bookmark")
            mark.setName(name)
            text.insertTextContent(around, mark, True)
        marks[field.SequenceValue] = name
    for field, name, value in references:
        if name is None:
            if value not in marks:
                continue
            field = _replace_reference(doc, field, marks[value])
        anchor = field.getAnchor()
        # Where the user took the brackets away they stay away.
        if old and _around(anchor.getStart(), anchor.getEnd()) == old["brackets"] != chosen["brackets"]:
            if recorded:
                doc.RecordChanges = False
            _rebracket(anchor.getStart(), anchor.getEnd(), chosen["brackets"])
    doc.getTextFields().refresh()
    return len(found)


def _new_reference(doc, name):
    ref = doc.createInstance("com.sun.star.text.TextField.GetReference")
    ref.ReferenceFieldSource = BOOKMARK
    ref.SourceName = name
    ref.ReferenceFieldPart = TEXT
    return ref


def _replace_reference(doc, field, name):
    """A reference as made up to version 0.6 knows only the last part of a number."""
    anchor, ref = field.getAnchor(), _new_reference(doc, name)
    anchor.getText().insertTextContent(anchor, ref, True)
    return ref


# ------------------------------------------------------------- chapters set by hand

def set_point(doc, cursor, chapter, section, chosen):
    """From here on the chapter and section have these numbers; None leaves one as it is.
    -> the format of the numbers, now by chapter or section"""
    text = cursor.getText()
    if text.getImplementationName() != doc.getText().getImplementationName():
        raise Refused(tr("Put the cursor in the main text first."))
    with Undo(doc, tr("Set chapter number")):
        at = text.createTextCursorByRange(cursor.getStart())
        here = paragraph_at(at)
        for portion in [p for p in _items(next(_items(here))) if p.TextPortionType == "Bookmark"]:
            if portion.IsStart and read_point(portion.Bookmark.getName()):
                text.removeTextContent(portion.Bookmark)        # one in a paragraph
        mark = doc.createInstance("com.sun.star.text.Bookmark")
        mark.setName(point_name(chapter, section))
        text.insertTextContent(at, mark, False)
        chosen = dict({k: chosen[k] for k in ("by", "separator", "brackets")},
                      **document_format(read(doc)))
        chosen["by"] = max(chosen["by"], 1 if section is None else 2)
        renumber(doc, chosen)
    return chosen


def points(doc):
    return [e for e in read(doc) if e.get("set")]


def remove_point(doc, name):
    with Undo(doc, tr("Set chapter number")):
        mark = doc.getBookmarks().getByName(name)
        mark.getAnchor().getText().removeTextContent(mark)
        renumber(doc)


def add_number(doc, rng, chosen, left=False):
    """Number the display equation in the paragraph of rng.

    chosen: the settings; left puts the number at the left margin."""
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


def _format(doc, chosen):
    """The format of the document, or the chosen one when it has no numbers yet."""
    events = read(doc)
    known = document_format(events)
    chosen = dict({k: chosen[k] for k in ("by", "separator", "brackets")}, **known)
    if not known:
        demand(events, chosen)
    return chosen


def number_equation(doc, rng, chosen, left=False):
    """-> "done", "numbered" (already) or "inline" (text around it)."""
    if number_in_paragraph(rng) is not None:
        return "numbered"
    if not is_display(rng):
        return "inline"
    chosen = _format(doc, chosen)
    with Undo(doc, tr("Number equation")):
        add_number(doc, rng, chosen, left)
        renumber(doc, chosen)
    return "done"


def number_all(doc, chosen):
    """Number every equation that stands on its own line.  -> count"""
    done = 0
    chosen = _format(doc, chosen)
    with Undo(doc, tr("Number equations")):
        for obj in objects(doc):
            if not is_equation(doc, obj):
                continue
            anchor = obj.getAnchor()
            if number_in_paragraph(anchor) is None and is_display(anchor):
                add_number(doc, anchor, chosen)
                done += 1
        renumber(doc, chosen)
    return done


def insert_display(ctx, doc, cursor, tree, chosen, number=None, style=None):
    """Insert an equation in its own paragraph.  number: None, "right" or "left"."""
    if number:
        chosen = _format(doc, chosen)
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
        renumber(doc, chosen)
    else:
        lay_out(doc, obj.getAnchor())
    return obj, warnings


def format_numbers(doc, chosen):
    """Give all numbers and references another format.  -> how many numbers"""
    demand(read(doc), chosen)
    with Undo(doc, tr("Format equation numbers")):
        return renumber(doc, chosen)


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


def insert_reference(doc, cursor, field, chosen):
    """Insert "(n)" that follows the number."""
    with Undo(doc, tr("Equation reference")):
        renumber(doc)                   # older numbers get a bookmark
        events = [e for e in read(doc) if e.get("number")]
        event = next(e for e in events if e["field"].SequenceValue == field.SequenceValue)
        before, after = _brackets(document_format(events))
        ref = _new_reference(doc, event["mark"])
        text = cursor.getText()
        at = text.createTextCursorByRange(cursor.getStart())
        text.insertString(at, before, False)
        at.collapseToEnd()
        text.insertTextContent(at, ref, False)
        at.collapseToEnd()
        text.insertString(at, after, False)
        doc.getTextFields().refresh()
    return ref


def update(doc):
    """Count again after equations or chapters were moved.  -> how many numbers"""
    with Undo(doc, tr("Update numbers")):
        return renumber(doc)
