"""Smaller dialogs: look of equations, number format, export, progress."""
import os
import re

import uno
import unohelper
from com.sun.star.awt import XCallback

from . import product, settings
from .editor import Dialog, listener
from .engine import CORE, WHY, from_latex
from .i18n import tr

LOOKS = ("latex", "mathtype", "word", "math")
KINDS = ("svg", "png", "wmf", "tex", "mml")
BRACKETS = ("()", "[]", "{}", "<>", "")


class _Form(Dialog):
    """A dialog with OK and Cancel.  run() returns values(), or None."""

    def buttons(self, width, y, label):
        self.add("Button", "ok", width - 122, y, 60, 15, Label=label, DefaultButton=True)
        self.add("Button", "cancel", width - 57, y, 51, 15, Label=tr("Cancel"), PushButtonType=2)
        self.on("ok", self.accept)

    def accept(self, event=None):
        self.result = self.values()
        if self.result is not None:
            self.dialog.endExecute()

    def run(self):
        self.result = None
        self.show_window()
        try:
            self.dialog.execute()
            return self.result
        finally:
            self.close()

    def ticked(self, name):
        return self.model.getByName(name).State == 1

    def status(self, text):
        self.model.getByName("status").Label = text


class AboutDialog(Dialog):
    """What the program is, where to get it, and its licence."""

    def __init__(self, ctx, parent):
        super().__init__(ctx, parent, 250, 214, tr("About Berumus"))
        path = os.path.join(product.folder(), "licences", product.NAME + "-MIT.txt")
        with open(path, encoding="utf-8") as f:
            licence = "\n\n".join(" ".join(p.split()) for p in f.read().split("\n\n"))
        self.add("FixedText", "name", 6, 6, 238, 12, FontHeight=12.0, FontWeight=150.0,
                 Label="%s %s%s" % (product.NAME, product.version(),
                                    "" if CORE == "rust" else " (Python)"),
                 HelpText=WHY)
        self.add("FixedText", "what", 6, 21, 238, 28, MultiLine=True, Label=tr(
            "Equation editor for Word and LibreOffice. It opens and writes MathType equations, "
            "converts from and to LaTeX, and numbers equations."))
        self.link("get", 51, tr("Download and new versions: github.com/madsyair/berumus"),
                  product.SITE + "/releases/latest")
        self.link("source", 63, tr("Guide, help and source code"), product.SITE)
        self.add("FixedText", "free", 6, 79, 238, 11, Label=tr(
            "Free software under the MIT licence: you may use, change and share it."))
        self.add("Edit", "licence", 6, 92, 238, 70, MultiLine=True, ReadOnly=True, VScroll=True,
                 Text=licence, HelpText=tr("Text of the licence"))
        self.add("FixedText", "marks", 6, 166, 238, 26, MultiLine=True, Label=tr(
            "MathType is a trademark of Wiris, Word of Microsoft. Berumus is not made or "
            "supported by them. Parts made by others have licences of their own."))
        self.add("Button", "close", 193, 195, 51, 15, Label=tr("Close"), PushButtonType=2)

    def link(self, name, y, label, url):
        self.add("FixedHyperlink", name, 6, y, 238, 11, Label=label, URL=url, HelpText=url,
                 TextColor=0x185ABD)

    def run(self):
        self.show_window()
        try:
            self.dialog.execute()
        finally:
            self.close()


