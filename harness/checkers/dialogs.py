"""Looks at the dialogs of the LibreOffice extension, in both languages: does every text fit, does nothing overlap,
can everything be reached.  usage: /usr/bin/python3 dialogs.py EXTENSION_SOURCE en|id
-> one JSON line per check, and one with all texts"""
import json
import re
import sys
import tempfile

sys.path.insert(0, sys.argv[1] + "/pythonpath")
from uno_office import Office  # noqa: E402
import uno  # noqa: E402
from mtmath import dialogs, i18n, settings  # noqa: E402
from mtmath.editor import Editor  # noqa: E402
from mtmath.engine import from_latex  # noqa: E402


def say(ok, kind, item, detail=""):
    print(json.dumps({"ok": bool(ok), "kind": kind, "item": item, "detail": str(detail)}))


def look(name, dialog):
    """Every control of a dialog."""
    dialog.show_window()
    boxes, model = [], dialog.model
    for n in model.getElementNames():
        m, c = model.getByName(n), dialog.dialog.getControl(n)
        kind = m.getServiceName().rsplit(".", 1)[-1]
        have, want = c.getPosSize(), c.getPreferredSize()
        text = getattr(m, "Label", "") or ""
        if kind in ("Button", "RadioButton", "CheckBox") or kind == "FixedText" and not getattr(m, "MultiLine", False):
            if text:
                say(want.Width <= have.Width, "cut off", "%s %s" % (name, n), '"%s" needs %d, has %d' % (text, want.Width, have.Width))
        if kind == "FixedText" and getattr(m, "MultiLine", False) and text:
            size = c.getMinimumSize() if want.Width <= have.Width else c.calcAdjustedSize(uno.createUnoStruct("com.sun.star.awt.Size", have.Width, 0))
            say(size.Height <= have.Height, "cut off", "%s %s" % (name, n), '"%s" needs a height of %d, has %d' % (text[:40], size.Height, have.Height))
        if kind == "ListBox":
            for entry in m.StringItemList:
                m.SelectedItems = (m.StringItemList.index(entry),)
            widest = max(m.StringItemList, key=len, default="")
            probe = model.createInstance("com.sun.star.awt.UnoControlFixedTextModel")
            probe.Label, probe.Name, probe.Width, probe.Height = widest, "probe", 10, 10
            model.insertByName("probe", probe)
            need = dialog.dialog.getControl("probe").getPreferredSize().Width + 24
            model.removeByName("probe")
            say(need <= have.Width, "cut off", "%s %s" % (name, n), '"%s" needs %d, has %d' % (widest, need, have.Width))
        inside = m.PositionX >= 0 and m.PositionY >= 0 and m.PositionX + m.Width <= model.Width and m.PositionY + m.Height <= model.Height
        say(inside, "outside", "%s %s" % (name, n))
        for o, x, y, w, h in boxes:
            apart = x + w <= m.PositionX or m.PositionX + m.Width <= x or y + h <= m.PositionY or m.PositionY + m.Height <= y
            if not apart:
                say(False, "overlap", "%s %s and %s" % (name, o, n))
        boxes.append((n, m.PositionX, m.PositionY, m.Width, m.Height))
        if kind in ("Edit", "ListBox", "ImageControl", "Button") and not text:
            label = getattr(m, "HelpText", "") or any(getattr(model.getByName(b[0]), "Label", "") and abs(b[2] - m.PositionY) < 8 and b[1] < m.PositionX for b in boxes[:-1])
            if not re.match(r"b\d+$", n):
                say(label or kind == "ImageControl" or n == "source", "no name", "%s %s" % (name, n))
        if kind == "Button":
            say(m.Height >= 13, "too small", "%s %s" % (name, n), m.Height)


def picker(ctx, office):
    from mtmath import numbering, reference
    doc = office.open("private:factory/swriter")
    for latex in (r"x^{2}", r"\frac{a}{b}", r"\sqrt{y}"):
        numbering.insert_display(ctx, doc, doc.getCurrentController().getViewCursor(), from_latex(latex), settings.DEFAULTS, "right")
        doc.getText().insertString(doc.getText().getEnd(), "\n", False)
        doc.getCurrentController().getViewCursor().gotoEnd(False)
    dialog = reference.ReferencePicker(ctx, None, doc, [e for e in numbering.read(doc) if e.get("number")])
    for wanted, count in (("2", 2), ("(3)", 1), ("\\frac", 1), ("SQRT", 1), ("", 3), ("zz", 0)):
        dialog.find.setText(wanted)
        dialog.search()
        say(len(dialog.places) == dialog.list.getItemCount() == count, "refer", "search " + wanted, dialog.places)
    dialog.find.setText("")
    dialog.search()
    return dialog


tree = from_latex(r"\frac{a}{b}+\sqrt{x}")
with Office(tempfile.mkdtemp(prefix="fi-dialogs")) as office:
    ctx, texts = office.ctx, {}
    style = {k: settings.load(ctx)[k] for k in ("look", "size", "colour")}
    makers = {
        "editor": lambda: Editor(ctx), "editor while editing": lambda: Editor(ctx, tree=tree, editing=True),
        "format": lambda: dialogs.FormatDialog(ctx, None, True, style), "number": lambda: dialogs.NumberDialog(ctx, None, settings.load(ctx)),
        "chapter": lambda: dialogs.PointDialog(ctx, None, [("EqSet_3_x_1", "Bab 3")], None, None), "chapter, none yet": lambda: dialogs.PointDialog(ctx, None, [], None, None),
        "reference": lambda: picker(ctx, office),
        "settings": lambda: dialogs.SettingsDialog(ctx, None, settings.load(ctx)),
        "about": lambda: dialogs.AboutDialog(ctx, None),
        "export": lambda: dialogs.ExportDialog(ctx, None, "/tmp"),
    }
    for language in sys.argv[2:]:
        i18n.set_language(language)
        for name, make in makers.items():
            try:
                d = make()
            except Exception as e:
                say(False, "error", "%s %s" % (language, name), repr(e)[:300])
                continue
            look("%s %s" % (language, name), d)
            if name.startswith("editor"):       # every page of symbols
                for page in range(len(d.model.getByName("pages").StringItemList) - 2):
                    d.go_to(page)
                    filled = [n for n in d.model.getElementNames() if re.match(r"b\d+$", n) and (d.model.getByName(n).Graphic is not None or d.model.getByName(n).Label)]
                    say(filled, "empty group", "%s %s %d" % (language, name, page))
                for wrong in (r"\frac{a}{", r"\unknown", "a}", r"\left( a"):
                    d.set_text(wrong)
                    d.refresh()
                    message = d.model.getByName("status").Label
                    say(message, "no message", "%s %s" % (language, wrong))
                    control = d.dialog.getControl("status")
                    say(control.getPreferredSize().Width <= control.getPosSize().Width, "cut off", "%s message for %s" % (language, wrong), message)
                    texts[wrong] = [message]
            texts[name] = ([d.model.Title] + [getattr(d.model.getByName(n), a) for n in d.model.getElementNames() for a in ("Label", "HelpText") if not re.match(r"b\d+$", n) and hasattr(d.model.getByName(n), a)])
            d.close()
    print(json.dumps({"texts": texts}))
