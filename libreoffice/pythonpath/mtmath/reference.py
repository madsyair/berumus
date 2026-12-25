"""Dialog that lets the user pick a numbered equation to refer to."""
import re

from .editor import Dialog, listener
from .engine import to_latex
from .i18n import tr
from .numbering import equation_beside, label
from .office import MathEngine, object_tree


def _bare(latex):
    return re.sub(r"\s", "", latex).lower()


class ReferencePicker(Dialog):
    """run() returns the chosen number field, or None when cancelled."""

    def __init__(self, ctx, parent, doc, events):
        super().__init__(ctx, parent, 260, 208, tr("Equation Reference"))
        self.fields, self.result = [e["field"] for e in events], None
        self.engine = MathEngine(ctx)
        self.trees, self.labels, self.keys = [], [], []
        for event in events:
            field, number = event["field"], label(event)
            tree, latex = None, ""
            obj = equation_beside(doc, field.getAnchor())
            if obj is not None:
                try:
                    tree = object_tree(self.engine, doc, obj)
                    latex = to_latex(tree)
                except Exception:       # unreadable equation: show its number only
                    pass
            self.trees.append(tree)
            self.labels.append("(%s)   %s" % (number, latex[:90]))
            self.keys.append((number.lower(), _bare(latex)))
        self.places = list(range(len(events)))      # those in the list
        self.add("FixedText", "label", 6, 6, 248, 10, Label=tr("Refer to equation:"))
        self.add("FixedText", "l1", 6, 20, 90, 10, Label=tr("Find by number or LaTeX:"))
        self.add("Edit", "find", 98, 18, 156, 14)
        self.add("ListBox", "list", 6, 36, 248, 80, HelpText=tr("Refer to equation:"),
                 StringItemList=tuple(self.labels),
                 SelectedItems=(0,))
        self.add("ImageControl", "view", 6, 121, 248, 60, BackgroundColor=0xFFFFFF,
                 Border=2, ScaleImage=False)
        self.add("Button", "ok", 138, 187, 60, 15, Label=tr("Insert"), DefaultButton=True)
        self.add("Button", "cancel", 203, 187, 51, 15, Label=tr("Cancel"), PushButtonType=2)
        self.list = self.dialog.getControl("list")
        self.list.addItemListener(listener(self.show))
        self.list.addActionListener(listener(self.accept))      # double click
        self.on("ok", self.accept)
        self.find = self.dialog.getControl("find")
        self.find.addTextListener(listener(self.search))

    def search(self, event=None):
        wanted = _bare(self.find.getText())
        number = wanted.strip("()[]{}<>")
        self.places = [i for i, (n, latex) in enumerate(self.keys)
                       if not wanted or (number and n.startswith(number)) or wanted in latex]
        self.list.removeItems(0, self.list.getItemCount())
        self.list.addItems(tuple(self.labels[i] for i in self.places), 0)
        if self.places:
            self.list.selectItemPos(0, True)
        self.show()

    def selected(self):
        i = self.list.getSelectedItemPos()
        return self.places[i] if 0 <= i < len(self.places) else -1

    def show(self, event=None):
        i = self.selected()
        self.model.getByName("view").Graphic = self.drawn(self.trees[i], 16) \
            if i >= 0 and self.trees[i] is not None else None

    def accept(self, event=None):
        i = self.selected()
        if i >= 0:
            self.result = self.fields[i]
            self.dialog.endExecute()

    def run(self):
        self.show_window()
        self.find.setFocus()
        self.show()
        try:
            self.dialog.execute()
            return self.result
        finally:
            self.close()
