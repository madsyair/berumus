"""The installed LibreOffice extension on this computer; also for Windows and the Mac.
Run it with the Python of LibreOffice, after adding the extension:

    python system_check.py SOFFICE [picture]      picture: also set up and try the picture reader

Commands go to the running LibreOffice, so that the extension works inside it as for a user."""
import os
import platform
import socket
import subprocess
import sys
import sysconfig
import tempfile
import time

import uno
from com.sun.star.beans import PropertyValue

FORMULAS = [r"\frac{a}{b}+\sqrt{x}", r"\sum_{i=1}^{n}a_{i}^{2}", r"\begin{pmatrix}1 & 2 \\ 3 & 4\end{pmatrix}"]
SIZED = r"{\large x}+1"            # only the Rust core knows size commands
failed = 0


def check(what, ok, seen=""):
    global failed
    failed += not ok
    print("%-8s%s%s" % ("ok" if ok else "FAILED", what, "" if ok else "  -> %r" % (seen,)), flush=True)


def prop(name, value):
    return PropertyValue(Name=name, Value=value)


def start(program, profile):
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
    where = "socket,host=127.0.0.1,port=%d;urp;" % port
    process = subprocess.Popen([program, "--headless", "--norestore", "--nologo", "--accept=" + where]
                               + (["-env:UserInstallation=" + profile] if profile else []))
    local = uno.getComponentContext()
    resolver = local.ServiceManager.createInstanceWithContext("com.sun.star.bridge.UnoUrlResolver", local)
    for _ in range(240):
        try:
            return process, resolver.resolve("uno:" + where + "StarOffice.ComponentContext")
        except Exception:
            time.sleep(.5)
    raise SystemExit("FAILED LibreOffice did not start")


def main():
    print(platform.platform(), platform.machine(), sysconfig.get_platform(), sys.version)
    process, ctx = start(sys.argv[1], os.environ.get("EQ_PROFILE"))
    service = lambda name: ctx.ServiceManager.createInstanceWithContext(name, ctx)
    try:
        provider = ctx.getByName("/singletons/com.sun.star.deployment.PackageInformationProvider")
        home = uno.fileUrlToSystemPath(provider.getPackageLocation("org.mtmath.libreoffice"))
        check("the extension is installed", os.path.isdir(home), home)
        sys.path[:0] = [os.path.join(home, "pythonpath"), home]
        from mtmath import engine, office, ocr, settings
        check("the Rust core runs in this Python", engine.CORE == "rust", engine.CORE)
        for f in FORMULAS + [SIZED]:
            tree = engine.from_latex(f)
            again = engine.read_equation(engine.write_ole(tree))
            check("MathType object and back: " + f, engine.to_latex(again).replace(" ", "") == engine.to_latex(tree).replace(" ", ""), engine.to_latex(again))
        print("Cambria Math:", settings.word_font(ctx))

        # inside LibreOffice, with the command of the menu
        desktop = service("com.sun.star.frame.Desktop")
        doc = desktop.loadComponentFromURL("private:factory/swriter", "_blank", 0, ())
        keys = service("com.sun.star.ui.ModuleUIConfigurationManagerSupplier").getUIConfigurationManager(
            "com.sun.star.text.TextDocument").getShortCutManager()
        from com.sun.star.awt import Key, KeyEvent
        from mtmath.menu import LETTERS
        wrong = []
        for letter, command in LETTERS.items():
            event = KeyEvent()
            event.KeyCode, event.Modifiers = getattr(Key, letter), 1 | 2 | 4        # Shift, Ctrl (Command), Alt (Option)
            try:
                found = keys.getCommandByKeyEvent(event)
            except Exception as error:
                found = repr(error)
            if found != "service:org.mtmath.Commands?" + command:
                wrong.append((letter, found))
        check("Writer knows the %d keys of the menu" % len(LETTERS), not wrong, wrong)
        text, commands = doc.getText(), service("org.mtmath.Commands")
        view = doc.getCurrentController().getViewCursor()
        doc.getCurrentController().getFrame().activate()        # as the window of a user
        current = desktop.getCurrentComponent()
        check("the document is the current one", current is not None and current.supportsService("com.sun.star.text.TextDocument"))
        for f in FORMULAS + [SIZED]:
            text.insertString(text.getEnd(), "Kata $%s$ " % f, False)
            view.gotoEnd(False)
            view.goLeft(2, False)
            commands.trigger("toggle")
        found = office.in_order(doc, [o for o in office.objects(doc) if office.is_equation(doc, o)])
        with office.MathEngine(ctx) as math:
            got = [engine.to_latex(office.object_tree(math, doc, o)) for o in found]
        if len(got) < 4:                # the same outside LibreOffice, where its messages can be read
            import mtmath_addon
            here = mtmath_addon.Commands(ctx)
            here.message = lambda words, error=False: print("message:", words)
            here.trigger("toggle")
        plain = lambda f: engine.to_latex(engine.from_latex(f)).replace(" ", "")
        check("LaTeX to equations in the document", [g.replace(" ", "") for g in got[:3]] == [plain(f) for f in FORMULAS], got)
        check("the Rust core runs inside LibreOffice", len(got) == 4, text.getString())
        with tempfile.TemporaryDirectory() as folder:
            done, errors = office.export_docx(ctx, doc, os.path.join(folder, "a.docx"))
            check("DOCX with equation objects", done == len(found) and not errors, (done, errors))
            pdf = os.path.join(folder, "a.pdf")
            doc.storeToURL(uno.systemPathToFileUrl(pdf), (prop("FilterName", "writer_pdf_Export"),))
            check("PDF", os.path.getsize(pdf) > 5000)
        if len(sys.argv) > 2:
            began = time.time()
            ocr.install(lambda part, words: None, lambda: False)
            print("picture reader set up in %d s: %s" % (time.time() - began, ocr.folder()))
            began = time.time()
            latex, understood = ocr.read(os.path.abspath(sys.argv[2]))
            print("read in %.1f s" % (time.time() - began))
            check("equation from a picture", understood and r"\frac" in latex, latex)
            ocr.remove()
        doc.close(True)
    finally:
        try:
            service("com.sun.star.frame.Desktop").terminate()
        except Exception:
            pass
        try:
            process.wait(20)
        except subprocess.TimeoutExpired:
            process.kill()
    print("all right" if not failed else "%d failed" % failed)
    return failed


if __name__ == "__main__":
    sys.exit(main())
