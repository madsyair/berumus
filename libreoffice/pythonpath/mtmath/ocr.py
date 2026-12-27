"""Equations from pictures: sets up the local recogniser and calls it.

Nothing is sent anywhere.  The recogniser is a separate Python environment that is
downloaded once, when the user asks for it."""
import hashlib
import json
import os
import platform
import shutil
import ssl
import subprocess
import sys
import sysconfig
import threading
import urllib.request
import zipfile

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
MODEL_BYTES = 179e6             # about; for the progress bar
WINDOWS = sys.platform == "win32"
MAC = sys.platform == "darwin"
# Each with its version and checksums, for the Python below; made by tools/pin_packages.py.
PACKAGES = os.path.join(os.path.dirname(os.path.abspath(__file__)), "ocr_packages.txt")
SITES = "github.com, pypi.org" + (", nuget.org" if WINDOWS else "")
# LibreOffice for Windows brings a Python without pip.  This is python.org's own package.
# On other systems LibreOffice's or the system's Python may be of any age, or change; this one stays.
_NUGET = "https://api.nuget.org/v3-flatcontainer/%s/3.13.17/%s.3.13.17.nupkg"
_STANDALONE = ("https://github.com/astral-sh/python-build-standalone/releases/download/20261215/"
               "cpython-3.13.18+20261215-%s-install_only_stripped.tar.gz")
if MAC and platform.machine() == "arm64":
    PYTHON = _STANDALONE % "aarch64-apple-darwin"
    PYTHON_SHA256 = "d48c41b0e03bb060c3a87e18b00e4b1947671fb0286fa6c9066e1637f40c82c8"
elif MAC:
    PYTHON = _STANDALONE % "x86_64-apple-darwin"
    PYTHON_SHA256 = "f42a1c210e73a27dcbecb5bafc0ef6733b5d9f2606c73fc714ecef3e3428cfc0"
elif sysconfig.get_platform() == "win-arm64":
    PYTHON = _NUGET % ("pythonarm64", "pythonarm64")
    PYTHON_SHA256 = "aaa8c60c0adffde214ebd13e19bd79289aedb6452b4883eb08a59592c008456b"
elif not WINDOWS and platform.machine() == "aarch64":
    PYTHON = _STANDALONE % "aarch64-unknown-linux-gnu"
    PYTHON_SHA256 = "6ba18019c976442543df14609e3c8d32943a85dff417900cea3fc9290a61748d"
elif not WINDOWS:
    PYTHON = _STANDALONE % "x86_64-unknown-linux-gnu"
    PYTHON_SHA256 = "ff74eb4cbfedf13968cb04545b4626bbcd1c05bf976f7dbaa625cb5143ef44b7"
else:
    PYTHON = _NUGET % ("python", "python")
    PYTHON_SHA256 = "dce409744b088f94c6e37ba41f8100c384c27e029e843237364c602d30d475e5"


class OcrError(Exception):
    pass


def folder():
    if WINDOWS:
        base = os.environ.get("LOCALAPPDATA") or os.path.expanduser(r"~\AppData\Local")
    elif MAC:
        base = os.path.expanduser("~/Library/Application Support")
    else:
        base = os.environ.get("XDG_DATA_HOME") or os.path.expanduser("~/.local/share")
    return os.path.join(base, "mtmath", "ocr")


def _python():
    if WINDOWS:
        return os.path.join(folder(), "env", "tools", "python.exe")
    return os.path.join(folder(), "env", "python", "bin", "python3")


def _parts():
    """What an installation is made of; another set is installed again."""
    with open(PACKAGES, "rb") as f:
        return PYTHON_SHA256 + "\n" + hashlib.sha256(f.read()).hexdigest() + "\n"


def _holds(path, wanted):
    try:
        with open(path, encoding="utf-8") as f:
            return f.read() == wanted
    except (OSError, ValueError):
        return False


def ready():
    needed = [_python()] + [os.path.join(folder(), "models", name) for name in MODELS]
    return _holds(os.path.join(folder(), "ready"), _parts()) and all(map(os.path.isfile, needed))


def _environment():
    """LibreOffice sets variables that would lead another Python astray."""
    kept = {k: v for k, v in os.environ.items()
            if k not in ("PYTHONPATH", "PYTHONHOME", "LD_LIBRARY_PATH", "UNO_PATH",
                         "URE_BOOTSTRAP", "PYTHONEXECUTABLE", "__PYVENV_LAUNCHER__")
            and not k.startswith("DYLD_")}
    return dict(kept, ORT_DISABLE_TELEMETRY="1")        # onnxruntime reports nothing about its use


def _try_out(cancelled=None):
    """-I: only the environment's own packages count, not those of the user."""
    _run([_python(), "-I", "-c", "import onnxruntime, numpy, PIL"], cancelled)