class SettingsDialog(_Form):
    """What LaTeX becomes, and what becomes LaTeX.  values(): make, take and marks."""
    MAKE, TAKE, MARKS = ("object", "math"), ("all", "object", "math"), tuple(settings.MARKS)

    def __init__(self, ctx, parent, chosen):
        super().__init__(ctx, parent, 250, 142, tr("Berumus Settings"))
        for y, name, label, entries, now in (
                (6, "make", tr("LaTeX becomes:"),
                 (tr("Equation object (Berumus)"), tr("LibreOffice Math formula")),
                 self.MAKE.index(settings.made(chosen))),
                (50, "take", tr("Turn into LaTeX:"),
                 (tr("All equations"), tr("Only equation objects"),
                  tr("Only LibreOffice Math formulas")), self.place(self.TAKE, chosen["take"])),
                (68, "marks", tr("Write LaTeX as:"),
                 ("$…$, \\[…\\]", "$…$, $$…$$", "\\(…\\), \\[…\\]", "[tex]…[/tex]"),
                 self.place(self.MARKS, chosen["marks"]))):
            self.add("FixedText", "l_" + name, 6, y + 2, 70, 10, Label=label)
            self.add("ListBox", name, 80, y, 164, 14, Dropdown=True, LineCount=len(entries),
                     StringItemList=entries, SelectedItems=(now,))
        self.add("FixedText", "h1", 6, 24, 238, 20, MultiLine=True, Label=tr(
            "For LaTeX between marks such as $…$ or [tex]…[/tex] in the document."))
        self.add("FixedText", "h2", 6, 86, 238, 28, MultiLine=True, Label=tr(
            "Other equations stay as they are. Switching a selected equation to LaTeX always "
            "works, whatever its kind."))
        self.buttons(250, 121, tr("Save"))

    @staticmethod
    def place(names, name):
        return names.index(name) if name in names else 0

    def values(self):
        return {"make": self.MAKE[self.chosen("make")], "take": self.TAKE[self.chosen("take")],
                "marks": self.MARKS[self.chosen("marks")]}


class FormatDialog(_Form):
    """values(): look, size, colour, scope ("selected", "all", "new"), default."""

    def __init__(self, ctx, parent, selected, style):
        super().__init__(ctx, parent, 250, 196, tr("Format Equations"))
        self.word = settings.word_font(ctx) is not None
        self.add("FixedText", "l1", 6, 8, 60, 10, Label=tr("Look:"))
        self.add("ListBox", "look", 70, 6, 174, 14, Dropdown=True, LineCount=5, StringItemList=(
            tr("LaTeX (Latin Modern)"), tr("Times (STIX Two)"),
            tr("Word (Cambria Math)"), tr("LibreOffice Math formula")),
            SelectedItems=(LOOKS.index(style["look"]),))
        self.add("FixedText", "l2", 6, 26, 60, 10, Label=tr("Size (points):"))
        self.add("Edit", "size", 70, 24, 40, 14,
                 Text="%g" % style["size"] if style["size"] else "",
                 HelpText=tr("Empty: the size of the text around it"))
        self.add("FixedText", "l3", 114, 26, 130, 10,
                 Label=tr("Empty: the size of the text around it"))
        self.add("FixedText", "l4", 6, 44, 60, 10, Label=tr("Colour (RRGGBB):"))
        self.add("Edit", "colour", 70, 42, 40, 14, Text=style["colour"])
        self.add("ImageControl", "view", 6, 62, 238, 50, BackgroundColor=0xFFFFFF, Border=2,
                 ScaleImage=False)
        self.add("FixedText", "status", 6, 115, 238, 10, Label="", TextColor=0xB00020)
        self.add("RadioButton", "s0", 6, 128, 238, 11, Label=tr("The selected equation"),
                 State=int(selected), Enabled=selected)
        self.add("RadioButton", "s1", 6, 140, 238, 11, Label=tr("All equations in the document"),
                 State=int(not selected))
        self.add("RadioButton", "s2", 6, 152, 238, 11, Label=tr("Only equations made from now on"),
                 State=0)
        self.add("CheckBox", "default", 6, 164, 238, 11,
                 Label=tr("Also use this look for new equations"), State=int(not selected))
        self.buttons(250, 177, tr("Apply"))
        self.dialog.getControl("look").addItemListener(listener(self.show))
        for name in ("size", "colour"):
            self.dialog.getControl(name).addTextListener(listener(self.show))
        from .office import MathEngine
        self.engine = MathEngine(ctx)
        self.show()

    def style(self):
        size = self.dialog.getControl("size").getText().strip().replace(",", ".")
        colour = self.dialog.getControl("colour").getText().strip().lstrip("#").upper()
        try:
            points = float(size) if size else 0
            if size and not 4 <= points <= 96:
                raise ValueError
            if len(colour) != 6:
                raise ValueError
            int(colour, 16)
        except ValueError:
            return None
        return {"look": LOOKS[self.chosen("look")], "size": points, "colour": colour}

    def show(self, event=None):
        style = self.style()
        if style is None:
            self.status(tr("Use a size from 4 to 96 and a colour such as 0000FF."))
            return
        self.status(tr("Cambria Math (or python3-fonttools) is not installed; STIX Two is used instead.")
                    if style["look"] == "word" and not self.word else "")
        self.model.getByName("view").Graphic = self.drawn(
            from_latex(r"\bar{x} = \frac{1}{n}\sum_{i=1}^{n} x_i, \quad \int_a^b f(x)\,dx"),
            16, True, style["look"], style["colour"])

    def values(self):
        style = self.style()
        if style is not None:
            style["scope"] = next(s for i, s in enumerate(("selected", "all", "new"))
                                  if self.ticked("s%d" % i))
            style["default"] = self.ticked("default") or style["scope"] == "new"
        return style


