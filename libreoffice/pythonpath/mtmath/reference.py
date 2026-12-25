"""Dialog that lets the user pick a numbered equation to refer to."""
from .editor import Dialog, listener
from .engine import to_latex
from .i18n import tr
from .numbering import equation_beside
from .office import MathEngine, object_tree


class ReferencePicker(Dialog):
    """run() returns the chosen number field, or None when cancelled."""

    def __init__(self, ctx, parent, doc, fields):
        super().__init__(ctx, parent, 260, 190, tr("Equation Reference"))
        self.fields, self.result = fields, None
        self.engine = MathEngine(ctx)
        self.trees, labels = [], []
        for field in fields:
            tree, latex = None, ""
            obj = equation_beside(doc, field.getAnchor())
            if obj is not None:
                try:
                    tree = object_tree(self.engine, doc, obj)
                    latex = to_latex(tree)
                except Exception:       # unreadable equation: show its number only
                    pass
            self.trees.append(tree)
            labels.append("(%s)   %s" % (field.getPresentation(False), latex[:90]))
        self.add("FixedText", "label", 6, 6, 248, 10, Label=tr("Refer to equation:"))
        self.add("ListBox", "list", 6, 18, 248, 80, StringItemList=tuple(labels),
                 SelectedItems=(0,))
        self.add("ImageControl", "view", 6, 103, 248, 60, BackgroundColor=0xFFFFFF,
                 Border=2, ScaleImage=False)
        self.add("Button", "ok", 138, 169, 60, 15, Label=tr("Insert"), DefaultButton=True)
        self.add("Button", "cancel", 203, 169, 51, 15, Label=tr("Cancel"), PushButtonType=2)
        self.list = self.dialog.getControl("list")
        self.list.addItemListener(listener(self.show))
        self.list.addActionListener(listener(self.accept))      # double click
        self.on("ok", self.accept)

    def show(self, event=None):
        i = self.list.getSelectedItemPos()
        self.model.getByName("view").Graphic = self.drawn(self.trees[i], 16) \
            if i >= 0 and self.trees[i] is not None else None

    def accept(self, event=None):
        i = self.list.getSelectedItemPos()
        if i >= 0:
            self.result = self.fields[i]
            self.dialog.endExecute()

    def run(self):
        self.show_window()
        self.list.setFocus()
        self.show()
        try:
            self.dialog.execute()
            return self.result
        finally:
            self.close()
