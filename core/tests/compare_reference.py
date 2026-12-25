"""Compare with the first versions' answers: ref.json = [latex, latex again | null, OLE hex | error, latex after OLE | message]"""
import json, sys
sys.path.insert(0, "bindings")
from formulaink import Core, EquationError
c = Core(sys.argv[1]); bad = {"latex": [], "ole": [], "round": [], "error": []}
ref = json.load(open(sys.argv[2]))
for src, out, ole, back in ref:
    try:
        t = c.call("fromLatex", latex=src); l = c.call("toLatex", tree=t); o = c.call("toOle", tree=t, size=0, inline=True)
        if out is None: bad["error"].append((src, "expected " + str(back), l)); continue
        if l != out: bad["latex"].append((src, out, l))
        if o.hex() != ole: bad["ole"].append((src, len(ole)//2, len(o)))
        b = c.call("toLatex", tree=c.call("readFile", data=o))
        if b != back: bad["round"].append((src, back, b))
    except EquationError as e:
        if out is not None: bad["error"].append((src, out, str(e)))
        elif "%s (position %d)" % (e, e.position) != back: bad["error"].append((src, back, str(e)))
print(len(ref), {k: len(v) for k, v in bad.items()})
for k, v in bad.items():
    for x in v[:15]: print(k, *x, sep="\n    ")
