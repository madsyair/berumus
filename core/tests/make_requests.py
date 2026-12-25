"""Many requests with the native library's answers, damaged data included, to compare the other builds with.
make_requests.py <library> <js.json> <font> <out.json>"""
import base64, ctypes, json, random, sys, time
sys.path.insert(0, "bindings")
from formulaink import Core, EquationError
core = Core(sys.argv[1]); core.load_font("lm", sys.argv[3]); rnd = random.Random(5); rows = json.load(open(sys.argv[2]))
out, slow = [], []
def ask(op, **k):
    t = time.time()
    try: a = {"ok": core.call(op, **k)}
    except EquationError as e: a = {"error": e.key, "arg": e.arg, "position": e.position}
    if time.time() - t > .5: slow.append((round(time.time() - t, 2), op, str(k)[:80]))
    if isinstance(a.get("ok"), bytes): a["ok"] = base64.b64encode(a["ok"]).decode()
    if isinstance(a.get("ok"), dict) and isinstance(a["ok"].get("wmf"), bytes): a["ok"]["wmf"] = base64.b64encode(a["ok"]["wmf"]).decode()
    out.append([op, k, a]); return a.get("ok")
def spoil(s):
    s = list(s)
    for _ in range(rnd.randint(1, 4)):
        i = rnd.randrange(len(s) + 1) if s else 0; how = rnd.random()
        if how < .4 and s: del s[min(i, len(s) - 1)]
        elif how < .7: s.insert(i, rnd.choice("{}\\^_&$<>()[]|/ \"'=-0aé𝑥\u0301"))
        elif s: j = rnd.randrange(len(s)); s[i:i] = s[j:j + rnd.randint(1, 12)]
    return "".join(s)
for r in rows[::3]:
    if "error" in r["tree"]: continue
    s = r["latex"]; tree = ask("fromLatex", latex=s); ask("toMathml", tree=tree); ask("toStarmath", tree=tree); ask("toAsciimath", tree=tree)
    ole = base64.b64decode(ask("toOle", tree=tree, size=11)); omml = ask("toOmml", tree=tree, size=13)
    ask("picture", tree=tree, font="lm", size=11, display=True, svg=True, wmf=True, equation=True, halfPoint=True); ask("readFile", data=base64.b64encode(ole).decode())
    bad = bytearray(ole)
    for _ in range(rnd.randint(1, 5)): bad[rnd.randrange(2300, len(bad)) if rnd.random() < .85 else rnd.randrange(len(bad))] = rnd.randrange(256)
    t = ask("readFile", data=base64.b64encode(bytes(bad[:rnd.choice([len(bad), len(bad), 2600, 3000])])).decode())
    if t: ask("picture", tree=t, font="lm", size=12); ask("toOle", tree=t); ask("toOmml", tree=t); ask("toStarmath", tree=t)
    t = ask("fromLatex", latex=spoil(s))
    if t: ask("toLatex", tree=t); ask("picture", tree=t, font="lm", size=12, svg=True)
    t = ask("fromMathml", xml=spoil(r["mml"])); t and ask("toLatex", tree=t)
    t = ask("fromOmml", xml=spoil(omml)); t and ask("toLatex", tree=t)
    ask("restyleOmml", xml=spoil(omml), size=10)
for n in (50, 159, 161, 5000, 200000):
    for a, b in (("{", "}"), ("\\frac{1}{", "}"), ("\\sqrt{", "}"), ("x^{", "}"), ("\\left(", "\\right)")): t = ask("fromLatex", latex=a * n + "x" + b * n); t and (ask("toLatex", tree=t), ask("toOle", tree=t), ask("toOmml", tree=t), ask("picture", tree=t, font="lm", size=12), ask("toMathml", tree=t))
    t = ask("fromMathml", xml="<math>" + "<msqrt>" * n + "<mi>x</mi>" + "</msqrt>" * n + "</math>")
    if t: ask("toLatex", tree=t); ask("toOle", tree=t); ask("picture", tree=t, font="lm", size=12)
    ask("fromOmml", xml="<m:oMath>" + "<m:rad><m:e>" * n + "<m:r><m:t>x</m:t></m:r>" + "</m:e></m:rad>" * n + "</m:oMath>")
ask("toLatex", latex="é𝑥\u2003😀"); ask("version"); ask("nothing"); ask("toLatex"); ask("picture", latex="x", font="none", size=12)
for size in (0, -5, 1e9, 0.001): ask("picture", latex="\\frac12", font="lm", size=size)
for t in ({}, {"t": "Row"}, {"t": "Frac"}, {"t": "Row", "items": 5}, [], None, {"t": "Row", "items": [{"t": "Matrix", "rows": [[]], "align": "c"}, {"t": "Stack", "rows": [], "align": "="}]}):
    for op in ("toLatex", "toOle", "toOmml", "toMathml", "toStarmath"): ask(op, tree=t)
    ask("picture", tree=t, font="lm", size=12, wmf=True)
json.dump(out, open(sys.argv[4], "w"), ensure_ascii=False)
from collections import Counter
print(len(out), "requests;", Counter(str(o[2].get("error")) for o in out)); print("slow:", slow)
