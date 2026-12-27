"""The menu: (id, title, command), (id, title, [submenu]) or (id,) for a line.

After a change run tools/make_menu.py, which writes Addons.xcu."""

MENU = [
    ("A0", "Equation editor…", "edit"),
    ("A1", "Insert equation", [
        ("A10", "In the line of text…", "insert_inline"),
        ("A11", "On its own line…", "insert_display"),
        ("A12", "Number at the right…", "insert_right"),
        ("A13", "Number at the left…", "insert_left"),
        ("A14",),
        ("A15", "As a LibreOffice Math formula…", "insert_math"),
    ]),
    ("A2", "Equation from a picture", [
        ("A20", "Picture on the clipboard…", "ocr_clipboard"),
        ("A21", "Picture file…", "ocr_file"),
        ("A22", "The selected picture…", "ocr_selected"),
        ("A23",),
        ("A24", "Remove the recogniser from this computer…", "ocr_remove"),
    ]),
    ("A3",),
    ("A4", "Format equations…", "format"),
    ("A5", "Switch between equation and LaTeX", "toggle"),
    ("A6", "Next equation", "next"),
    ("A7", "Previous equation", "previous"),
    ("A8",),
    ("A9", "Equation numbers", [
        ("A90", "Number this equation", "number"),
        ("A91", "Number all display equations", "numberall"),
        ("A92", "Insert equation reference…", "reference"),
        ("A93", "Format numbers…", "numberformat"),
        ("A95", "Set chapter and section number here…", "numberpoint"),
        ("A94", "Update numbers", "numberupdate"),
    ]),
    ("B0", "Convert", [
        ("B00", "Equation objects to editable equations", "import"),
        ("B01", "LaTeX ($…$) to equations", "fromlatex"),
        ("B02", "Equations to LaTeX", "tolatex"),
        ("B03",),
        ("B04", "Equations to LibreOffice Math", "tomath"),
        ("B05", "LibreOffice Math to Berumus equations", "frommath"),
        ("B06", "LaTeX ($…$) to LibreOffice Math", "latextomath"),
    ]),
    ("B1", "Save", [
        ("B10", "DOCX copy with MathType equations…", "export"),
        ("B11", "DOCX copy with Word equations…", "exportword"),
        ("B12", "Equations as picture or LaTeX files…", "exportfiles"),
    ]),
    ("B2",),
    ("B21", "Settings…", "settings"),
    ("B3", "Bahasa Indonesia", "language"),
    ("B4", "About Berumus…", "about"),
]
# The other commands: this letter with Ctrl+Alt+Shift, on a Mac with Command+Option+Shift.  The same letters as in Word
# (word/src/shortcuts.js).  Not used on purpose: V (paste without format in Writer), R (records the screen in GNOME),
# Q (Command+Option+Shift+Q logs out), S (Styles in Word).
LETTERS = {
    "N": "insert_inline", "E": "edit", "T": "toggle", "J": "next", "B": "previous",
    "L": "fromlatex", "X": "tolatex", "I": "import",
    "F": "reference", "M": "numberformat", "U": "numberupdate", "G": "number", "A": "numberall", "Y": "numberpoint",
    "K": "format", "Z": "ocr_clipboard", "D": "export", "W": "exportword", "P": "exportfiles",
    "O": "settings", "H": "about",
}
# key and modifiers (MOD1 Ctrl, MOD2 Alt) -> command; the first four are MathType's own.
# On a Mac MOD1 is Command, and with Q that ends the program or the session: there it is Control, MOD3,
# which other systems do not have.
SHORTCUTS = {
    "Q_MOD1_MOD2": "insert_inline", "Q_MOD2": "insert_display",
    "Q_SHIFT_MOD2": "insert_right", "Q_SHIFT_MOD1_MOD2": "insert_left",
    "Q_MOD2_MOD3": "insert_inline", "Q_SHIFT_MOD2_MOD3": "insert_left",
    "T_SHIFT_MOD2": "toggle",
}
SHORTCUTS.update({letter + "_SHIFT_MOD1_MOD2": command for letter, command in LETTERS.items()})


def titles(items=MENU, path=""):
    """-> [(node path below the top menu, title)]"""
    found = []
    for item in items:
        if len(item) > 1:
            found.append((path + "Submenu/" + item[0], item[1]))
        if len(item) > 1 and isinstance(item[2], list):
            found += titles(item[2], path + "Submenu/" + item[0] + "/")
    return found
