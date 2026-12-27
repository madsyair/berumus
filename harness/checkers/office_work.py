"""The LibreOffice extension at work in documents: every menu command, called as the menu calls it, with the dialogs
answered by this script.  usage: /usr/bin/python3 office_work.py EXTENSION_SOURCE SEED PART...   -> a JSON line per check"""
import json
import os
import random
import re
import sys
import tempfile
import traceback
import zipfile
from xml.dom import minidom

SOURCE = sys.argv[1]
sys.path[:0] = [SOURCE + "/pythonpath", SOURCE]
from uno_office import Office, prop  # noqa: E402
import uno  # noqa: E402
import mtmath_addon  # noqa: E402
from mtmath import dialogs, editor, i18n, numbering, office, reference, settings  # noqa: E402
from mtmath.engine import from_latex, read_equation, to_latex, to_omml  # noqa: E402
from com.sun.star.text.ControlCharacter import PARAGRAPH_BREAK  # noqa: E402

FORMULAS = [r"\frac{a}{b}+\sqrt{x}", r"\int_{0}^{1}x^{2}\,dx", r"\sum_{i=1}^{n}a_{i}", r"\begin{pmatrix}1 & 2 \\ 3 & 4\end{pmatrix}",
            r"\left(\frac{1}{x}\right)^{2}", r"\lim_{x\to 0}\frac{\sin x}{x}=1", r"\hat{\theta}\pm z_{\alpha/2}\sigma",
            r"f(x)=\begin{cases}x & x>0 \\ 0 & x\leq 0\end{cases}", r"\text{luas}=\pi r^{2}", r"\mathbf{A}\vec{v}=\lambda\vec{v}"]
part_name = ""


def say(ok, kind, item, detail=""):
    print(json.dumps({"ok": bool(ok), "kind": kind, "item": part_name + ": " + item, "detail": str(detail)[:500]}))
    return ok


def plain(latex):
    return re.sub(r"\\[,:;](?![A-Za-z])| ", "", to_latex(from_latex(latex)))


def same(a, b):
    """The same formula; LibreOffice Math has only one thin space and puts a gap around every =."""
    return plain(a) == plain(b)


class Work:
    """One document, and the commands of the menu."""

    def __init__(self, ctx, office_, doc=None):
        self.ctx, self.office = ctx, office_
        self.doc = doc or office_.open("private:factory/swriter")
        self.commands = mtmath_addon.Commands(ctx)
        self.said = []
        self.commands.window = lambda: None
        self.commands.message = lambda text, error=False: self.said.append(text)
        self.commands.ask = lambda text: True
        self.text = self.doc.getText()

    def do(self, name, *args):
        self.said.clear()
        getattr(self.commands, "do_" + name)(self.doc, *args)

    def write(self, text):
        """At the end; \\n starts a paragraph."""
        for i, piece in enumerate(text.split("\n")):
            if i:
                self.text.insertControlCharacter(self.text.getEnd(), PARAGRAPH_BREAK, False)
            self.text.insertString(self.text.getEnd(), piece, False)
        self.view().gotoEnd(False)

    def view(self):
        return self.doc.getCurrentController().getViewCursor()

    def insert(self, latex, place="inline", **style):
        """Through the editor window, whose Insert button is answered here."""
        real = editor.Editor

        class Answered(real):
            def run(self):
                self.set_text(latex)
                if style:
                    self.style.update(style)
                self.place = place
                return from_latex(latex)
        editor.Editor = Answered
        try:
            self.do({"inline": "insert_inline", "display": "insert_display", "right": "insert_right", "left": "insert_left"}[place])
        finally:
            editor.Editor = real

    def equations(self):
        with office.MathEngine(self.ctx) as engine:
            found = [o for o in office.objects(self.doc) if office.is_equation(self.doc, o)]
            return [to_latex(office.object_tree(engine, self.doc, o)) for o in office.in_order(self.doc, found)]

    def expect(self, wanted, kind, item):
        got = self.equations()
        return say(len(got) == len(wanted) and all(same(a, b) for a, b in zip(got, wanted)), kind, item, "%s instead of %s" % (got, wanted))

    def undo(self):
        self.doc.getUndoManager().undo()

    def close(self):
        self.doc.close(True)


def answered(module, name, value):
    """Replace a dialog by its answer."""
    real = getattr(module, name)

    class Answered(real):
        def run(self):
            return value(self) if callable(value) else value
    setattr(module, name, Answered)
    return lambda: setattr(module, name, real)


