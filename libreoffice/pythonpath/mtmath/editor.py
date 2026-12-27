"""Equation editor dialog: palette, live preview, LaTeX or StarMath source."""
import re

import uno
import unohelper
from com.sun.star.awt import XActionListener, XItemListener, XTextListener, Selection

from . import settings
from .chars import COLOURS
from .engine import (command_names, from_latex, from_mathml, read_equation, to_asciimath,
                     to_latex, to_mathml, write_mtef)
from .equations import graphic, typeset
from .errors import LatexError
from .files import add_mtef_to_wmf
from .i18n import tr
from .office import MathEngine, formula_for, prop
from .palette import PALETTE, SLOT, entries
from .starmath import without_source

COLUMNS, ROWS = 12, 3
PLACES = ("inline", "display", "right", "left")
COPY = ("latex", "$", "\\[", "mathml", "asciimath")
COLOUR_NAMES = ("red", "blue", "green", "orange", "purple", "brown", "teal", "magenta", "gray")
_W, _H = 392, 290


class listener(unohelper.Base, XActionListener, XItemListener, XTextListener):
    def __init__(self, call):
        self.call = call

    def actionPerformed(self, event):
        self.call(event)

    itemStateChanged = textChanged = actionPerformed

    def disposing(self, event):
        pass


class Dialog:
    """What the dialogs share: controls, and pictures of equations."""

    engine = None

    def __init__(self, ctx, parent, width, height, title):
        self.ctx, self.smgr, self.parent = ctx, ctx.ServiceManager, parent
        self.model = self.service("com.sun.star.awt.UnoControlDialogModel")
        self.model.Width, self.model.Height, self.model.Title = width, height, title
        self.dialog = self.service("com.sun.star.awt.UnoControlDialog")
        self.dialog.setModel(self.model)

    def service(self, name):
        return self.smgr.createInstanceWithContext(name, self.ctx)

    def add(self, kind, name, x, y, w, h, **props):
        m = self.model.createInstance("com.sun.star.awt.UnoControl%sModel" % kind)
        m.PositionX, m.PositionY, m.Width, m.Height, m.Name = x, y, w, h, name
        for k, v in props.items():
            setattr(m, k, v)
        self.model.insertByName(name, m)
        return m

    def drawn(self, tree, size, display=True, look="latex", colour="000000"):
        """Graphic of an equation tree in one of the looks."""
        if look != "math":
            picture = typeset(self.ctx, tree, look, size, colour, display)
            return graphic(self.ctx, picture.svg().encode("utf-8"))
        return self.formula_graphic(formula_for(tree)[0], size)

    def formula_graphic(self, formula, size):
        return graphic(self.ctx, self.engine.picture(formula, "image/png", size)[0])

    def on(self, name, call):
        self.dialog.getControl(name).addActionListener(listener(call))

    def chosen(self, name):
        """Position in a list box (a control without its window yet would not know it)."""
        selected = self.model.getByName(name).SelectedItems
        return selected[0] if selected else 0

    def show_window(self):
        self.dialog.setVisible(False)
        self.dialog.createPeer(self.service("com.sun.star.awt.Toolkit"), self.parent)

    def close(self):
        self.dialog.dispose()
        if self.engine is not None:
            self.engine.close()


