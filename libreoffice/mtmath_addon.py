"""Menu commands of the extension (service:org.mtmath.Commands?<command>)."""
import os
import tempfile
import traceback

import uno
import unohelper
from com.sun.star.awt import XCallback, XMouseClickHandler
from com.sun.star.awt.MessageBoxType import ERRORBOX, INFOBOX, QUERYBOX
from com.sun.star.beans import PropertyValue
from com.sun.star.text.TextContentAnchorType import AS_CHARACTER
from com.sun.star.task import XJob, XJobExecutor

from mtmath import i18n
from mtmath.errors import LatexError, MtefError
from mtmath.i18n import Refused, tr
from mtmath.menu import titles
from mtmath.product import NAME

IMPLEMENTATION = "org.mtmath.Commands"
DOUBLE_CLICK = "org.mtmath.DoubleClick"
AFTER_SAVING = "org.mtmath.AfterSaving"
MENU = "/org.openoffice.Office.Addons/AddonUI/OfficeMenuBar/org.mtmath.menu"


class Commands(unohelper.Base, XJobExecutor):
    def __init__(self, ctx):
        self.ctx = ctx
        self.desktop = ctx.ServiceManager.createInstanceWithContext(
            "com.sun.star.frame.Desktop", ctx)

    def trigger(self, command):
        try:
            i18n.load(self.ctx)
            if command == "language":
                self.do_language()
                return
            self.translate_menu()       # a new version may have added entries
            if command == "about":
                self.do_about()
                return
            doc = self.desktop.getCurrentComponent()
            if doc is None or not doc.supportsService("com.sun.star.text.TextDocument"):
                self.message(tr("Open a Writer document first."), True)
                return
            self.check_writable(command, doc)
            getattr(self, "do_" + command)(doc)
        except Refused as error:
            self.message(str(error), True)
        except (LatexError, MtefError) as error:    # an equation that cannot be read or is too large
            self.message(tr(str(error)), True)
        except Exception:
            self.message(tr("An error occurred:") + "\n" + traceback.format_exc(), True)

    @staticmethod
    def check_writable(command, doc):
        """Say it before anything is done, not for each equation."""
        if doc.isReadonly() and command not in ("next", "previous", "settings", "export", "exportword", "exportfiles", "ocr_remove"):
            raise Refused(tr("This document is open for reading only, so nothing in it can be changed."))

    # -- helpers
    def service(self, name):
        return self.ctx.ServiceManager.createInstanceWithContext(name, self.ctx)

    def window(self):
        return self.desktop.getCurrentFrame().getContainerWindow()

    def settings(self):
        from mtmath import settings
        return settings.load(self.ctx)

    def box(self, kind, buttons, text):
        frame = self.desktop.getCurrentFrame()
        parent = frame.getContainerWindow() if frame else None
        return self.service("com.sun.star.awt.Toolkit").createMessageBox(
            parent, kind, buttons, NAME, text).execute()

    def message(self, text, error=False):
        self.box(ERRORBOX if error else INFOBOX, 1, text)

    def ask(self, text, yes=False):
        """yes: the answer that Enter gives"""
        return self.box(QUERYBOX, 3 | (0x40000 if yes else 0), text) == 2

    def report(self, text, warnings=(), errors=()):
        if warnings:
            text += "\n\n" + tr("Differences in appearance:") + "\n- " + "\n- ".join(warnings)
        if errors:
            text += "\n\n%s\n- %s" % (
                tr("%d could not be converted and were left as they are:", len(errors)),
                "\n- ".join(errors[:8]))
        self.message(text)

    def translate_menu(self):
        """Store the menu titles in the chosen language (shown from the next start)."""
        path = PropertyValue()
        path.Name, path.Value = "nodepath", MENU
        menu = self.service(
            "com.sun.star.configuration.ConfigurationProvider"
        ).createInstanceWithArguments(
            "com.sun.star.configuration.ConfigurationUpdateAccess", (path,))
        changed = False
        for name, title in titles():
            item = menu.getByHierarchicalName(name)
            if item.getPropertyValue("Title") != tr(title):
                item.setPropertyValue("Title", tr(title))
                changed = True
        if changed:
            menu.commitChanges()

    def cursor(self, doc):
        """The text cursor; when an object is selected it goes right behind that."""
        controller = doc.getCurrentController()
        chosen = controller.getSelection()
        if chosen is not None and hasattr(chosen, "getAnchor"):
            controller.select(chosen.getAnchor().getEnd())
            if chosen.AnchorType == AS_CHARACTER:
                controller.getViewCursor().goRight(1, False)
        return controller.getViewCursor()

    def save_as(self, doc, ending, title, extension):
        """Ask for a file name.  -> path, or None"""
        picker = self.ctx.ServiceManager.createInstanceWithArgumentsAndContext(
            "com.sun.star.ui.dialogs.FilePicker", (10,), self.ctx)
        picker.appendFilter(title, "*" + extension)
        picker.setDefaultName((doc.getTitle().rsplit(".", 1)[0] or tr("document"))
                              + ending + extension)
        if picker.execute() != 1:
            return None
        path = uno.fileUrlToSystemPath(picker.getSelectedFiles()[0])
        if not path.lower().endswith(extension):
            path += extension
        if uno.systemPathToFileUrl(path) == doc.getURL():
            self.message(tr("Choose another name; the open document will not be overwritten."), True)
            return None
        return path

    # -- commands
    def do_language(self):
        """Switch English <-> Indonesian, menu titles included."""
        i18n.save(self.ctx, "en" if i18n.language() == "id" else "id")
        self.translate_menu()
        self.message(tr(
            "The interface is now in English. The menu follows when LibreOffice is restarted."))

    def do_about(self, doc=None):
        from mtmath.dialogs import AboutDialog
        AboutDialog(self.ctx, self.window()).run()

    def do_edit(self, doc):
        from mtmath import office
        obj = office.selected_equation(doc)
        if obj is None:
            self.insert(doc)
            return
        with office.MathEngine(self.ctx) as engine:
            tree = office.object_tree(engine, doc, obj)
        if tree is None:
            self.message(tr("The text kept with this equation is damaged."), True)
            return
        from mtmath.editor import Editor
        style = office.style_of(self.ctx, doc, obj)
        new = Editor(self.ctx, self.window(), tree, style, True,
                     display=office.shown_large(obj)).run()
        if new is not None:
            with office.Undo(doc, tr("Equation")):
                office.replace_object(self.ctx, doc, obj, new, style)

    def insert(self, doc, place="inline", source="", look=None):
        from mtmath import numbering, office
        from mtmath.editor import Editor
        style = dict(office.current_style(self.ctx), look=look) if look else None
        editor = Editor(self.ctx, self.window(), place=place, source=source, style=style)
        tree = editor.run()
        if tree is None:
            return
        cursor = self.cursor(doc)
        with office.Undo(doc, tr("Equation")):
            if editor.place == "inline":
                office.insert_equation(self.ctx, doc, cursor.getStart(), tree, False, style)
            else:
                numbering.insert_display(self.ctx, doc, cursor, tree, self.settings(),
                                         {"right": "right", "left": "left"}.get(editor.place), style)

    def do_insert_inline(self, doc):
        self.insert(doc, "inline")

    def do_insert_display(self, doc):
        self.insert(doc, "display")

    def do_insert_right(self, doc):
        self.insert(doc, "right")

    def do_insert_left(self, doc):
        self.insert(doc, "left")

    def do_insert_math(self, doc):
        self.insert(doc, "inline", look="math")

    def do_format(self, doc):
        from mtmath import office, settings
        from mtmath.dialogs import FormatDialog
        obj = office.selected_equation(doc)
        style = office.style_of(self.ctx, doc, obj) if obj is not None \
            else office.current_style(self.ctx)
        chosen = FormatDialog(self.ctx, self.window(), obj is not None, style).run()
        if chosen is None:
            return
        style = {k: chosen[k] for k in ("look", "size", "colour")}
        if chosen["default"]:
            settings.save(self.ctx, **style)
        if chosen["scope"] != "new":
            done, warnings, errors = office.format_equations(
                self.ctx, doc, [obj] if chosen["scope"] == "selected" else office.objects(doc),
                style)
            if chosen["scope"] == "all" or warnings or errors:
                self.report(tr("Equations changed: %d.", done), warnings, errors)

    def do_toggle(self, doc):
        """Equation <-> its LaTeX, at the cursor or in the selection."""
        from mtmath import office
        controller = doc.getCurrentController()
        obj = office.selected_equation(doc)
        errors = []
        if obj is None:
            cursor = self.cursor(doc)
            if cursor.isCollapsed():
                done, errors = office.latex_to_formulas(self.ctx, doc, at=cursor)
                if not done and not errors:
                    obj = office.equation_touching(doc, cursor)
            else:
                done, errors = office.latex_to_formulas(self.ctx, doc, cursor)
            if obj is None and not done and not errors:
                self.message(tr("Select an equation, or put the cursor in LaTeX between "
                                "$…$, $$…$$, \\(…\\) or \\[…\\]."))
        if obj is not None:
            place = obj.getAnchor().getEnd()
            errors = office.formulas_to_latex(self.ctx, doc, [obj])[1]
            if not errors:              # leave the cursor where the equation was
                controller.select(place)
        if errors:
            self.message("\n".join(errors[:8]), True)

    def do_next(self, doc, forward=True):
        from mtmath import office
        obj = office.neighbour(doc, forward)
        if obj is None:
            self.message(tr("There are no equations in this document."))
        else:
            doc.getCurrentController().select(obj)

    def do_previous(self, doc):
        self.do_next(doc, False)

    def do_settings(self, doc):
        from mtmath import settings
        from mtmath.dialogs import SettingsDialog
        chosen = SettingsDialog(self.ctx, self.window(), self.settings()).run()
        if chosen is not None:
            settings.save(self.ctx, **chosen)

    # -- numbers
    def do_number(self, doc):
        from mtmath import numbering
        selected = doc.getCurrentController().getSelection()
        if selected is not None and hasattr(selected, "getAnchor"):
            where = selected.getAnchor()
        else:
            where = doc.getCurrentController().getViewCursor()
        if numbering.equation_beside(doc, where) is None:
            self.message(tr("Select an equation, or put the cursor on its line."), True)
            return
        result = numbering.number_equation(doc, where, self.settings())
        if result == "numbered":
            self.message(tr("This equation already has a number."))
        elif result == "inline":
            self.message(tr("Only an equation on a line of its own can be numbered."), True)

    def do_numberall(self, doc):
        from mtmath import numbering
        self.message(tr("Equations numbered: %d.", numbering.number_all(doc, self.settings())))

    def do_reference(self, doc):
        from mtmath import numbering
        from mtmath.reference import ReferencePicker
        events = [e for e in numbering.read(doc) if e.get("number")]
        if not events:
            self.message(tr("There are no numbered equations yet."))
            return
        selected = doc.getCurrentController().getSelection()
        if selected is not None and hasattr(selected, "getAnchor"):
            self.message(tr("Put the cursor in the text first."), True)
            return
        field = ReferencePicker(self.ctx, self.window(), doc, events).run()
        if field is not None:
            numbering.insert_reference(
                doc, doc.getCurrentController().getViewCursor(), field, self.settings())

    def do_numberformat(self, doc):
        from mtmath import numbering, settings
        from mtmath.dialogs import NumberDialog
        now = dict(self.settings(), **numbering.document_format(numbering.read(doc)))
        chosen = NumberDialog(self.ctx, self.window(), now).run()
        if chosen is None:
            return
        settings.save(self.ctx, **chosen)
        numbering.format_numbers(doc, chosen)

    def do_numberpoint(self, doc):
        from mtmath import numbering, settings
        from mtmath.dialogs import PointDialog

        def describe(point):
            values = ["%s %s" % (tr(name), point[key]) for name, key in (
                ("Chapter", "chapter"), ("Section", "section")) if point[key] is not None]
            return ", ".join(values) + " \u2013 " + point["text"][:40]

        view = doc.getCurrentController().getViewCursor()
        points = [(p["name"], describe(p)) for p in numbering.points(doc)]
        chosen = PointDialog(
            self.ctx, self.window(), points,
            lambda name: view.gotoRange(doc.getBookmarks().getByName(name).getAnchor(), False),
            lambda name: numbering.remove_point(doc, name)).run()
        if chosen is not None:
            settings.save(self.ctx, **numbering.set_point(
                doc, view, chosen["chapter"], chosen["section"], self.settings()))

    def do_numberupdate(self, doc):
        from mtmath import numbering
        numbering.update(doc)

    # -- whole documents
    def do_import(self, doc):
        from mtmath import office
        done, warnings, errors = office.convert_mathtype(self.ctx, doc)
        if not done and not errors:
            self.message(tr("There are no MathType equations in this document."))
        else:
            self.report(tr("MathType equations converted: %d.", done), warnings, errors)

    def do_export(self, doc):
        from mtmath import office
        path = self.save_as(doc, "-mathtype", "Word (*.docx)", ".docx")
        if path:
            done, errors = office.export_docx(self.ctx, doc, path)
            self.report(tr("Equations saved as equation objects: %d\n%s", done, path), (), errors)

    def do_exportword(self, doc):
        from mtmath import office
        path = self.save_as(doc, "-word", "Word (*.docx)", ".docx")
        if path:
            done, errors = office.export_word_equations(self.ctx, doc, path)
            self.report(tr("Equations saved as Word equations: %d\n%s", done, path), (), errors)

    def do_exportfiles(self, doc):
        from mtmath import office
        from mtmath.dialogs import ExportDialog
        url = doc.getURL()
        folder = os.path.dirname(uno.fileUrlToSystemPath(url)) if url.startswith("file:") \
            else os.path.expanduser("~")
        chosen = ExportDialog(self.ctx, self.window(), folder).run()
        if chosen is None:
            return
        done, errors = office.export_files(self.ctx, doc, **chosen)
        self.report(tr("Equations saved in %s: %d.", chosen["folder"], done), (), errors)

    def do_fromlatex(self, doc, look=None):
        from mtmath import office
        selection = None
        selected = doc.getCurrentController().getSelection()
        if selected is not None and hasattr(selected, "getCount") and \
                selected.supportsService("com.sun.star.text.TextRanges") and \
                selected.getCount() == 1 and selected.getByIndex(0).getString():
            selection = selected.getByIndex(0)
        done, errors = office.latex_to_formulas(self.ctx, doc, selection, look=look)
        if not done and not errors:
            self.message(tr("There is no LaTeX between $…$, $$…$$, \\(…\\), \\[…\\] or "
                            "[tex]…[/tex]."))
        else:
            self.report(tr("LaTeX formulas converted: %d.", done), (), errors)

    def do_latextomath(self, doc):
        self.do_fromlatex(doc, "math")

    def do_tomath(self, doc, to_math=True):
        """The selected equation, or all of them."""
        from mtmath import office
        obj = office.selected_equation(doc)
        done, warnings, errors = office.convert_math(
            self.ctx, doc, to_math, None if obj is None else [obj])
        if done or errors:
            self.report(tr("Equations converted: %d.", done), warnings, errors)
        else:
            self.message(tr("There are no equations to convert.") if to_math else tr(
                "There are no LibreOffice Math formulas to convert."))

    def do_frommath(self, doc):
        self.do_tomath(doc, False)

    def do_tolatex(self, doc):
        from mtmath import office
        done, errors = office.formulas_to_latex(self.ctx, doc)
        self.report(tr("Equations turned into LaTeX text: %d.", done), (), errors)

    # -- equations from pictures
    def do_ocr_clipboard(self, doc):
        contents = self.service(
            "com.sun.star.datatransfer.clipboard.SystemClipboard").getContents()
        for wanted in ("image/png", "image/bmp", "application/x-openoffice-bitmap"):
            for flavor in contents.getTransferDataFlavors() if contents else ():
                if flavor.MimeType.startswith(wanted):
                    data = contents.getTransferData(flavor)
                    self.recognise(doc, getattr(data, "value", data))
                    return
        self.message(tr("There is no picture on the clipboard. Take a screenshot of the "
                        "equation and copy it first."))

    def do_ocr_file(self, doc):
        picker = self.service("com.sun.star.ui.dialogs.FilePicker")
        picker.appendFilter(tr("Pictures"), "*.png;*.jpg;*.jpeg;*.bmp;*.gif;*.tif;*.tiff;*.webp")
        if picker.execute() == 1:
            with open(uno.fileUrlToSystemPath(picker.getSelectedFiles()[0]), "rb") as f:
                self.recognise(doc, f.read())

    def do_ocr_selected(self, doc):
        from mtmath import equations
        chosen = doc.getCurrentController().getSelection()
        if chosen is None or not hasattr(chosen, "supportsService") or \
                not chosen.supportsService("com.sun.star.text.TextGraphicObject"):
            self.message(tr("Select a picture in the document first."))
        elif equations.is_picture(chosen):
            self.message(tr("This is already an equation; double-click it to edit it."))
        else:
            data = equations.stored(self.ctx, chosen.Graphic)
            self.recognise(doc, data)

    def recognise(self, doc, picture):
        """Read the equation in a picture and open it in the editor for checking."""
        from mtmath import ocr, office
        from mtmath.dialogs import ProgressDialog
        if not ocr.ready():
            if not self.ask(tr("Reading equations from pictures needs a recogniser that runs on "
                               "this computer; your pictures are not sent anywhere. It is "
                               "downloaded once (about 250 MB, from %s).\n\nDownload it now?",
                               ocr.SITES)):
                return
            job = ProgressDialog(self.ctx, self.window(), tr("Setting up the recogniser"),
                                 ocr.install).run()
            if job.error or not job.finished:
                self.message(job.error or tr("Cancelled."), True)
                return
        handle, path = tempfile.mkstemp(suffix=".img", prefix="mtmath")
        try:
            with os.fdopen(handle, "wb") as f:
                f.write(picture)
            job = ProgressDialog(self.ctx, self.window(), tr("Reading the equation…"),
                                 lambda progress, stopped: ocr.read(path, stopped), False).run()
        finally:
            office.discard(path)
        if job.stopped.is_set() and not job.finished:
            return
        if job.error:
            self.message(job.error, True)
        elif job.result:
            empty = not office.paragraph_at(self.cursor(doc)).getString().strip()
            self.insert(doc, "display" if empty else "inline", job.result[0])

    def do_ocr_remove(self, doc):
        from mtmath import ocr
        if not os.path.isdir(ocr.folder()):
            self.message(tr("The recogniser is not on this computer."))
        elif self.ask(tr("Remove the recogniser in %s?", ocr.folder())):
            ocr.remove()