def inserting(w, pick):
    for look in ("latex", "mathtype", "word", "math"):
        settings.save(w.ctx, look=look, size=0, colour="000000")
        d = Work(w.ctx, w.office)
        d.write("Kata ")
        formulas = pick(4)
        d.insert(formulas[0])
        d.write(" lalu ")
        d.insert(formulas[1])
        d.write("\n")
        d.insert(formulas[2], "display")
        d.write("\n")
        d.insert(formulas[3], "right")
        d.write("\nakhir")
        d.expect(formulas, "insert", look)
        say(len(numbering.numbers(d.doc)) == 1, "insert", look + " number", len(numbering.numbers(d.doc)))
        paragraphs = [p.getString() for p in iterate(d.text)]
        say(paragraphs[0].startswith("Kata") and "lalu" in paragraphs[0] and paragraphs[-1] == "akhir", "insert", look + " text around", paragraphs)
        if look != "math":                              # level with the line: the depth of the picture under it
            for o in office.objects(d.doc):
                say(o.AnchorType.value == "AS_CHARACTER" and o.VertOrientPosition <= 0, "insert", look + " on the line", o.VertOrientPosition)
        # saved and opened again
        for ending, kind in (("odt", "writer8"), ("docx", "MS Word 2007 XML")):
            path = "%s/%s.%s" % (tempfile.mkdtemp(dir=FOLDER), look, ending)
            d.doc.storeToURL("file://" + path, (prop("FilterName", kind),))
            again = Work(w.ctx, w.office, w.office.open("file://" + path))
            if (look, ending) == ("math", "docx"):      # LibreOffice's own writer and reader of Word equations
                say(len(again.equations()) == 4, "save", "math docx", again.equations())
            else:
                again.expect(formulas, "save", "%s %s" % (look, ending))
            again.close()
        d.close()
    settings.save(w.ctx, look="latex")


def iterate(text):
    e = text.createEnumeration()
    while e.hasMoreElements():
        yield e.nextElement()


def editing(w, pick):
    d = Work(w.ctx, w.office)
    formulas = pick(3)
    for f in formulas:
        d.write("a ")
        d.insert(f)
    objects = office.in_order(d.doc, office.objects(d.doc))
    d.doc.getCurrentController().select(objects[1])
    say(office.selected_equation(d.doc) is not None, "edit", "selection is an equation")
    seen = []
    new = pick(1)[0] + "+1"

    def answer(self):
        seen.append(self.edit.getText() or self.latex)
        return from_latex(new)
    back = answered(editor, "Editor", answer)
    d.do("edit")
    back()
    say(seen and same(to_latex(from_latex(seen[0])), formulas[1]), "edit", "editor shows the equation", seen)
    d.expect([formulas[0], new, formulas[2]], "edit", "changed in place")
    d.undo()
    d.expect(formulas, "undo", "edit")
    # going from one to the next
    d.doc.getCurrentController().select(d.text.getStart())
    order = []
    for _ in range(4):
        d.do("next")
        o = office.selected_equation(d.doc)
        order.append(o.Name if o else None)
    names = [o.Name for o in office.in_order(d.doc, office.objects(d.doc))]
    say(order == names + names[:1], "move", "next equation", "%s, equations %s" % (order, names))
    # toggle there and back
    objects = office.in_order(d.doc, office.objects(d.doc))
    d.doc.getCurrentController().select(objects[0])
    d.do("toggle")
    say(re.search(r"\$.+\$", d.text.getString()) and len(d.equations()) == 2, "toggle", "to LaTeX", d.text.getString())
    d.do("toggle")
    d.expect(formulas, "toggle", "and back")
    d.close()
    # looks
    d = Work(w.ctx, w.office)
    for f in formulas:
        d.write("b ")
        d.insert(f)
    for look, size, colour in (("mathtype", 14, "C00000"), ("latex", 20, "0000FF"), ("math", 12, "000000"), ("latex", 0, "000000")):
        back = answered(dialogs, "FormatDialog", {"look": look, "size": size, "colour": colour, "scope": "all", "default": False})
        d.do("format")
        back()
        say(not any("could not" in s for s in d.said), "format", look, d.said)
        plain = [re.sub(r"\\textcolor\[HTML\]\{%s\}" % colour, "", f) for f in d.equations()]
        d.expect(formulas, "format", "%s %s %s" % (look, size, colour)) if colour == "000000" or look != "math" else say(len(plain) == 3, "format", look)
        if look != "math" and size:
            say(all(abs(office.style_of(w.ctx, d.doc, o)["size"] - size) < .1 for o in office.objects(d.doc)), "format", "size %d" % size)
    d.close()


