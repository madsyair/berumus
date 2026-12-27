"""Counting equation numbers: (1), by chapter (2.1) or by section (2.3.1).

Works on what stands in the text, in order: headings {heading: 1 or 2, text, list, letters},
points where the user set the numbers {set, chapter, section}, and equation numbers {number,
start} (start: a number the user chose for it).  The same rules are in src/numbering.js of
the Word add-in; harness/samples/numbering.json holds examples for both.
"""
import random
import re

_CHAPTER = re.compile(r"\s*(?:bab|chapter|bagian|part)\s+(?:(\d{1,3})|([IVXLC]+))(?![A-Za-z0-9])", re.I)
_COUNTED = re.compile(r"\s*(\d{1,2})(?=[.\s:)])")
_APPENDIX = re.compile(r"\s*(?:lampiran|appendix)\s+([A-Z])(?![A-Za-z0-9])", re.I)
_SECTION = re.compile(r"\s*(?:(?:\d{1,3}|[IVXLC]+)\.)?(\d{1,2})(?=[.\s:)])", re.I)
_LETTER = re.compile(r"\s*([A-Z])[.)]", re.I)


def roman(text):
    values = ["IVXLCDM".index(c) for c in text.upper() if c in "IVXLCDM"]
    values = [(1, 5, 10, 50, 100, 500, 1000)[v] for v in values]
    return sum(-v if v < max(values[i + 1:i + 2], default=0) else v
               for i, v in enumerate(values))


def heading_value(heading):
    """The number a heading shows, from a list or typed by hand: 2, "A" (an appendix) or None."""
    listed, text = heading.get("list"), heading.get("text") or ""
    if listed:
        return chr(64 + listed) if heading.get("letters") and heading["heading"] == 1 else listed
    if heading["heading"] == 1:
        m = _CHAPTER.match(text)
        if m:
            return int(m.group(1)) if m.group(1) else roman(m.group(2))
        m = _COUNTED.match(text)
        if m:
            return int(m.group(1))
        m = _APPENDIX.match(text)
        return m.group(1).upper() if m else None
    m = _SECTION.match(text)
    if m:
        return int(m.group(1))
    m = _LETTER.match(text)
    return ord(m.group(1).upper()) - 64 if m else None


class _Level:
    def __init__(self):
        self.shown = self.raw = self.shift = 0
        self.set, self.seen = None, False

    def _shift(self, value):
        self.shift = value - self.raw if isinstance(value, int) and isinstance(self.raw, int) else 0

    def enter(self, value):
        if value is None:
            value = self.raw + 1 if isinstance(self.raw, int) else self.raw
        self.raw = value
        if self.set is not None:
            self._shift(self.set)
            self.shown = self.set
        else:
            self.shown = value + self.shift if isinstance(value, int) else value
        self.set, self.seen = None, True

    # A number set above a heading, with no equation number between them, is meant for
    # that heading; so is one before the first.
    def put(self, value):
        self._shift(value)
        self.shown = self.set = value


def count_numbers(events, by, separator):
    """by: 0 through the whole text, 1 by chapter, 2 by section.
    -> {numbers: [{prefix, restart, n, start}], chapters, sections}"""
    values = [heading_value(e) if e.get("heading") else None for e in events]
    # Where some headings have a number, those without one (a preface) do not count.
    numbered = {level: any(e.get("heading") == level and v is not None
                           for e, v in zip(events, values)) for level in (1, 2)}
    chapter, section, key, n, numbers = _Level(), _Level(), None, 0, []
    for event, value in zip(events, values):
        if event.get("heading"):
            if value is None and numbered[event["heading"]]:
                continue
            if event["heading"] == 1:
                keep = section.set
                chapter.enter(value)
                section = _Level()
                if keep is not None:
                    section.put(keep)
            else:
                section.enter(value)
        elif event.get("set"):
            if event["chapter"] is not None:
                chapter.put(event["chapter"])
            if event["section"] is not None:
                section.put(event["section"])
        else:
            for level in (chapter, section):
                if level.seen:
                    level.set = None
            prefix = "%s%s" % (chapter.shown, separator) if by else ""
            if by > 1:
                prefix += "%s%s" % (section.shown, separator)
            restart = key is not None and prefix != key
            start = event.get("start", 0) if event.get("start", 0) > 1 else 0
            n = start or (1 if restart else n + 1)
            key = prefix
            numbers.append({"prefix": prefix, "restart": restart, "n": n, "start": start})
    return {"numbers": numbers,
            "chapters": any(e.get("heading") == 1 or (e.get("set") and e["chapter"] is not None)
                            for e in events),
            "sections": any(e.get("heading") == 2 or (e.get("set") and e["section"] is not None)
                            for e in events)}


def point_name(chapter, section):
    """Name of the invisible bookmark that sets the numbers from its place on."""
    return "EqSet_%s_%s_%x" % ("x" if chapter is None else chapter,
                               "x" if section is None else section, random.getrandbits(31))


def read_point(name):
    m = re.match(r"EqSet_(x|[0-9]{1,6}|[A-Za-z])_(x|[0-9]{1,6}|[A-Za-z])_", name or "")
    if not m:
        return None
    chapter, section = (None if v == "x" else v if v.isalpha() else int(v) for v in m.groups())
    return {"set": True, "chapter": chapter, "section": section}


def is_prefix(text):
    """Is this only the number of a chapter, such as 2. or 2.3., or nothing?"""
    return re.fullmatch(r"(?:(?:[0-9]{1,6}|[A-Z])[.-]){0,2}", text) is not None


def read_prefix(prefix):
    """The setting that made a number with this in front: "2." by chapter, "2.3." by section."""
    m = re.fullmatch(r"(?:\d+|[A-Z])([.-])(?:(?:\d+|[A-Z])\1)?", prefix or "")
    return {"by": prefix.count(m.group(1)), "separator": m.group(1)} if m \
        else {"by": 0, "separator": "."}