def _run(command, cancelled=None):
    """Output of a command; stops it when cancelled() becomes true."""
    process = subprocess.Popen(command, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                               stderr=subprocess.PIPE, env=_environment(), cwd=folder(),
                               creationflags=subprocess.CREATE_NO_WINDOW if WINDOWS else 0)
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
    progress(0.0, tr("Preparing Python…"))
    _own_python(cancelled)
    progress(0.05, tr("Downloading the program parts…"))
    _run([_python(), "-I", "-m", "pip", "--isolated", "install", "--quiet", "--disable-pip-version-check",
          "--only-binary", ":all:", "--require-hashes", "--no-deps", "-r", PACKAGES], cancelled)
    done = 0
    for name, wanted in MODELS.items():
        path = os.path.join(home, "models", name)
        if not _is(path, wanted):
            def report(size, before=done):
                progress(0.3 + 0.66 * min(1, (before + size) / MODEL_BYTES),
                         tr("Downloading the recogniser: %d MB", (before + size) // 1000000))
            _download(SOURCE + name, path, wanted, report, cancelled)
        done += os.path.getsize(path)
    progress(0.97, tr("Trying it out…"))
    _try_out(cancelled)
    with open(os.path.join(home, "ready"), "w", encoding="utf-8", newline="\n") as f:
        f.write(_parts())
    progress(1.0, tr("Ready."))


def _own_python(cancelled):
    """A Python of our own in the folder env; nothing else on the computer sees it."""
    env = os.path.join(folder(), "env")
    if _holds(os.path.join(env, "complete"), PYTHON_SHA256):
        return
    _clear(env)
    package = os.path.join(folder(), "python.zip" if WINDOWS else "python.tar.gz")
    _download(PYTHON, package, PYTHON_SHA256, lambda size: None, cancelled)
    try:
        if WINDOWS:
            with zipfile.ZipFile(package) as z:
                z.extractall(env, [n for n in z.namelist() if n.startswith("tools/")])
        else:
            os.mkdir(env)
            _run(["tar", "-xzf", package, "-C", env], cancelled)
        os.remove(package)
        with open(os.path.join(env, "complete"), "w", encoding="utf-8") as f:
            f.write(PYTHON_SHA256)
    except (OSError, zipfile.BadZipFile) as e:
        raise OcrError(str(e))


def _is(path, wanted):
    """Whether the file is there with this SHA-256 sum."""
    if not os.path.exists(path):
        return False
    with open(path, "rb") as f:
        return hashlib.sha256(f.read()).hexdigest() == wanted


def _download(url, target, wanted, report, cancelled):
    """report(size) hears how many bytes have arrived."""
    digest, size = hashlib.sha256(), 0
    # The Python in LibreOffice for the Mac does not know where the system keeps its certificates.
    context = ssl.create_default_context(cafile="/etc/ssl/cert.pem") if MAC else None
    try:
        with urllib.request.urlopen(url, timeout=60, context=context) as reply, \
                open(target + ".part", "wb") as f:
            while True:
                chunk = reply.read(1 << 18)
                if not chunk:
                    break
                if cancelled():
                    raise OcrError(tr("Cancelled."))
                f.write(chunk)
                digest.update(chunk)
                size += len(chunk)
                report(size)
    except OSError as e:
        raise OcrError(tr("The download failed: %s", e))
    if digest.hexdigest() != wanted:
        os.remove(target + ".part")
        raise OcrError(tr("The downloaded file is damaged: %s", os.path.basename(target)))
    os.replace(target + ".part", target)


def _clear(path):
    """A folder with all in it, or a file.  Of a link only the link goes, not what it leads to."""
    try:
        if os.path.isdir(path) and not os.path.islink(path):
            shutil.rmtree(path, ignore_errors=True)
        else:
            os.remove(path)
    except OSError:
        pass


def remove():
    home = folder()
    if os.path.islink(home):        # the user keeps it elsewhere, perhaps with other files
        for name in ("env", "models", "ready", "python.zip", "python.tar.gz", "python.zip.part", "python.tar.gz.part"):
            _clear(os.path.join(home, name))
    _clear(home)


def _check_parts():
    """After a failure: is everything still whole?  If not, it is set up anew the next time."""
    broken = ["ready"]
    try:
        _try_out()
        if all(_is(os.path.join(folder(), "models", name), wanted) for name, wanted in MODELS.items()):
            return
    except (OcrError, OSError):
        broken.append(os.path.join("env", "complete"))
    for name in broken:
        _clear(os.path.join(folder(), name))
    raise OcrError(tr("The picture reader is damaged. Read the picture again to set it up anew."))


def read(path, cancelled=None):
    """Best LaTeX for the picture file.  -> (LaTeX, understood by our reader)"""
    worker = os.path.join(os.path.dirname(os.path.abspath(__file__)), "ocr_worker.py")
    try:
        answer = json.loads(_run([_python(), "-I", worker, os.path.join(folder(), "models"), path], cancelled))
    except (OcrError, OSError, ValueError) as e:
        if cancelled is None or not cancelled():
            _check_parts()
        raise OcrError(str(e))
    if "error" in answer:
        raise OcrError(tr(answer["error"]))
    found = answer["latex"]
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