def latex_text(w, pick):
    d = Work(w.ctx, w.office)
    a, b, c, e = pick(4)
    d.write("Untuk $%s$ dan \\(%s\\), harga $5 saja.\n$$%s$$\n\\[%s\\]\nrusak $\\frac{a$ di sini" % (a, b, c, e))
    before = d.text.getString()
    d.do("fromlatex")
    d.expect([a, b, c, e], "from LaTeX", "all")
    after = d.text.getString()
    say("harga $5 saja" in after, "from LaTeX", "a price stays", after)
    say("$\\frac{a$" in after and any("\\frac{a" in s for s in d.said), "from LaTeX", "a damaged one stays and is named", d.said)
    d.do("tolatex")
    say(not d.equations(), "to LaTeX", "all", d.equations())
    text = d.text.getString()
    say(text.count("\\[") == 2 and text.count("$") >= 6, "to LaTeX", "marks", text)
    d.do("fromlatex")
    d.expect([a, b, c, e], "from LaTeX", "again")
    d.undo()
    d.undo()
    d.undo()
    say(d.text.getString() == before, "undo", "three conversions", d.text.getString())
    d.close()
    # the choices in the settings: what LaTeX becomes, which equations become LaTeX, and its marks
    was = {k: settings.load(w.ctx)[k] for k in ("make", "take", "marks", "look")}
    kinds = lambda doc: ["math" if office.is_math(o) else "object" for o in office.in_order(doc, office.objects(doc))]

    def choose(**values):
        back = answered(dialogs, "SettingsDialog", values)
        d.do("settings")
        back()

    for look, make, wanted in (("latex", "", "object"), ("math", "", "math"), ("math", "object", "object"), ("latex", "math", "math")):
        settings.save(w.ctx, look=look)
        d = Work(w.ctx, w.office)
        choose(make=make)
        d.write("Untuk $%s$ dan\n[tex]%s[/tex]" % (a, c))
        d.do("fromlatex")
        d.expect([a, c], "settings", "LaTeX to %s, look %s" % (make or "(not chosen)", look))
        say(kinds(d.doc) == [wanted] * 2, "settings", "kind for %s, look %s" % (make or "(not chosen)", look), kinds(d.doc))
        d.do("toggle")                  # the one at the cursor, and back
        d.do("toggle")
        say(kinds(d.doc) == [wanted] * 2, "settings", "switch, %s" % wanted, kinds(d.doc))
        d.close()
    settings.save(w.ctx, look="latex")
    for take, marks, left, found in (("object", "tex", "math", r"\[tex\].+\[/tex\]"), ("math", "dollars", "object", r"\$\$.+\$\$"),
                                     ("math", "paren", "object", r"\\\[.+\\\]"), ("object", "dollar", "math", r"\$[^$]+\$")):
        d = Work(w.ctx, w.office)
        choose(make="object", take=take, marks=marks)
        d.write("Untuk $%s$ dan\n$$%s$$" % (a, c))
        d.do("fromlatex")
        obj = office.in_order(d.doc, office.objects(d.doc))[1]
        office.convert_math(w.ctx, d.doc, True, [obj])
        say(kinds(d.doc) == ["object", "math"], "settings", "both kinds in a document", kinds(d.doc))
        d.do("tolatex")
        say(kinds(d.doc) == [left] and re.search(found, d.text.getString()), "settings", "only %s to LaTeX, as %s" % (take, marks), "%s %s" % (kinds(d.doc), d.text.getString()))
        choose(take="all")
        d.do("tolatex")
        say(not kinds(d.doc), "settings", "all to LaTeX, as %s" % marks, d.text.getString())
        d.do("fromlatex")
        d.expect([a, c], "settings", "written as %s and read again" % marks)
        d.close()
    settings.save(w.ctx, **was)
    # in a table, a frame's text, a footnote and a header
    d = Work(w.ctx, w.office)
    table = d.doc.createInstance("com.sun.star.text.TextTable")
    table.initialize(2, 2)
    d.text.insertTextContent(d.text.getEnd(), table, False)
    table.getCellByName("B2").setString("$%s$" % a)
    note = d.doc.createInstance("com.sun.star.text.Footnote")
    d.text.insertTextContent(d.text.getEnd(), note, False)
    note.setString("lihat $%s$" % b)
    style = d.doc.getStyleFamilies().getByName("PageStyles").getByName("Standard")
    style.HeaderIsOn = True
    style.HeaderText.setString("$%s$" % c)
    d.do("fromlatex")
    say(len(d.equations()) == 3, "from LaTeX", "table, footnote and header", d.equations())
    back = answered(dialogs, "ExportDialog", {"folder": tempfile.mkdtemp(dir=FOLDER), "pattern": "r-##", "kinds": ["svg"]})
    d.do("exportfiles")
    back()
    say(" 3." in " ".join(d.said), "export", "from table, footnote and header", d.said)
    d.do("tolatex")
    say(table.getCellByName("B2").getString()[:1] in "$\\" and "$" in note.getString() + "\\", "to LaTeX", "table and footnote", table.getCellByName("B2").getString())
    d.close()


