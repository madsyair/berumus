"""Do the add-ins do what they say?  Every command of the LibreOffice extension in real documents (with the Rust core and
with the Python fallback), every button of the Word pane and whole documents through its Convert tab, the builds of the
core against each other, damaged files, and the add-ins' older tests."""
import base64
import json
import os
import random
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

from common import FONT, HERE, LO, OUT, SEED, WORD, Core, EquationError, Report, corpus

report, here = Report("functional"), os.path.join(HERE, "checkers")
folder = tempfile.mkdtemp(prefix="fi-functional")


def run(command, cwd=None, **env):
    r = subprocess.run(command, capture_output=True, text=True, timeout=170, cwd=cwd, env={**os.environ, **env})
    return r.returncode, r.stdout, r.stderr


def lines(name, least, command, **env):
    code, out, err = run(command, **env)
    found = []
    for line in out.splitlines():
        if line.startswith("{"):
            found.append(json.loads(line))
        elif line.strip():
            found.append({"ok": False, "kind": "message", "item": name, "detail": line})
    found.append({"ok": code == 0 and len(found) >= least, "kind": "stopped", "item": name, "detail": "%d checks. %s" % (len(found), err[-400:])})
    return [dict(f, item="%s: %s" % (name, f["item"])) for f in found]


def office(part, core):
    return lines("LibreOffice" + (", Python core" if core else ""), 5, ["/usr/bin/python3", here + "/office_work.py", LO, str(SEED), part], BERUMUS_CORE=core)


def word():
    return lines("Word", 100, ["node", "--import", WORD + "/test/load.mjs", here + "/word_work.mjs", WORD, HERE + "/samples", str(SEED), folder], PORT=str(8400 + SEED % 500))


def old(name, command, cwd):
    code, out, err = run(command, cwd)
    return [{"ok": code == 0, "kind": "older test", "item": name, "detail": (out + err)[-500:]}]


def requests():
    rng, asked = random.Random(SEED), []
    core = Core(LO + "/pythonpath/mtmath/lib/libberumus-x86_64.so")
    core.load_font("lm", FONT)
    items = corpus(150)
    for _, latex in rng.sample(items, 300):
        asked.append({"op": "fromLatex", "latex": latex})
        cut = rng.randrange(len(latex) + 1)
        asked.append({"op": "fromLatex", "latex": latex[:cut] + rng.choice(["", "}", "\\", "^", "&", "{"]) + latex[cut + rng.randrange(3):]})
        try:
            tree = core.call("fromLatex", latex=latex)
        except EquationError:
            continue
        asked += [{"op": op, "tree": tree} for op in ("toLatex", "toOmml", "toMathml", "toStarmath", "toAsciimath", "toOle")]
        asked.append({"op": "picture", "tree": tree, "font": "lm", "size": 12, "svg": True})
        data = bytearray(core.call("toOle", tree=tree, inline=True, size=12))
        asked.append({"op": "readFile", "data": base64.b64encode(data).decode()})
        for _ in range(3):
            data[rng.randrange(len(data))] = rng.randrange(256)
        asked.append({"op": "readFile", "data": base64.b64encode(data).decode()})
    return core, asked


def builds():
    core, asked = requests()
    with open(folder + "/asked.json", "w") as f:
        json.dump(asked, f)
    kinds = ("wasm", "js")
    with ThreadPoolExecutor(2) as two:
        ran = list(two.map(lambda k: run(["node", here + "/builds.mjs", WORD + "/core", k, FONT, folder + "/asked.json", "%s/%s.json" % (folder, k)]), kinds))
    found, native = [], []
    for r in asked:
        q = {k: v for k, v in r.items() if k != "op"}
        try:
            a = core.call(r["op"], **q)
            native.append(base64.b64encode(a).decode() if isinstance(a, bytes) else a)
        except EquationError as e:
            native.append({"error": e.key, "position": e.position})
    for k, (code, _, err) in zip(kinds, ran):
        found.append({"ok": code == 0, "kind": "stopped", "item": "build " + k, "detail": err[-400:]})
        if code:
            continue
        with open("%s/%s.json" % (folder, k)) as f:
            answers = json.load(f)
        found += [{"ok": a == b, "kind": "builds differ", "item": "%s %s" % (k, json.dumps(r)[:200]), "detail": "%s / %s" % (str(a)[:200], str(b)[:200])}
                  for r, a, b in zip(asked, native, answers)]
    return found


jobs = [lambda p=p, c=c: office(p, c) for c in ("", "python") for p in ("inserting", "editing", "exporting", "latex_text", "numbers", "chapters", "native", "left_pictures")]
jobs += [word, builds,
         lambda: old("LibreOffice conversions", [sys.executable, "tests/test_roundtrip.py"], LO),
         lambda: old("LibreOffice translations", [sys.executable, "tests/test_i18n.py"], LO),
         lambda: old("LibreOffice shortcuts", [sys.executable, "tests/test_shortcuts.py"], LO),
         lambda: old("LibreOffice counting", [sys.executable, "tests/test_counting.py"], LO),
         lambda: old("LibreOffice fallback", [sys.executable, "tests/test_fallback.py"], LO),
         lambda: old("LibreOffice pictures", [sys.executable, "tests/test_pictures.py"], LO),
         lambda: old("LibreOffice Word files", [sys.executable, "tests/test_docx.py"], LO),
         lambda: old("Word files", ["node", "--import", "./test/load.mjs", "test/package.mjs"], WORD),
         lambda: old("Word pictures", ["node", "--import", "./test/load.mjs", "test/pictures.mjs"], WORD),
         lambda: old("Word counting", ["node", "--import", "./test/load.mjs", "test/numbering.mjs"], WORD)]
with ThreadPoolExecutor(4) as pool:
    for found in pool.map(lambda job: job(), jobs):
        for f in found:
            report.test(f["ok"], f["kind"], f["item"], f["detail"])
sys.exit(report.finish())