class Editor(Dialog):
    """run() returns the equation tree to insert, or None when cancelled.

    Afterwards place tells where the user wants it (one of PLACES) and style its look."""

    def __init__(self, ctx, parent=None, tree=None, style=None, editing=False, source="",
                 display=True, place=None):
        super().__init__(ctx, parent, _W, _H, tr("Equation Editor"))
        self.engine = MathEngine(ctx)
        self.settings = settings.load(ctx)
        self.style = dict(style or {k: self.settings[k] for k in ("look", "size", "colour")})
        self.editing, self.display = editing, display
        self.place = place or "inline"
        self.latex, self.busy, self.result = True, False, None
        self.icons, self.found = {}, []
        self.icon_height = 25           # points
        self.page, self.removing = 0, False
        self.build()
        if tree is not None:
            source = to_latex(tree)
        self.set_text(source)
        self.refresh()

    # -- window
    def build(self):
        names = [tr(n) for n, _ in PALETTE] + [tr("My equations"), tr("Search results")]
        self.add("FixedText", "lp", 6, 8, 32, 10, Label=tr("Palette:"))
        self.add("ListBox", "pages", 38, 6, 86, 13, Dropdown=True, LineCount=12,
                 StringItemList=tuple(names), SelectedItems=(0,))
        self.add("Edit", "search", 127, 6, 58, 13, HelpText=tr("Search for a symbol by name"))
        self.add("Button", "find", 188, 6, 36, 13, Label=tr("Find"))
        self.add("Edit", "size", 228, 6, 24, 13, Text="3×3",
                 HelpText=tr("Rows × columns of a new matrix"))
        self.add("Button", "matrix", 254, 6, 46, 13, Label=tr("Matrix"))
        self.add("Button", "next", 303, 6, 83, 13, Label=tr("Next empty box □"))
        bw, bh = 380 / COLUMNS, 22
        for i in range(COLUMNS * ROWS):
            self.add("Button", "b%d" % i, round(6 + (i % COLUMNS) * bw), 22 + (i // COLUMNS) * bh,
                     int(bw), bh, ImagePosition=12, FocusOnClick=False)
            self.on("b%d" % i, lambda e, i=i: self.insert(i))
        top = 22 + ROWS * bh + 4
        self.add("ImageControl", "view", 6, top, 380, 76, BackgroundColor=0xFFFFFF,
                 Border=2, ScaleImage=False)
        y = top + 80
        self.add("RadioButton", "tex", 6, y, 36, 11, Label="LaTeX", State=1)
        self.add("RadioButton", "sm", 43, y, 78, 11, Label="LibreOffice Math", State=0)
        self.add("ListBox", "colour", 124, y - 1, 60, 13, Dropdown=True, LineCount=12,
                 StringItemList=(tr("Colour…"),) + tuple(tr(c) for c in COLOUR_NAMES),
                 SelectedItems=(0,), HelpText=tr("Colour the selected part of the source"))
        self.add("Button", "keep", 187, y - 1, 90, 13, Label=tr("Add to my equations"))
        self.add("Button", "forget", 280, y - 1, 106, 13, Label=tr("Remove from my equations"))
        self.add("Edit", "source", 6, y + 14, 380, 48, MultiLine=True, VScroll=True,
                 HideInactiveSelection=False)
        self.add("FixedText", "status", 6, y + 64, 380, 10, Label="")
        y += 76
        self.add("Button", "open", 6, y, 78, 14, Label=tr("Open MathType…"),
                 HelpText=tr("Open a MathType .wmf file or an OLE object (.bin)"))
        self.add("Button", "save", 87, y, 84, 14, Label=tr("Save MathType…"),
                 HelpText=tr("Save as a .wmf file that MathType can open"))
        self.add("Button", "paste", 174, y, 48, 14, Label=tr("Paste"),
                 HelpText=tr("Replace the equation with LaTeX or MathML from the clipboard"))
        self.add("ListBox", "format", 260, y, 72, 14, Dropdown=True, LineCount=6,
                 StringItemList=("LaTeX", "LaTeX $…$", "LaTeX \\[…\\]", "MathML", "AsciiMath"),
                 SelectedItems=(COPY.index(self.settings["copy"])
                                if self.settings["copy"] in COPY else 0,))
        self.add("Button", "copy", 336, y, 50, 14, Label=tr("Copy"))
        y += 19
        if not self.editing:
            self.add("FixedText", "lplace", 6, y + 3, 40, 10, Label=tr("Insert:"))
            self.add("ListBox", "place", 46, y, 190, 14, Dropdown=True, LineCount=5,
                     StringItemList=(tr("In the line of text"), tr("On its own line"),
                                     tr("On its own line, number at the right"),
                                     tr("On its own line, number at the left")),
                     SelectedItems=(PLACES.index(self.place),))
        self.add("Button", "ok", 266, y, 64, 15, DefaultButton=False,
                 Label=tr("Update") if self.editing else tr("Insert"))
        self.add("Button", "cancel", 334, y, 52, 15, Label=tr("Cancel"), PushButtonType=2)

        for name, call in (("next", self.next_slot), ("open", self.open_file),
                           ("save", self.save_file), ("copy", self.copy), ("ok", self.accept),
                           ("find", self.search), ("matrix", self.insert_matrix),
                           ("keep", self.keep), ("forget", self.forget), ("paste", self.paste)):
            self.on(name, call)
        for name, call in (("pages", self.change_page), ("tex", lambda e: self.switch(True)),
                           ("sm", lambda e: self.switch(False)), ("colour", self.colour)):
            self.dialog.getControl(name).addItemListener(listener(call))
        if not self.editing:
            self.dialog.getControl("place").addItemListener(listener(self.refresh))
        self.dialog.getControl("search").addTextListener(listener(self.search))
        self.edit = self.dialog.getControl("source")
        self.edit.addTextListener(listener(self.refresh))
        self.show_page()

    def run(self):
        self.show_window()
        self.fit_icons()
        self.edit.setFocus()
        self.select_slot(0)
        try:
            self.dialog.execute()
            return self.result
        finally:
            self.close()

    # -- palette
    def page_entries(self):
        if self.page < len(PALETTE):
            return entries(PALETTE[self.page][1])
        return self.settings["favourites"] if self.page == len(PALETTE) else self.found

    def show_page(self):
        shown = self.page_entries()[:COLUMNS * ROWS]
        for i in range(COLUMNS * ROWS):
            m = self.model.getByName("b%d" % i)
            used = i < len(shown)
            m.EnableVisible = used
            if used:
                if shown[i] not in self.icons:
                    self.icons[shown[i]] = self.icon(shown[i])
                m.Graphic, m.HelpText = self.icons[shown[i]], shown[i]
        self.model.getByName("forget").EnableVisible = self.page == len(PALETTE)

    def fit_icons(self):
        """Smaller symbols where the system's dialog letters make the buttons low (Windows)."""
        button, peer = self.dialog.getControl("b0"), self.dialog.getPeer()
        points = 72 / 25.4 * 1000 / peer.getInfo().PixelPerMeterY
        room = (button.getPosSize().Height - 6) * points
        if room < self.icon_height:
            self.icon_height, self.icons = max(room, 8), {}
            self.show_page()

    def icon(self, latex):
        tree = from_latex(latex)
        picture = typeset(self.ctx, tree, "mathtype", 14, display=False)
        size = 14 * min(1, 39 / max(picture.width, 1), self.icon_height / max(picture.height, 1))
        return self.drawn(tree, size, False, "mathtype")

    def change_page(self, event):
        self.page, self.removing = event.Selected, False
        self.show_page()
        if not self.page_entries():
            self.status(tr("Nothing here yet."))

    def go_to(self, page):
        self.page = page
        self.dialog.getControl("pages").selectItemPos(page, True)
        self.show_page()

    def search(self, event=None):
        wanted = self.dialog.getControl("search").getText().strip().lstrip("\\").lower()
        if len(wanted) < 2:
            return
        everything = [e for _, page in PALETTE for e in entries(page)] + command_names()
        self.found = []
        for latex in sorted(everything, key=lambda e: not e.lower().startswith("\\" + wanted)):
            if wanted in latex.lower() and latex not in self.found:
                self.found.append(latex)
        self.go_to(len(PALETTE) + 1)
        self.status("" if self.found else tr("No symbol has this name."))

    def keep(self, event=None):
        """Add the selected part, or the whole equation, to the user's page."""
        chosen = self.edit.getSelectedText() if self.latex else ""
        try:
            latex = to_latex(from_latex(chosen) if chosen.strip() else self.current()[0])
        except ValueError as e:
            self.status(str(e), True)
            return
        favourites = self.settings["favourites"]
        if not latex.strip():
            self.status(tr("The formula is still empty"), True)
        elif len(favourites) >= COLUMNS * ROWS:
            self.status(tr("This page is full; remove an equation first."), True)
        else:
            if latex not in favourites:
                self.settings = settings.save(self.ctx, favourites=favourites + [latex])
            self.go_to(len(PALETTE))

    def forget(self, event=None):
        self.removing = True
        self.status(tr("Click the equation to remove."))

    # -- text
    @property
    def slot(self):
        return SLOT if self.latex else "<?>"

    def set_text(self, text):
        self.busy = True
        self.model.getByName("source").Text = text
        self.busy = False

    def set_tree(self, tree):
        try:
            text = to_latex(tree) if self.latex else formula_for(tree)[0]
        except ValueError as e:
            self.status(str(e), True)
            return
        self.set_text(text)
        self.refresh()

    def current(self):
        """-> (tree, formula or None, warnings) of the text; raises LatexError."""
        text = self.edit.getText()
        if not self.latex:
            return self.engine.tree(text), text, []
        tree = from_latex(text)
        if self.style["look"] != "math":
            return tree, None, []
        return (tree,) + formula_for(tree)

    def status(self, text, error=False):
        m = self.model.getByName("status")
        m.Label, m.TextColor = text, 0xB00020 if error else 0x606060

    def refresh(self, event=None):
        if self.busy:
            return
        text, view, warnings = self.edit.getText(), self.model.getByName("view"), []
        if not self.editing:
            self.display = self.chosen("place") > 0
        try:
            if not text.strip():
                view.Graphic = None
            elif not self.latex:
                view.Graphic = self.formula_graphic(text, 20)
            else:
                tree, _, warnings = self.current()
                view.Graphic = self.drawn(tree, 20, self.display, self.style["look"],
                                          self.style["colour"])
        except ValueError as e:
            self.status(str(e), True)       # keep the last good preview
            return
        self.status(tr("Note: %s", "; ".join(warnings)) if warnings else "")

    def switch(self, latex):
        if latex == self.latex:
            return
        try:
            tree, formula, _ = self.current()
            text = to_latex(tree) if latex else formula or formula_for(tree)[0]
        except Exception as e:
            self.busy = True
            self.model.getByName("tex").State = int(self.latex)
            self.model.getByName("sm").State = int(not self.latex)
            self.busy = False
            self.status(tr("Fix the formula first: %s", e), True)
            return
        self.latex = latex
        self.set_text(text)
        self.refresh()

    def insert(self, index):
        if self.removing and self.page == len(PALETTE):
            kept = list(self.settings["favourites"])
            del kept[index]
            self.settings = settings.save(self.ctx, favourites=kept)
            self.removing = False
            self.status("")
            self.show_page()
            return
        self.insert_piece(self.page_entries()[index])

    def insert_matrix(self, event=None):
        size = re.findall(r"\d+", self.dialog.getControl("size").getText())
        if len(size) != 2 or not all(1 <= int(n) <= 20 for n in size):
            self.status(tr("Write the size of the matrix like this: 3×4"), True)
            return
        rows, columns = map(int, size)
        row = " & ".join([SLOT] * columns)
        self.insert_piece("\\begin{pmatrix}%s\\end{pmatrix}" % " \\\\ ".join([row] * rows))

    def insert_piece(self, latex):
        piece = latex if self.latex else without_source(formula_for(from_latex(latex))[0])
        sel, text = self.edit.getSelection(), self.edit.getText()
        a, b = min(sel.Min, sel.Max), max(sel.Min, sel.Max)
        chosen = text[a:b]
        if chosen and chosen != self.slot and self.slot in piece:
            piece = piece.replace(self.slot, chosen, 1)
        before, after = text[:a], text[b:]
        if before and not before[-1].isspace() and (not self.latex or piece[0].isalnum()):
            piece = " " + piece
        if after[:1].isalnum() or (after and not self.latex):
            piece += " "
        elif not after and piece[-1].isalpha():
            piece += " "
        self.set_text(before + piece + after)
        self.refresh()
        self.edit.setFocus()
        if self.slot in piece:
            self.select_slot(a)
        else:
            end = a + len(piece)
            self.edit.setSelection(Selection(end, end))

    def colour(self, event):
        """Colour the selected part (or everything)."""
        if not event.Selected:
            return
        name = COLOUR_NAMES[event.Selected - 1]
        self.dialog.getControl("colour").selectItemPos(0, True)
        sel, text = self.edit.getSelection(), self.edit.getText()
        a, b = min(sel.Min, sel.Max), max(sel.Min, sel.Max)
        if a == b:
            a, b = 0, len(text)
        if not text[a:b].strip():
            self.status(tr("The formula is still empty"), True)
            return
        if self.latex:
            piece = "\\textcolor{%s}{%s}" % (name, text[a:b])
            whole = text[:a] + piece + text[b:]
            try:
                from_latex(whole)
            except LatexError:
                self.status(tr("Select a complete part of the equation first."), True)
                return
        else:
            value = int(COLOURS[name], 16)
            whole = "%scolor rgb %d %d %d {%s}%s" % (
                text[:a], value >> 16, value >> 8 & 255, value & 255, text[a:b], text[b:])
        self.set_text(whole)
        self.refresh()
        self.edit.setFocus()

    def select_slot(self, start):
        text = self.edit.getText()
        i = text.find(self.slot, start)
        if i < 0:
            i = text.find(self.slot)
        if i < 0:
            self.edit.setSelection(Selection(len(text), len(text)))
        else:
            self.edit.setSelection(Selection(i, i + len(self.slot)))

    def next_slot(self, event=None):
        sel = self.edit.getSelection()
        self.edit.setFocus()
        self.select_slot(max(sel.Min, sel.Max))

    # -- files and clipboard
    def pick(self, save):
        picker = self.smgr.createInstanceWithArgumentsAndContext(
            "com.sun.star.ui.dialogs.FilePicker", (10 if save else 0,), self.ctx)
        if save:
            picker.appendFilter(tr("MathType picture (*.wmf)"), "*.wmf")
            picker.setDefaultName(tr("equation.wmf"))
        else:
            picker.appendFilter(tr("MathType equation (*.wmf, *.bin)"), "*.wmf;*.bin")
        if picker.execute() != 1:
            return None
        return uno.fileUrlToSystemPath(picker.getSelectedFiles()[0])

    def open_file(self, event=None, path=None):
        path = path or self.pick(False)
        if not path:
            return
        try:
            with open(path, "rb") as f:
                tree = read_equation(f.read())
        except (ValueError, OSError) as e:
            self.status(tr("The file cannot be read: %s", tr(str(e))), True)
            return
        self.set_tree(tree)

    def save_file(self, event=None, path=None):
        try:
            tree = self.current()[0]
            path = path or self.pick(True)
            if not path:
                return
            look = "mathtype" if self.style["look"] == "math" else self.style["look"]
            wmf = typeset(self.ctx, tree, look, self.style["size"] or 12, self.style["colour"],
                          self.display).wmf()
            with open(path, "wb") as f:
                f.write(add_mtef_to_wmf(
                    wmf, write_mtef(tree, not self.display, self.style["size"] or 12)))
        except (ValueError, OSError) as e:
            self.status(tr("Cannot save: %s", tr(str(e))), True)
            return
        self.status(tr("Saved: %s", path))

    def clipboard(self):
        return self.service("com.sun.star.datatransfer.clipboard.SystemClipboard")

    def copy(self, event=None):
        kind = COPY[self.chosen("format")]
        try:
            tree = self.current()[0]
        except ValueError as e:
            self.status(str(e), True)
            return
        if kind == "mathml":
            text = to_mathml(tree, self.display)
        elif kind == "asciimath":
            text = to_asciimath(tree)
        else:
            text = {"latex": "%s", "$": "$%s$", "\\[": "\\[%s\\]"}[kind] % to_latex(tree)
        self.clipboard().setContents(_PlainText(text), None)
        self.settings = settings.save(self.ctx, copy=kind)
        self.status(tr("Copied to the clipboard"))

    def paste(self, event=None):
        contents, text = self.clipboard().getContents(), None
        for flavor in contents.getTransferDataFlavors() if contents else ():
            if flavor.MimeType.startswith("text/plain;charset=utf-16"):
                text = contents.getTransferData(flavor)
        if not text or not text.strip():
            self.status(tr("There is no text on the clipboard."), True)
            return
        try:
            m = re.search(r"<(\w+:)?math\b.*</(\w+:)?math>", text, re.S)
            tree = from_mathml(m.group(0)) if m else from_latex(text)
        except (ValueError, SyntaxError) as e:
            if m or not self.latex:
                self.status(str(e), True)
            else:
                self.set_text(text)         # let the user mend the LaTeX
                self.refresh()
            return
        self.set_tree(tree)

    def accept(self, event=None):
        try:
            tree = self.current()[0]
        except ValueError as e:
            self.status(str(e), True)
            return
        if not to_latex(tree).strip():
            self.status(tr("The formula is still empty"), True)
            return
        self.result = tree
        if not self.editing:
            self.place = PLACES[self.chosen("place")]
        self.dialog.endExecute()


from com.sun.star.datatransfer import DataFlavor, XTransferable  # noqa: E402


class _PlainText(unohelper.Base, XTransferable):
    MIME = "text/plain;charset=utf-16"

    def __init__(self, text):
        self.text = text

    def getTransferData(self, flavor):
        return self.text

    def getTransferDataFlavors(self):
        f = DataFlavor()
        f.MimeType, f.HumanPresentableName = self.MIME, "Unicode-Text"
        f.DataType = uno.getTypeByName("string")
        return (f,)

    def isDataFlavorSupported(self, flavor):
        return flavor.MimeType.startswith("text/plain")