def numbers(w, pick):
    settings.save(w.ctx, brackets="()", by=0, separator=".")
    d = Work(w.ctx, w.office)
    formulas = pick(4)
    d.insert(formulas[0], "display")
    d.write("\nteks\n")
    d.insert(formulas[1], "left")
    d.write("\ndi baris ")
    d.insert(formulas[2])
    d.write(" ini\n")
    d.insert(formulas[3], "display")
    d.write("\n")
    d.do("numberall")
    shown = lambda: [f.getPresentation(False) for f in numbering.numbers(d.doc)]
    say(shown() == ["1", "2", "3"], "number", "all equations on their own line", shown())
    text = d.text.getString()
    say(all("(%d)" % n in text for n in (1, 2, 3)), "number", "brackets", text)
    d.view().gotoEnd(False)
    for n in (1, 2):
        d.write("Lihat ")
        back = answered(reference, "ReferencePicker", lambda self, n=n: numbering.numbers(d.doc)[n])
        d.do("reference")
        back()
    say(d.text.getString().endswith("Lihat (2)Lihat (3)"), "reference", "text", d.text.getString()[-30:])
    # a new equation in front: the rest moves up
    d.doc.getCurrentController().select(d.text.getStart())
    d.view().gotoStart(False)
    d.insert(pick(1)[0], "right")
    d.do("numberupdate")
    say(shown() == ["1", "2", "3", "4"], "number", "one more in front", shown())
    say(d.text.getString().endswith("Lihat (3)Lihat (4)"), "reference", "follows", d.text.getString()[-30:])
    for brackets in ("[]", "", "()"):
        back = answered(dialogs, "NumberDialog", {"brackets": brackets, "by": 0, "separator": "."})
        d.do("numberformat")
        back()
        l, r = brackets or ("", "")
        say(d.text.getString().endswith("Lihat %s3%sLihat %s4%s" % (l, r, l, r)), "number", "brackets " + (brackets or "none"), d.text.getString()[-40:])
    paths = []
    for name in ("export", "exportword"):
        path = "%s/%s.docx" % (tempfile.mkdtemp(dir=FOLDER), name)
        d.commands.save_as = lambda *a, path=path: path
        d.do(name)
        paths.append(path)
        xml = zipfile.ZipFile(path).read("word/document.xml").decode()
        say(xml.count("SEQ ") >= 4, "export", name + " keeps the numbers", xml.count("SEQ "))
    d.close()


