"""Documents that a command must leave whole: numbers inside marked sentences, LaTeX in fields, around notes and in protected
places, equations too deep, too long or damaged.  Every command that changes a document runs on each one in LibreOffice.
Nothing but the converted equation may go, LibreOffice must live on, and Undo must bring everything back."""
import json
import os
import re
import subprocess
import sys
import tempfile
import time
import zipfile

LIMIT = 20                                      # seconds for one command
DEEP = "\\sqrt{" * 60 + "x" + "}" * 60


# ------------------------------------------------------------- inside LibreOffice's Python

def inside(source, core):
    sys.path[:0] = [os.path.dirname(os.path.abspath(__file__))]
    sys.argv[1:] = [source]
    import office_work as w
    from mtmath import ast, engine, mtef, numbering, office
    from uno_office import Office

    def text(doc):
        return doc.getText()

    def end(doc):
        return doc.getText().getEnd()

    def write(doc, words):
        text(doc).insertString(end(doc), words, False)

    def new(doc, kind, **values):
        made = doc.createInstance("com.sun.star.text." + kind)
        for name, value in values.items():
            made.setPropertyValue(name, value)
        return made

    def mark(doc, name, words):
        """A bookmark around everything from these words to the end."""
        around = text(doc).createTextCursorByRange(end(doc))
        around.goLeft(len(words), True)
        while words not in around.getString():
            around.goLeft(1, True)
        made = new(doc, "Bookmark")
        made.setName(name)
        text(doc).insertTextContent(around, made, True)

    def numbered(doc, name, words):
        write(doc, words + " (")
        text(doc).insertTextContent(end(doc), numbering._new_number(doc), False)
        write(doc, ")")
        mark(doc, name, words)

    def marked(doc, ctx):
        numbered(doc, "Eq_energi", "KEEP1 kalimat tentang energi")
        w_break(doc)
        numbered(doc, "Eq_2", "KEEP2 lagi")
        w_break(doc)
        write(doc, "KEEP3 ")
        office.insert_equation(ctx, doc, end(doc), engine.from_latex("x^2"), False)
        numbered(doc, "Eq_obj", " KEEP4")

    def points(doc, ctx):
        for name in ("EqSet_\u00b2_1_a", "EqSet_%s_1_a" % ("9" * 5000), "EqSet_2_x_a"):
            write(doc, "KEEP5 judul")
            mark(doc, name, "KEEP5 judul")
            w_break(doc)
        numbered(doc, "Eq_n", "")

    def w_break(doc):
        text(doc).insertControlCharacter(end(doc), w.PARAGRAPH_BREAK, False)

    def field(doc, ctx):
        write(doc, "KEEP1 ")
        text(doc).insertTextContent(end(doc), new(doc, "TextField.Input", Content="$i$", Hint=""), False)
        write(doc, " KEEP2 $y$ KEEP3")

    def notes(doc, ctx):
        write(doc, "KEEP1 $a ")
        note = new(doc, "Footnote")
        text(doc).insertTextContent(end(doc), note, False)
        note.getText().setString("KEEP2 $b$")
        write(doc, "+ b$ KEEP3 $c ")
        text(doc).insertTextContent(end(doc), new(doc, "TextField.Annotation", Content="KEEP4", Author="x"), False)
        write(doc, "+ d$ KEEP5 $e$")

    def shut(doc, ctx):
        write(doc, "KEEP1 $a+b$ KEEP2")
        around = text(doc).createTextCursorByRange(text(doc).getStart())
        around.gotoEnd(True)
        section = new(doc, "TextSection", IsProtected=True)
        text(doc).insertTextContent(around, section, True)

    def deep(doc, ctx):
        write(doc, "KEEP1 $%s$ KEEP2 $z$" % DEEP)

    def deep_object(doc, ctx):
        write(doc, "KEEP1 ")
        office.insert_equation(ctx, doc, end(doc), engine.from_latex(DEEP), False)
        write(doc, " KEEP2")

    def long(doc, ctx):
        write(doc, "KEEP1 $%s$ KEEP2 $z$" % ("x+" * 40000 + "1"))

    def row(doc, ctx):
        """More signs in a row than LibreOffice Math reads, and an equation that it does read."""
        write(doc, "KEEP1 ")
        office.insert_equation(ctx, doc, end(doc), engine.from_latex("x+" * 1200 + "1"), False)
        write(doc, " KEEP2 ")
        office.insert_equation(ctx, doc, end(doc), engine.from_latex("z"), False)
        write(doc, " KEEP3 $%s$" % ("y+" * 1200 + "1"))

    def stored(change):
        """The document with equation objects from the samples, their files changed."""
        def make(folder):
            path = os.path.join(folder, "stored.docx")
            with zipfile.ZipFile(os.path.join(os.path.dirname(__file__), "..", "samples", "mathtype.docx")) as z, zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as out:
                n = 0
                for item in z.namelist():
                    data = z.read(item)
                    if "embeddings/" in item:
                        data, n = change(n, data), n + 1
                    out.writestr(item, data)
            return path
        return make

    def damaged(n, data):
        d = bytearray(data)
        for at in range(60 + 97 * n, len(d), 211):
            d[at] ^= 0x5A
        return bytes(d[:len(d) - 700 * (n % 3)])

    many = mtef.write_ole(ast.Row([ast.Ch("x")] * 100000))

    def everything(doc):
        """What the document holds, in words: its text and that of notes, comments, bookmarks and equations."""
        fields, kinds = doc.getTextFields().createEnumeration(), []
        while fields.hasMoreElements():
            f = fields.nextElement()
            kinds.append(f.Content if f.supportsService("com.sun.star.text.TextField.Annotation") else "field")
        notes = [doc.getFootnotes().getByIndex(i).getString() for i in range(doc.getFootnotes().getCount())]
        return {"text": doc.getText().getString(), "notes": notes, "fields": sorted(kinds), "objects": len(office.objects(doc))}

    def words(state):
        return sorted(re.findall(r"KEEP\d", json.dumps(state)))

    def formulas(state):
        return sum(len(re.findall(r"\$[^$]+\$", t)) for t in [state["text"], *state["notes"]])

    def shape(doc):
        """The first paragraphs in signs: text, * an equation, ( ) a bookmark, + - where a change begins and ends."""
        out, paragraphs = [], doc.getText().createEnumeration()
        while paragraphs.hasMoreElements():
            portions, line = paragraphs.nextElement().createEnumeration(), ""
            while portions.hasMoreElements():
                p = portions.nextElement()
                line += {"Text": p.getString(), "TextField": p.getString(), "Bookmark": "(" if p.IsStart else ")", "Redline": "+" if p.IsStart else "-", "Frame": "*"}.get(p.TextPortionType, "")
            out.append(line)
        return out

    def beside(lo, core):
        """What stands around a formula or a number, and documents that may not be changed."""
        from mtmath_addon import Commands
        blank = lambda: lo.open("private:factory/swriter")
        if core:
            doc = blank()
            write(doc, "a $x$ b $y$ c")
            office.latex_to_formulas(lo.ctx, doc)
            office.format_equations(lo.ctx, doc, [o for o in office.objects(doc)][1:], {"look": "latex", "size": 0, "colour": "FF0000"})
            with tempfile.TemporaryDirectory() as there:
                count, errors = office.export_docx(lo.ctx, doc, os.path.join(there, "two.docx"))
            w.say(count == 2 and not errors, "colours", "equations in two colours are saved", "%s %s" % (count, errors))
            doc.close(True)
            return
        for words_, begin, stop, wanted in (("a $\\text{\U0001f44d}+\U0001d465$ b", None, None, "a * b"), ("a $x$ b", 2, 5, "a (*) b"), ("a $x$ b", 0, 7, "(a * b)")):
            doc = blank()
            write(doc, words_)
            if stop:
                around = text(doc).createTextCursorByRange(text(doc).getStart())
                around.goRight(begin, False)
                around.goRight(stop - begin, True)
                made = new(doc, "Bookmark")
                made.setName("mine")
                text(doc).insertTextContent(around, made, True)
            office.latex_to_formulas(lo.ctx, doc)
            w.say(shape(doc) == [wanted], "around", words_, shape(doc))
            doc.close(True)
        for words_, wanted in (("$a$ b", "old +* b-"), ("b $a$", "old +b *-"), ("$a$", "old +*-")):
            doc = blank()
            write(doc, "old ")
            doc.RecordChanges = True
            write(doc, words_)
            doc.RecordChanges = False
            office.latex_to_formulas(lo.ctx, doc)
            w.say(shape(doc) == [wanted], "around", "recorded " + words_, shape(doc))
            doc.close(True)
        doc = blank()
        numbered(doc, "Eq_one", "")
        doc.RecordChanges = True
        for brackets in ("[]", "()", "[]"):
            numbering.format_numbers(doc, {"by": 0, "separator": ".", "brackets": brackets})
            numbering.update(doc)
        w.say(doc.getText().getString().strip() == "[1]" and doc.RecordChanges, "numbers", "while changes are recorded", shape(doc))
        doc.close(True)
        doc = blank()
        write(doc, "Bab")
        text(doc).createEnumeration().nextElement().ParaStyleName = "Heading 1"
        w_break(doc)
        doc.RecordChanges = True
        numbering.insert_display(lo.ctx, doc, end(doc), engine.from_latex("x"), {"by": 1, "separator": ".", "brackets": "()"}, "right")
        recorded = [l for l in shape(doc) if "*" in l]
        w.say(len(recorded) == 1 and re.search(r"\+\t\(\(1\.1\)\)-$", recorded[0]), "numbers", "a new one is recorded as a whole", recorded)
        doc.close(True)
        closed = type("Closed", (), {"isReadonly": lambda self: True})()
        said = {}
        for command in ("fromlatex", "numberall", "format", "edit", "ocr_file", "export", "next"):
            try:
                Commands.check_writable(command, closed)
                said[command] = True
            except numbering.Refused:
                said[command] = False
        w.say([k for k, v in said.items() if v] == ["export", "next"], "readonly", "commands on a document open for reading", said)

    COMMANDS = ("fromlatex", "latextomath", "tomath", "frommath", "tolatex", "import", "numberall", "numberupdate", "format")
    kinds = {"marked sentences": marked, "odd chapter marks": points, "input field": field, "notes in formulas": notes, "protected part": shut,
             "deep LaTeX": deep, "deep equation": deep_object, "long LaTeX": long, "long row": row}
    if core:
        kinds = {k: kinds[k] for k in ("marked sentences", "notes in formulas", "deep LaTeX")}
    stay = ("input field", "notes in formulas", "protected part", "deep LaTeX", "long LaTeX")      # LaTeX that must not turn into something else
    refused = {"input field": 1, "notes in formulas": 2, "protected part": 1, "deep LaTeX": 0, "long LaTeX": 1}
    with tempfile.TemporaryDirectory() as folder, Office(folder) as lo:
        files_ = {} if core else {"damaged objects": stored(damaged), "long object": stored(lambda n, data: many if n == 0 else data)}
        for name in [*kinds, *files_]:
            for command in COMMANDS:
                item = "%s, %s" % (name, command)
                if name in kinds:
                    doc = lo.open("private:factory/swriter")
                    kinds[name](doc, lo.ctx)
                else:
                    doc = lo.open("file://" + files_[name](folder))
                work = w.Work(lo.ctx, lo, doc)
                before, begun = everything(doc), time.time()
                undo = doc.getUndoManager()
                undo.clear()
                try:
                    if command == "format":
                        said = office.format_equations(lo.ctx, doc, office.objects(doc), {"look": "word", "size": 14.0, "colour": "0000FF"})[2]
                    else:
                        work.do(command)
                        said = work.said
                except Exception as e:
                    w.say(False, "error", item, "%s: %s" % (type(e).__name__, e))
                    if "Disposed" in type(e).__name__ or "Disposed" in str(e):
                        return
                    said = []
                took, after = time.time() - begun, everything(doc)
                w.say(took < LIMIT, "slow", item, "%.1f s" % took)
                w.say(words(before) == words(after), "lost", item, "%s\n%s\n%s" % (before, after, said))
                if command in ("import", "tomath", "frommath", "format", "numberall", "numberupdate"):
                    w.say(before["objects"] == after["objects"], "equations", item, "%s of %s" % (after["objects"], before["objects"]))
                if name in stay and command in ("fromlatex", "latextomath"):
                    left, had = formulas(after) + after["objects"], formulas(before)
                    w.say(left == had, "equations", item, "%d of %d; %s" % (left, had, said))
                    w.say(refused[name] == 0 or " %d " % refused[name] in " " + " ".join(said).replace("\n", " "), "said", item, said)
                while undo.isUndoPossible():
                    undo.undo()
                again = everything(doc)
                same = [re.sub(r"\(\d+\)", "(n)", json.dumps(x)) for x in (before, again)]      # numbers are counted again
                w.say(same[0] == same[1], "undo", item, "%s\n%s" % (before, again))
                doc.close(True)
        beside(lo, core)
        w.say(True, "done", "all")


# ------------------------------------------------------------- the checker

def main():
    from concurrent.futures import ThreadPoolExecutor
    from common import LO, Report
    report = Report("documents")

    def run(core):
        try:
            job = subprocess.run(["/usr/bin/python3", os.path.abspath(__file__), "--inside", LO, core], capture_output=True, text=True, timeout=170, env={**os.environ, "BERUMUS_CORE": core})
            return core, job.stdout, job.stderr
        except subprocess.TimeoutExpired as e:
            return core, (e.stdout or b"").decode(), "too long"
    with ThreadPoolExecutor(2) as pool:
        for core, out, err in pool.map(run, ("", "python")):
            found = [json.loads(line) for line in out.splitlines() if line.startswith("{")]
            for f in found:
                report.test(f["ok"], f["kind"], (core + f["item"]).lstrip(": "), f["detail"])
            report.test(found and found[-1]["kind"] == "done", "stopped", "LibreOffice " + core, err[-500:])
    return report.finish()


if __name__ == "__main__":
    if "--inside" in sys.argv:
        inside(*sys.argv[2:4])
    else:
        sys.exit(main())