class NumberDialog(_Form):
    """values(): by, separator and brackets."""

    def __init__(self, ctx, parent, chosen):
        super().__init__(ctx, parent, 250, 122, tr("Equation Numbers"))
        self.add("FixedText", "l1", 6, 8, 60, 10, Label=tr("Count:"))
        self.add("ListBox", "by", 70, 6, 174, 14, Dropdown=True, LineCount=3, StringItemList=(
            tr("Continuous: 1, 2, 3"), tr("By chapter: 2.1, 2.2"),
            tr("By section: 2.3.1, 2.3.2")), SelectedItems=(chosen["by"],))
        self.add("FixedText", "l2", 6, 26, 60, 10, Label=tr("Separator:"))
        self.add("ListBox", "separator", 70, 24, 60, 14, Dropdown=True, LineCount=2,
                 StringItemList=("2.1", "2-1"), SelectedItems=(int(chosen["separator"] == "-"),))
        self.add("FixedText", "l3", 6, 44, 60, 10, Label=tr("Brackets:"))
        self.add("ListBox", "brackets", 70, 42, 60, 14, Dropdown=True, LineCount=5,
                 StringItemList=("(1)", "[1]", "{1}", "<1>", "1"),
                 SelectedItems=(BRACKETS.index(chosen["brackets"]),))
        self.add("FixedText", "hint", 6, 62, 238, 36, MultiLine=True, Label=tr(
            "Chapters are the paragraphs with the style Heading 1, sections those with "
            "Heading 2. Their own numbers are used, such as 2 for BAB II; without numbers "
            "they are counted."))
        self.buttons(250, 101, tr("Apply"))

    def values(self):
        return {"by": self.chosen("by"), "separator": ".-"[self.chosen("separator")],
                "brackets": BRACKETS[self.chosen("brackets")]}


class PointDialog(_Form):
    """values(): chapter and section, None where left empty.

    points: [(name, text)] of those set before; go(name) and remove(name) act on one."""

    def __init__(self, ctx, parent, points, go, remove):
        height = 142 if points else 82
        super().__init__(ctx, parent, 250, height, tr("Chapter and Section Number"))
        self.points = list(points)
        self.add("FixedText", "l0", 6, 6, 238, 18, MultiLine=True, Label=tr(
            "For the equation numbers from the cursor on. Leave empty what should stay as it is."))
        self.add("FixedText", "l1", 6, 30, 40, 10, Label=tr("Chapter:"))
        self.add("Edit", "chapter", 48, 28, 30, 14, MaxTextLen=3)
        self.add("FixedText", "l2", 92, 30, 40, 10, Label=tr("Section:"))
        self.add("Edit", "section", 134, 28, 30, 14, MaxTextLen=3)
        self.add("FixedText", "status", 6, 47, 238, 10, Label="", TextColor=0xB00020)
        if points:
            self.add("FixedText", "l3", 6, 60, 238, 10, Label=tr("Set in this document:"))
            self.add("ListBox", "points", 6, 71, 176, 46, HelpText=tr("Set in this document:"),
                     StringItemList=tuple(t for n, t in points), SelectedItems=(0,))
            self.add("Button", "go", 187, 71, 57, 15, Label=tr("Go to"))
            self.add("Button", "remove", 187, 89, 57, 15, Label=tr("Remove"))
            self.on("go", lambda event=None: self.act(go))
            self.on("remove", lambda event=None: self.act(remove, True))
        self.buttons(250, height - 21, tr("Set here"))

    def act(self, call, away=False):
        listed = self.dialog.getControl("points")
        i = listed.getSelectedItemPos()
        if i < 0:
            return
        call(self.points[i][0])
        if away:
            del self.points[i]
            listed.removeItems(i, 1)

    def values(self):
        found = {}
        for name in ("chapter", "section"):
            text = self.dialog.getControl(name).getText().strip().upper()
            if text and not re.fullmatch(r"\d{1,3}|[A-Z]", text):
                break
            found[name] = (int(text) if text.isdigit() else text) if text else None
        if len(found) == 2 and any(v is not None for v in found.values()):
            return found
        self.status(tr("Type a number such as 3, or a letter such as A."))
        return None