def exporting(w, pick):
    d = Work(w.ctx, w.office)
    formulas = pick(5)
    for i, f in enumerate(formulas):
        d.write("\nsoal ")
        d.insert(f, "inline" if i % 2 else "display")
    before = d.text.getString()
    for name in ("export", "exportword"):
        path = "%s/%s.docx" % (tempfile.mkdtemp(dir=FOLDER), name)
        d.commands.save_as = lambda *a, path=path: path
        d.do(name)
        say(" 5\n" in " ".join(d.said) + "\n" and not any("could not" in s for s in d.said), "export", name + " count", d.said)
        z = zipfile.ZipFile(path)
        for n in z.namelist():
            if n.endswith((".xml", ".rels")):
                try:
                    minidom.parseString(z.read(n))
                except Exception as e:
                    say(False, "export", "%s %s" % (name, n), e)
        xml = z.read("word/document.xml").decode()
        if name == "export":
            data = [z.read(n) for n in z.namelist() if n.startswith("word/embeddings/")]
            got = sorted(to_latex(read_equation(x)) for x in data)
            say(got == sorted(to_latex(from_latex(f)) for f in formulas), "export", "MathType objects", got)
            say(xml.count("Equation.DSMT4") == 5, "export", "class", xml.count("Equation.DSMT4"))
        else:
            say(len(re.findall(r"<m:oMath[ >]", xml)) == 5, "export", "Word equations", len(re.findall(r"<m:oMath[ >]", xml)))
            from mtmath import native
            math = ['<m:oMath xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math" xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"%s' % m
                    for m in re.findall(r"<m:oMath(?:[ ][^>]*)?(>.*?</m:oMath>)", xml, re.S)]
            for m, f in zip(math, formulas) if to_omml else ():
                got = native.to_latex(native._core.call("fromOmml", xml=m))
                say(same(got, f), "export", "Word equation", "%s instead of %s" % (got, f))
        again = Work(w.ctx, w.office, w.office.open("file://" + path))
        if name == "export":
            again.do("import")
            again.expect(formulas, "import", "the exported MathType objects")
            say(all(office.is_picture(o) for o in office.objects(again.doc)), "import", "editable")
        else:
            say(len(again.equations()) == 5, "import", "Word equations", again.equations())
        again.close()
    say(d.text.getString() == before, "export", "document untouched")
    d.expect(formulas, "export", "document untouched")
    folder = tempfile.mkdtemp(dir=FOLDER)
    back = answered(dialogs, "ExportDialog", {"folder": folder, "pattern": "rumus-##", "kinds": ["svg", "png", "wmf", "tex", "mml"]})
    d.do("exportfiles")
    back()
    names = sorted(os.listdir(folder))
    say(len(names) == 25, "export", "files", names)
    for i, f in enumerate(formulas, 1):
        def data(kind):
            with open("%s/rumus-%02d.%s" % (folder, i, kind), "rb") as x:
                return x.read()
        say(same(data("tex").decode(), f), "export", "tex", data("tex"))
        say(same(to_latex(read_equation(data("wmf"))), f), "export", "wmf")
        say(data("png")[:4] == b"\x89PNG" and len(data("png")) > 300, "export", "png")
        for kind in ("svg", "mml"):
            minidom.parseString(data(kind))
    d.close()
    empty = Work(w.ctx, w.office)
    for name in ("import", "next", "previous", "reference", "number", "fromlatex", "toggle", "numberall", "tolatex"):
        empty.do(name)
        say(empty.said, "empty document", name + " says something", empty.said)
    empty.close()


