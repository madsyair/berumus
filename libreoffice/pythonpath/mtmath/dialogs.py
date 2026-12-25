"""Smaller dialogs: look of equations, number format, export, progress."""
import os

import uno
import unohelper
from com.sun.star.awt import XCallback

from . import settings
from .editor import Dialog, listener
from .engine import from_latex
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
    """values(): brackets and chapters."""

    def __init__(self, ctx, parent, chosen):
        super().__init__(ctx, parent, 210, 66, tr("Equation Numbers"))
        self.add("FixedText", "l1", 6, 8, 60, 10, Label=tr("Brackets:"))
        self.add("ListBox", "brackets", 70, 6, 60, 14, Dropdown=True, LineCount=5,
                 StringItemList=("(1)", "[1]", "{1}", "<1>", "1"),
                 SelectedItems=(BRACKETS.index(chosen["brackets"]),))
        self.add("CheckBox", "chapters", 6, 26, 198, 11, State=int(chosen["chapters"]),
                 Label=tr("Number by chapter, such as (2.1)"))
        self.buttons(210, 45, tr("Apply"))

    def values(self):
        return {"brackets": BRACKETS[self.chosen("brackets")], "chapters": self.ticked("chapters")}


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