class ExportDialog(_Form):
    """values(): folder, pattern, kinds."""

    def __init__(self, ctx, parent, folder):
        super().__init__(ctx, parent, 260, 104, tr("Save Equations as Files"))
        self.add("FixedText", "l1", 6, 8, 50, 10, Label=tr("Folder:"))
        self.add("Edit", "folder", 56, 6, 144, 14, Text=folder)
        self.add("Button", "browse", 203, 6, 51, 14, Label=tr("Choose…"))
        self.add("FixedText", "l2", 6, 26, 50, 10, Label=tr("Names:"))
        self.add("Edit", "pattern", 56, 24, 80, 14, Text=tr("equation") + "-##",
                 HelpText=tr("## becomes the number"))
        self.add("FixedText", "l3", 140, 26, 114, 10, Label=tr("## becomes the number"))
        for i, (kind, label) in enumerate(zip(KINDS, (
                "SVG", "PNG", tr("WMF (opens in MathType)"), "LaTeX", "MathML"))):
            self.add("CheckBox", kind, 6 + (i % 3) * 60, 46 + (i // 3) * 13,
                     110 if kind == "wmf" else 56, 11, Label=label, State=int(kind == "svg"))
        self.add("FixedText", "status", 6, 73, 248, 10, Label="", TextColor=0xB00020)
        self.buttons(260, 84, tr("Save"))
        self.on("browse", self.browse)

    def browse(self, event=None):
        picker = self.service("com.sun.star.ui.dialogs.FolderPicker")
        folder = self.dialog.getControl("folder").getText()
        if os.path.isdir(folder):
            picker.setDisplayDirectory(uno.systemPathToFileUrl(folder))
        if picker.execute() == 1:
            self.dialog.getControl("folder").setText(
                uno.fileUrlToSystemPath(picker.getDirectory()))

    def values(self):
        folder = os.path.expanduser(self.dialog.getControl("folder").getText().strip())
        pattern = self.dialog.getControl("pattern").getText().strip()
        kinds = [k for k in KINDS if self.ticked(k)]
        if not os.path.isdir(folder):
            self.status(tr("This folder does not exist."))
        elif not pattern or "/" in pattern:
            self.status(tr("Write a file name without /."))
        elif not kinds:
            self.status(tr("Choose at least one kind of file."))
        else:
            return {"folder": folder, "pattern": pattern, "kinds": kinds}
        return None


class _Call(unohelper.Base, XCallback):
    def __init__(self, call):
        self.call = call

    def notify(self, data):
        self.call()


class ProgressDialog(Dialog):
    """Shows a Background thread at work.  run() -> it, finished or stopped."""

    def __init__(self, ctx, parent, title, work, measured=True):
        super().__init__(ctx, parent, 240, 58, title)
        from .ocr import Background
        self.add("FixedText", "text", 6, 6, 228, 10, Label=tr("One moment…"))
        self.measured = measured
        if measured:
            self.add("ProgressBar", "bar", 6, 20, 228, 11, ProgressValueMin=0,
                     ProgressValueMax=100, ProgressValue=0)
        self.add("Button", "stop", 183, 38, 51, 15, Label=tr("Cancel"))
        self.on("stop", lambda e: self.job.stopped.set())
        self.queue = self.service("com.sun.star.awt.AsyncCallback")
        self.callback, self.waiting, self.open = _Call(self.update), False, True
        self.job = Background(work, self.changed)

    def changed(self):
        """Called in the other thread: only ask the main thread to look."""
        if not self.waiting:
            self.waiting = True
            self.queue.addCallback(self.callback, None)

    def update(self):
        self.waiting = False
        if not self.open:
            return
        if self.job.finished:
            self.open = False
            self.dialog.endExecute()
            return
        if self.job.text:
            self.model.getByName("text").Label = self.job.text
        if self.measured:
            self.model.getByName("bar").ProgressValue = int(self.job.part * 100)

    def run(self):
        self.show_window()
        self.job.start()
        try:
            if not self.job.finished:
                self.dialog.execute()
            self.job.stopped.set()
            self.job.join(20)
            return self.job
        finally:
            self.open = False
            self.close()