def chapters(w, pick):
    """By chapter and section, chapters set by hand, and the way through Word files."""
    settings.save(w.ctx, brackets="()", by=1, separator=".")
    d = Work(w.ctx, w.office)
    labels = lambda doc=None: [numbering.label(e) for e in numbering.read(doc or d.doc) if e.get("number")]

    def refused(call):
        try:
            call()
        except i18n.Refused as error:
            return str(error)
        return ""

    def heading(level, text):
        d.write("\n" + text)
        d.doc.getCurrentController().getViewCursor().ParaStyleName = "Heading %d" % level
        d.write("\n")
        d.doc.getCurrentController().getViewCursor().ParaStyleName = "Standard"

    formulas = pick(6)
    said = refused(lambda: d.insert(formulas[0], "right"))
    say("Heading 1" in said and not labels() and not len(office.objects(d.doc)), "chapters", "none yet", said)
    heading(1, "BAB I PENDAHULUAN")
    d.insert(formulas[0], "right")
    say(labels() == ["1.1"], "chapters", "first number", labels())
    d.write("\n")
    d.insert(formulas[1], "right")
    heading(1, "BAB II TINJAUAN")
    heading(2, "A. Teori")
    d.insert(formulas[2], "left")
    d.write("\n")
    d.insert(formulas[3], "right")
    say(labels() == ["1.1", "1.2", "2.1", "2.2"], "chapters", "by chapter", labels())
    d.write("\nLihat ")
    back = answered(reference, "ReferencePicker", lambda self: next(f for f, (n, _) in zip(self.fields, self.keys) if n == "2.1"))
    d.do("reference")
    back()
    say(d.text.getString().endswith("Lihat (2.1)"), "chapters", "reference", d.text.getString()[-30:])

    def change(**values):
        back = answered(dialogs, "NumberDialog", values)
        d.do("numberformat")
        back()
        d.do("numberupdate")            # nothing more to do
        return labels(), d.text.getString()

    for values, wanted, end in (({"by": 2, "separator": "-", "brackets": "[]"}, ["1-0-1", "1-0-2", "2-1-1", "2-1-2"], "Lihat [2-1-1]"),
                                ({"by": 0, "separator": ".", "brackets": "()"}, ["1", "2", "3", "4"], "Lihat (3)"),
                                ({"by": 1, "separator": ".", "brackets": ""}, ["1.1", "1.2", "2.1", "2.2"], "Lihat 2.1"),
                                ({"by": 1, "separator": ".", "brackets": "()"}, ["1.1", "1.2", "2.1", "2.2"], "Lihat (2.1)")):
        got, text = change(**values)
        say(got == wanted and text.endswith(end), "chapters", "format %s" % values, (got, text[-30:]))
        shown = re.findall(r"\t([(\[]?[\d.-]+[)\]]?)(?=\n|$)|(?:^|\n)([(\[]?[\d.-]+[)\]]?)\t", text)
        pair = values["brackets"]
        say([a or b for a, b in shown] == [pair[:1] + n + pair[1:] for n in wanted], "chapters", "shown %s" % values, shown)
        marks = [b.getAnchor().getString() for b in map(d.doc.getBookmarks().getByName, d.doc.getBookmarks().getElementNames()) if b.getName().startswith("Eq_")]
        say(sorted(marks) == wanted, "chapters", "bookmarks %s" % values, marks)

    # a heading in front: everything moves up, unless the headings say their numbers
    d.doc.getCurrentController().select(d.text.getStart())
    d.view().gotoStart(False)
    back = answered(dialogs, "PointDialog", {"chapter": 7, "section": None})
    d.do("numberpoint")
    back()
    say(labels() == ["7.1", "7.2", "8.1", "8.2"], "chapters", "set by hand", labels())
    say(d.text.getString().endswith("Lihat (8.1)"), "chapters", "the reference follows", d.text.getString()[-30:])
    folder = tempfile.mkdtemp()
    for name, call in (("equation", office.export_docx), ("word", office.export_word_equations)):
        path = os.path.join(folder, name + ".docx")
        call(w.ctx, d.doc, path)
        xml = zipfile.ZipFile(path).read("word/document.xml").decode("utf-8")
        say(re.findall(r"SEQ Equation \\\* ARABIC( \\r \d+)? <", xml) == ["", "", " \\r 1", ""], "chapters", name + " DOCX counts again", re.findall(r"SEQ [^<]*", xml))
        say("REF Eq_" in xml and "EqSet_7_x_" in xml, "chapters", name + " DOCX reference", re.findall(r" REF [^<]*", xml))
        again = w.office.open(uno.systemPathToFileUrl(path))
        numbering.update(again)
        say(labels(again) == ["7.1", "7.2", "8.1", "8.2"] and again.getText().getString().rstrip().endswith("Lihat (8.1)"), "chapters", name + " DOCX opened", (labels(again), again.getText().getString()[-30:]))
        again.close(True)
    path = uno.systemPathToFileUrl(os.path.join(folder, "a.odt"))
    d.doc.storeToURL(path, (prop("FilterName", "writer8"),))
    again = w.office.open(path)
    say(labels(again) == ["7.1", "7.2", "8.1", "8.2"], "chapters", "ODT opened", labels(again))
    again.close(True)
    name = numbering.points(d.doc)[0]["name"]
    numbering.remove_point(d.doc, name)
    say(labels() == ["1.1", "1.2", "2.1", "2.2"], "chapters", "point taken away", labels())
    before = d.text.getString()
    change(by=0, separator=".", brackets="[]")
    for _ in range(2):                  # the format, and the update that changed nothing
        if d.text.getString() != before:
            d.doc.getUndoManager().undo()
            d.doc.getTextFields().refresh()     # LibreOffice does that by itself when it is idle
    say(d.text.getString() == before, "chapters", "undo", d.text.getString()[-60:])
    d.close()
    # as made up to version 0.6: the program puts the chapter in front, references know the last part
    d = Work(w.ctx, w.office)
    rules = d.doc.getChapterNumberingRules()
    level = [prop(p.Name, 4 if p.Name == "NumberingType" else p.Value) for p in rules.getByIndex(0)]
    uno.invoke(rules, "replaceByIndex", (0, uno.Any("[]com.sun.star.beans.PropertyValue", tuple(level))))
    master = numbering._master(d.doc)
    master.ChapterNumberingLevel, master.NumberingSeparator = 0, "."
    heading(1, "Satu")
    fields = []
    for i in range(2):
        d.write("(")
        fields.append(numbering._new_number(d.doc))
        d.text.insertTextContent(d.text.getEnd(), fields[-1], False)
        d.write(")\n")
    old = d.doc.createInstance("com.sun.star.text.TextField.GetReference")
    old.ReferenceFieldSource, old.SourceName = numbering.SEQUENCE_FIELD, "Equation"
    old.SequenceNumber, old.ReferenceFieldPart = fields[1].SequenceValue, uno.getConstantByName("com.sun.star.text.ReferenceFieldPart.ONLY_SEQUENCE_NUMBER")
    d.write("Lihat (")
    d.text.insertTextContent(d.text.getEnd(), old, False)
    d.write(")")
    d.doc.getTextFields().refresh()
    say(labels() == ["1.1", "1.2"], "chapters", "older numbers", labels())
    d.do("numberupdate")
    say(labels() == ["1.1", "1.2"] and d.text.getString().endswith("(1.1)\n(1.2)\nLihat (1.2)"), "chapters", "older numbers updated", d.text.getString())
    d.close()
    settings.save(w.ctx, brackets="()", by=0, separator=".")


