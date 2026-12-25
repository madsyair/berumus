"""Compare with the first versions.  compare_first_versions.py <library> <js.json> <py.json> <latinmodern-math.otf> [kind] [how many to show]"""
import json, re, struct, sys
from collections import defaultdict
sys.path.insert(0, "bindings")
from formulaink import Core, EquationError
core = Core(sys.argv[1]); js, py = (json.load(open(f)) for f in sys.argv[2:4])
assert core.load_font("lm", sys.argv[4])
only = sys.argv[5] if len(sys.argv) > 5 else ""; show = int(sys.argv[6]) if len(sys.argv) > 6 else 0
bad, count = defaultdict(list), defaultdict(int)
def ask(op, **k):
    try: return core.call(op, **k)
    except EquationError as e: return {"error": e.key}
def check(kind, src, want, got):
    count[kind] += 1
    if want != got: bad[kind].append((src, want, got))
number = re.compile(r"-?\d+(?:\.\d+)?(?:e-?\d+)?")
def near(a, b):
    """The same text with numbers that differ by rounding only."""
    if a == b: return True
    if number.sub("#", a) != number.sub("#", b): return False
    return all(abs(float(x) - float(y)) <= 0.0021 for x, y in zip(number.findall(a), number.findall(b)))
def near_wmf(a, b):
    """Equal but for ties in rounding: coordinates may be one step (1/100 pt) off."""
    f = "<%dH" % (len(a) // 2)
    return len(a) == len(b) and all(abs(x - y) <= 1 for i, (x, y) in enumerate(zip(struct.unpack(f, a), struct.unpack(f, b))) if i != 10)
def eq(a, b):  # 1 and 1.0
    if isinstance(a, dict) and isinstance(b, dict): return a.keys() == b.keys() and all(eq(a[k], b[k]) for k in a)
    if isinstance(a, list) and isinstance(b, list): return len(a) == len(b) and all(map(eq, a, b))
    return a == b
for j, p in zip(js, py):
    s, tree = j["src"], ask("fromLatex", latex=j["src"])
    check("tree", s, True, True if eq(j["tree"], tree) else tree)
    if "error" in tree or "error" in j["tree"]: continue
    latex = ask("toLatex", tree=tree)
    check("latex", s, j["latex"], latex)
    ole = ask("toOle", tree=tree, inline=True, size=12)
    check("ole", s, j["ole"], ole.hex() if isinstance(ole, bytes) else ole)
    if isinstance(ole, bytes): check("oleBack", s, True, eq(j["oleBack"], ask("readFile", data=ole)))
    look = dict(size=14, colour="FF0000", font="STIX Two Math")
    omml = ask("toOmml", tree=tree)
    check("omml", s, j["omml"], omml); check("omml2", s, j["omml2"], ask("toOmml", tree=tree, **look))
    if isinstance(omml, str):
        b = ask("fromOmml", xml=omml); check("ommlBack", s, True, eq(j["ommlBack"], b) or b)
        check("restyled", s, j["restyled"], ask("restyleOmml", xml=omml, **look))
    check("ascii", s, j["ascii"], ask("toAsciimath", tree=tree))
    check("bold", s, True, eq(j["bold"], ask("setStyle", tree=tree, style="b")))
    check("has", s, j["has"], [ask("hasStyle", tree=tree, style=k) for k in ("b", "i", "up", "bb", "cal")])
    check("dress", s, True, eq(j["dress"], ask("dress", tree=tree, letters="up", sup=0.6, sub=0.8)))
    if isinstance(j.get("mml"), str): t = ask("fromMathml", xml=j["mml"]); check("mmlTree js", s, True, eq(j["mmlTree"], t) or ask("toLatex", tree=t))
    if "error" in p: continue
    if isinstance(p.get("mmlTree"), str): check("mmlTree py", s, p["mmlTree"], ask("toLatex", tree=ask("fromMathml", xml=j["mml"])))
    m = ask("toMathml", tree=tree, display=True); check("mathml", s, p["mathml"], m)
    if isinstance(m, str): check("mmlBack", s, p["mmlBack"], ask("toLatex", tree=ask("fromMathml", xml=m)))
    star = ask("toStarmath", tree=tree); check("star", s, p["star"], [star["text"], star["warnings"]])
    for d in (True, False):
        g = ask("picture", tree=tree, font="lm", size=12, display=d, svg=True, wmf=True); w = p["pic%d" % d]
        count["picture"] += 1; svg = re.sub("<desc>.*?</desc>", "", g["svg"])
        if not (all(abs(a - g[k]) < 1e-6 for a, k in zip(w, ("width", "height", "ascent", "descent"))) and near(w[5], svg)): bad["picture"].append((s, w, [g["width"], g["height"], g["ascent"], g["descent"], g["missing"], svg]))
        check("wmf", s, True, near_wmf(bytes.fromhex(w[6]), g["wmf"])); check("missing", s, w[4], g["missing"])
print({k: "%d of %d differ" % (len(bad[k]), n) for k, n in count.items()})
for k, v in bad.items():
    if only in (k, "all"):
        for x in v[:show]: print("==", k, *(str(y)[:700] for y in x), sep="\n   ")