class DoubleClick(unohelper.Base, XJob):
    """Runs for each opened document: a double click on an equation opens the editor."""

    def __init__(self, ctx):
        self.ctx = ctx

    def execute(self, arguments):
        try:
            for argument in arguments:
                if argument.Name == "Environment":
                    for value in argument.Value:
                        if value.Name == "Model" and value.Value.supportsService(
                                "com.sun.star.text.TextDocument"):
                            controller = value.Value.getCurrentController()
                            if controller is not None:
                                controller.addMouseClickHandler(_Clicks(self.ctx, value.Value))
        except Exception:           # never disturb the opening of a document
            traceback.print_exc()


class AfterSaving(unohelper.Base, XJob):
    """Runs when a document was saved: some formats keep equations as pictures only."""
    told = set()                    # once for each file

    def __init__(self, ctx):
        self.ctx = ctx

    def execute(self, arguments):
        try:
            environment = next((a.Value for a in arguments if a.Name == "Environment"), ())
            doc = next((v.Value for v in environment if v.Name == "Model"), None)
            if doc is None or not doc.supportsService("com.sun.star.text.TextDocument") \
                    or doc.getURL() in self.told or not doc.getURL().startswith("file:") \
                    or any(p.Name == "Hidden" and p.Value for p in doc.getArgs()):
                return
            from mtmath import office
            count = office.lost_by_saving(doc)
            if not count:
                return
            self.told.add(doc.getURL())
            # Asked when the saving is over, so that a program that saves does not wait for an answer.
            self.ctx.ServiceManager.createInstanceWithContext("com.sun.star.awt.AsyncCallback", self.ctx) \
                .addCallback(_AskForCopy(self.ctx, doc, count), None)
        except Exception:           # never disturb the saving of a document
            traceback.print_exc()