def native(w, pick):
    """LibreOffice Math: made, converted to and from, and LaTeX back again; also [tex] marks."""
    settings.save(w.ctx, look="latex", size=0, colour="000000")
    d = Work(w.ctx, w.office)
    kinds = lambda: [office.is_math(o) for o in office.in_order(d.doc, office.objects(d.doc))]
    a, b, c, e = pick(4)
    real = editor.Editor
    seen = []

    class Answered(real):
        def run(self):
            seen.append(self.style["look"])
            self.set_text(a)
            return from_latex(a)
    editor.Editor = Answered
    d.write("Kata ")
    d.do("insert_math")
    editor.Editor = real
    say(seen == ["math"] and kinds() == [True], "Math", "made", (seen, kinds()))
    d.write(" lalu ")
    d.insert(b, colour="C00000")
    d.write("\n$$%s$$\n[tex]%s[/tex]" % (c, e))
    d.do("latextomath")
    say(kinds() == [True, False, True, True], "Math", "LaTeX to Math", (kinds(), d.said))
    settings.save(w.ctx, look="latex", colour="000000")
    before = len(d.equations())
    d.do("tomath")
    say(kinds() == [True] * 4 and "1" in d.said[0], "Math", "all to Math", (kinds(), d.said))
    d.do("tomath")
    say(kinds() == [True] * 4 and len(d.said[0]) > 10 and not re.search(r"\d", d.said[0]), "Math", "nothing left", d.said)
    d.do("frommath")
    say(kinds() == [False] * 4 and "4" in d.said[0], "Math", "back to pictures", (kinds(), d.said))
    d.undo()
    say(kinds() == [True] * 4, "Math", "one undo", kinds())
    d.do("tolatex")
    text = d.text.getString()
    say(not d.equations() and "$" in text, "Math", "to LaTeX", text)
    d.do("fromlatex")
    say(kinds() == [False] * 4 and len(d.equations()) == before, "Math", "and back to equations", (kinds(), d.said))
    got = d.equations()
    say(same(got[0], a) and same(got[2], c) and same(got[3], e), "Math", "the same formulas", got)
    # only the selected one
    d.doc.getCurrentController().select(office.in_order(d.doc, office.objects(d.doc))[2])
    d.do("tomath")
    say(kinds() == [False, False, True, False], "Math", "only the selected one", kinds())
    # a formula made with LibreOffice itself
    office.insert_formula(d.doc, d.text, d.text.getEnd(), "int from 0 to 1 {x^2 over 2} dx")
    d.doc.getCurrentController().select(d.text.getStart())
    d.view().gotoEnd(False)
    d.do("frommath")
    say(kinds() == [False] * 5 and same(d.equations()[-1].replace("\\,", ""), r"\int\limits_{0}^{1}\frac{x^{2}}{2}dx"), "Math", "a formula of LibreOffice itself", d.equations())
    d.close()
    d = Work(w.ctx, w.office)
    d.write("a [tex]%s[/tex] b [latex]%s[/latex] c $%s$" % (a, b, c))
    d.do("fromlatex")
    d.expect([a, b, c], "from LaTeX", "tex marks")
    say(d.text.getString().startswith("a ") and " c " in d.text.getString() and "[" not in d.text.getString(), "from LaTeX", "tex marks gone", d.text.getString())
    d.close()


