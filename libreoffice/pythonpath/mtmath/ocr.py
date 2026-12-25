"""Equations from pictures: sets up the local recogniser and calls it.

Nothing is sent anywhere.  The recogniser is a separate Python environment that is
downloaded once, when the user asks for it."""
import hashlib
import json
import os
import shutil
import subprocess
import threading
import urllib.request

from .engine import from_latex
from .errors import LatexError
from .i18n import tr

SOURCE = "https://github.com/RapidAI/RapidLaTeXOCR/releases/download/v0.0.0/"
MODELS = {
    "tokenizer.json": "1dc27b18d6a518d0d5ff3f4bb7bd98521fe80ad39e5b2a246d4109f1bb9d5019",
    "image_resizer.onnx": "e0b075c39700f64d50400f39c8fc186bbb3b5d84d31864008313f376603aca9d",
    "encoder.onnx": "01bf5dc25539ca0cd5b1bd29296ea495977a6ba5f629dc4178277809d26e5e7d",
    "decoder.onnx": "bd695497bf1b22279b7626f5916c79226e1e244c84355f8da7edfd2d921d0072",
}
PACKAGES = ("onnxruntime", "numpy", "pillow")
MODEL_BYTES = 179e6             # about; for the progress bar


class OcrError(Exception):
    pass


def folder():
    base = os.environ.get("XDG_DATA_HOME") or os.path.expanduser("~/.local/share")
    return os.path.join(base, "mtmath", "ocr")


def _python():
    return os.path.join(folder(), "env", "bin", "python")


def ready():
    return os.path.exists(os.path.join(folder(), "ready"))


def _environment():
    """LibreOffice sets variables that would lead another Python astray."""
    return {k: v for k, v in os.environ.items()
            if k not in ("PYTHONPATH", "PYTHONHOME", "LD_LIBRARY_PATH", "UNO_PATH",
                         "URE_BOOTSTRAP")}


def _run(command, cancelled=None):
    """Output of a command; stops it when cancelled() becomes true."""
    process = subprocess.Popen(command, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                               stderr=subprocess.PIPE, env=_environment(), cwd=folder())
    while True:
        try:
            out, err = process.communicate(timeout=0.5)
            break
        except subprocess.TimeoutExpired:
            if cancelled is not None and cancelled():
                process.kill()
                process.communicate()
                raise OcrError(tr("Cancelled."))
    if process.returncode:
        raise OcrError((err or out).decode("utf-8", "replace").strip()[-600:])
    return out.decode("utf-8", "replace")


def install(progress, cancelled):
    """Download everything.  progress(part 0..1, text); raises OcrError."""
    home = folder()
    os.makedirs(os.path.join(home, "models"), exist_ok=True)
    system = shutil.which("python3")
    if system is None:
        raise OcrError(tr("Python 3 was not found on this computer."))
    progress(0.0, tr("Preparing Python…"))
    if not os.path.exists(os.path.join(home, "env", "bin", "pip")):
        try:
            _run([system, "-m", "venv", "--clear", os.path.join(home, "env")], cancelled)
        except OcrError as e:
            if cancelled():
                raise
            raise OcrError(tr("Install the package python3-venv first:\n%s",
                              "sudo apt install python3-venv") + "\n\n" + str(e)[:300])
    progress(0.05, tr("Downloading the program parts…"))
    _run([_python(), "-m", "pip", "install", "--quiet", "--disable-pip-version-check",
          "--only-binary", ":all:"] + list(PACKAGES), cancelled)
    done = 0
    for name, wanted in MODELS.items():
        done = _download(name, wanted, done, progress, cancelled)
    progress(0.97, tr("Trying it out…"))
    _run([_python(), "-c", "import onnxruntime, numpy, PIL"], cancelled)
    with open(os.path.join(home, "ready"), "w") as f:
        f.write("1\n")
    progress(1.0, tr("Ready."))


def _download(name, wanted, done, progress, cancelled):
    target = os.path.join(folder(), "models", name)
    if os.path.exists(target):
        with open(target, "rb") as f:
            if hashlib.sha256(f.read()).hexdigest() == wanted:
                return done + os.path.getsize(target)
    digest = hashlib.sha256()
    try:
        with urllib.request.urlopen(SOURCE + name, timeout=60) as reply, \
                open(target + ".part", "wb") as f:
            while True:
                chunk = reply.read(1 << 18)
                if not chunk:
                    break
                if cancelled():
                    raise OcrError(tr("Cancelled."))
                f.write(chunk)
                digest.update(chunk)
                done += len(chunk)
                progress(0.3 + 0.66 * min(1, done / MODEL_BYTES),
                         tr("Downloading the recogniser: %d MB", done // 1000000))
    except OSError as e:
        raise OcrError(tr("The download failed: %s", e))
    if digest.hexdigest() != wanted:
        os.remove(target + ".part")
        raise OcrError(tr("The downloaded file is damaged: %s", name))
    os.replace(target + ".part", target)
    return done


def remove():
    shutil.rmtree(folder(), ignore_errors=True)


def read(path, cancelled=None):
    """Best LaTeX for the picture file.  -> (LaTeX, understood by our reader)"""
    worker = os.path.join(os.path.dirname(os.path.abspath(__file__)), "ocr_worker.py")
    found = json.loads(_run([_python(), "-I", worker, os.path.join(folder(), "models"), path],
                            cancelled))["latex"]
    if not found:
        raise OcrError(tr("No equation was found in this picture."))
    for latex in found:
        try:
            from_latex(latex)
            return latex, True
        except LatexError:
            continue
    return found[0], False


class Background(threading.Thread):
    """Runs work(progress, cancelled) and tells changed() about progress."""

    def __init__(self, work, changed):
        super().__init__(daemon=True)
        self.work, self.changed = work, changed
        self.part, self.text = 0.0, ""
        self.result, self.error, self.finished = None, None, False
        self.stopped = threading.Event()

    def progress(self, part, text):
        self.part, self.text = part, text
        self.changed()

    def run(self):
        try:
            self.result = self.work(self.progress, self.stopped.is_set)
        except OcrError as e:
            self.error = str(e)
        except Exception as e:
            self.error = "%s: %s" % (type(e).__name__, e)
        self.finished = True
        self.changed()