class _AskForCopy(unohelper.Base, XCallback):
    def __init__(self, ctx, doc, count):
        self.ctx, self.doc, self.count = ctx, doc, count

    def notify(self, _):
        from mtmath import office
        commands = Commands(self.ctx)
        try:
            self.doc.getURL()
        except Exception:           # saved and closed at once
            commands.message(tr("In this file format %d equations become pictures that can no longer be "
                                "edited.", self.count))
            return
        try:
            if commands.ask(tr("In this file format %d equations become pictures that can no longer be "
                               "edited. Save a copy as .odt too, in which they stay equations?", self.count), True):
                commands.message(tr("Saved: %s", office.save_beside(self.doc)))
        except Exception as e:
            commands.message(tr("The copy was not saved: %s", str(e) or type(e).__name__), True)


class _Clicks(unohelper.Base, XMouseClickHandler, XCallback):
    def __init__(self, ctx, doc):
        self.ctx, self.doc = ctx, doc

    def mousePressed(self, event):
        if event.ClickCount != 2 or event.Buttons != 1:
            return False
        try:
            from mtmath import office
            obj = office.selected_equation(self.doc)
            if obj is None or office.is_math(obj):
                return False        # LibreOffice has its own editor for its formulas
        except Exception:
            return False
        # Open the editor when the click has been dealt with.
        self.ctx.ServiceManager.createInstanceWithContext(
            "com.sun.star.awt.AsyncCallback", self.ctx).addCallback(self, None)
        return True

    def mouseReleased(self, event):
        return False

    def notify(self, data):
        Commands(self.ctx).trigger("edit")

    def disposing(self, event):
        self.doc = None


g_ImplementationHelper = unohelper.ImplementationHelper()
g_ImplementationHelper.addImplementation(Commands, IMPLEMENTATION, (IMPLEMENTATION,))
g_ImplementationHelper.addImplementation(DoubleClick, DOUBLE_CLICK, (DOUBLE_CLICK,))
g_ImplementationHelper.addImplementation(AfterSaving, AFTER_SAVING, (AFTER_SAVING,))