def left_pictures(w, pick):
    """Equations of which another program left only the picture; formats that keep only pictures."""
    settings.save(w.ctx, look="latex", size=0, colour="000000")
    d = Work(w.ctx, w.office)
    formulas = pick(4)
    for f in formulas:
        d.write(" kata ")
        d.insert(f)
    folder = tempfile.mkdtemp(dir=FOLDER)
    whole, broken = folder + "/whole.docx", folder + "/broken.docx"
    office.export_docx(w.ctx, d.doc, whole)
    with zipfile.ZipFile(whole) as z, zipfile.ZipFile(broken, "w") as out:
        for name in z.namelist():
            data = z.read(name)
            if name.startswith("word/embeddings/"):
                continue
            if name == "word/document.xml":
                data = re.sub(r"<o:OLEObject[^>]*/>", "", data.decode()).replace(' o:ole=""', "").replace(
                    "<w:object ", "<w:pict ").replace("</w:object>", "</w:pict>").encode()
            out.writestr(name, data)
    kinds = {"odt": "writer8", "docx": "MS Word 2007 XML", "doc": "MS Word 97", "rtf": "Rich Text Format"}
    first = Work(w.ctx, w.office, w.office.open("file://" + broken))
    for ending in ("odt", "docx", "doc"):               # also when it was saved again in between
        path = "%s/again.%s" % (folder, ending)
        first.doc.storeToURL("file://" + path, (prop("FilterName", kinds[ending]),))
        again = Work(w.ctx, w.office, w.office.open("file://" + path))
        say(not again.equations(), "left pictures", ending + " has no objects", again.equations())
        again.do("import")
        again.expect(formulas, "left pictures", ending + " restored")
        again.undo()
        say(len(office.left_as_pictures(w.ctx, again.doc)) == 4, "undo", "pictures back in " + ending)
        again.close()
    first.close()
    # what is told after saving is what is really lost
    office.insert_formula(d.doc, d.text, d.text.getEnd(), "x over y")
    for opened in (d, Work(w.ctx, w.office, w.office.open("file://" + whole))):
        before = len(opened.equations())
        for ending, kind in kinds.items():
            path = "file://%s/told.%s" % (folder, ending)
            opened.doc.storeAsURL(path, (prop("FilterName", kind),))
            told = office.lost_by_saving(opened.doc)
            again = Work(w.ctx, w.office, w.office.open(path))
            lost = before - len(again.equations())
            say(told == lost, "saving", ending, "%d told, %d lost" % (told, lost))
            again.close()
        beside = [office.save_beside(opened.doc) for _ in range(2)]
        say(len(set(beside)) == 2 and all(os.path.exists(b) for b in beside), "saving", "copies beside", beside)
        again = Work(w.ctx, w.office, w.office.open(uno.systemPathToFileUrl(beside[1])))
        say(len(again.equations()) == before, "saving", "the copy has them all", again.equations())
        again.close()
        opened.close()
    copy_that_fails(w)


def copy_that_fails(w):
    """The question after saving: a copy that cannot be written is said."""
    shown, commands, beside = [], mtmath_addon.Commands, office.save_beside

    class Said(commands):
        def box(self, kind, buttons, text):
            shown.append(text)
            return 2

    def refuse(doc):
        raise OSError("no room")
    d = Work(w.ctx, w.office)
    mtmath_addon.Commands, office.save_beside = Said, refuse
    try:
        mtmath_addon._AskForCopy(w.ctx, d.doc, 3).notify(None)
        say(len(shown) == 2 and "no room" in shown[1], "saving", "a copy that fails is told", shown)
        d.close()
        mtmath_addon._AskForCopy(w.ctx, d.doc, 3).notify(None)
        say(len(shown) == 3, "saving", "told also when the document is closed", shown)
    finally:
        mtmath_addon.Commands, office.save_beside = commands, beside


PARTS = {"left_pictures": left_pictures, "native": native, "chapters": chapters, "inserting": inserting, "editing": editing, "latex_text": latex_text, "numbers": numbers, "exporting": exporting}
if __name__ == "__main__":
    FOLDER = tempfile.mkdtemp(prefix="fi-office")
    with Office(FOLDER) as running:
        rng = random.Random(int(sys.argv[2]))

        class Base:
            ctx, office = running.ctx, running
        for part_name in sys.argv[3:]:
            try:
                PARTS[part_name](Base, lambda n: rng.sample(FORMULAS, n))
            except Exception:
                say(False, "error", "stopped", traceback.format_exc()[-480:])
