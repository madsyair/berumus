"""Answers of the LibreOffice extension's Python, for the formulas of make_reference.mjs.
make_reference.py <pythonpath> <in.json> <out.json>"""
import json, sys
sys.path.insert(0, sys.argv[1])
from mtmath import latex, mathml, render, starmath, markup
def t(f):
    try: return f()
    except Exception as e: return {"error": type(e).__name__ + " " + str(e)}
out = []
for r in json.load(open(sys.argv[2])):
    q = {"src": r["src"]}; tree = t(lambda: latex.from_latex(r["src"]))
    if isinstance(tree, dict): q["error"] = tree["error"]; out.append(q); continue
    q["latex"] = t(lambda: latex.to_latex(tree)); q["star"] = t(lambda: starmath.to_starmath(tree))
    q["mathml"] = t(lambda: markup.to_mathml(tree, True)); q["ascii"] = t(lambda: markup.to_asciimath(tree))
    q["mmlBack"] = t(lambda: latex.to_latex(mathml.from_mathml(markup.to_mathml(tree, True))))
    if isinstance(r.get("mml"), str): q["mmlTree"] = t(lambda: latex.to_latex(mathml.from_mathml(r["mml"])))
    for d in (True, False):
        def pic():
            p = render.Picture(tree, "latinmodern", 12.0, d)
            return [p.width, p.height, p.ascent, p.descent, "".join(sorted(p.missing)), p.svg(), p.wmf().hex()]
        q["pic%d" % d] = t(pic)
    out.append(q)
json.dump(out, open(sys.argv[3], "w")); print(len(out))
