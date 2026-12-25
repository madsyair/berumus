"""Random but sensible formulas; the same seed gives the same formulas."""
import random

LETTERS = list("abcxyzntkXYZAB") + [r"\alpha", r"\beta", r"\theta", r"\mu", r"\sigma", r"\lambda", r"\Omega", r"\Delta"]
RELATIONS = ["=", "<", r"\leq", r"\geq", r"\neq", r"\approx", r"\in", r"\sim", r"\subset", r"\to", r"\equiv", r"\propto"]
BINARY = ["+", "-", r"\cdot", r"\times", r"\pm", r"\cup", r"\cap", r"\oplus", r"\circ", "/"]
FUNCTIONS = [r"\sin", r"\cos", r"\log", r"\ln", r"\exp", r"\tan"]
FENCES = [("(", ")"), ("[", "]"), (r"\{", r"\}"), ("|", "|"), (r"\langle", r"\rangle"), (r"\lfloor", r"\rfloor"), (r"\|", r"\|"), ("(", "]"), (".", "|")]


def formulas(seed, count):
    r = random.Random(seed)

    def atom():
        k = r.random()
        if k < .55:
            return r.choice(LETTERS)
        if k < .8:
            return str(r.choice([0, 1, 2, 3, 10, 25, 144]))
        if k < .88:
            alphabet = r.choice(["mathbf", "mathbb", "mathcal", "mathrm", "mathfrak"])
            return r"\%s{%s}" % (alphabet, r.choice("GNEXPA" if alphabet == "mathfrak" else "RNEXPA"))      # \mathfrak{R} is \Re
        return r"\%s{%s}" % (r.choice(["hat", "bar", "vec", "tilde", "dot", "overline"]), r.choice("xyzab"))

    def term(d):
        k = r.random()
        if d <= 0 or k < .3:
            return atom()
        e = lambda n=1: expr(d - n)
        if k < .42:
            return r"\frac{%s}{%s}" % (e(), e())
        if k < .54:
            return "%s^{%s}" % (atom(), e(2))
        if k < .62:
            return "%s_{%s}^{%s}" % (atom(), e(2), e(2))
        if k < .67:
            return r"\sqrt%s{%s}" % (r.choice(["", "[3]", "[n]"]), e())
        if k < .77:
            a, b = r.choice(FENCES)
            return r"\left%s %s \right%s" % (a, e(), b)
        if k < .84:
            return r"%s_{%s}^{%s} %s" % (r.choice([r"\sum", r"\prod", r"\int", r"\bigcup", r"\oint"]), e(2), e(2), term(d - 1))
        if k < .89:
            return r"%s %s" % (r.choice(FUNCTIONS), r"\left(%s\right)" % e())
        if k < .93:
            kind, n, m = r.choice(["pmatrix", "bmatrix", "vmatrix", "matrix"]), r.randint(1, 3), r.randint(1, 3)
            return r"\begin{%s}%s\end{%s}" % (kind, r" \\ ".join(" & ".join(expr(0) for _ in range(m)) for _ in range(n)), kind)
        if k < .95:
            return r"\begin{cases}%s & %s \\ %s & \text{lainnya}\end{cases}" % (expr(0), relation(0), expr(0))
        if k < .97:
            return r"\underbrace{%s}_{%s}" % (e(), atom())
        return r"\lim_{%s \to %s} %s" % (r.choice("xhn"), r.choice(["0", r"\infty", "a"]), term(d - 1))

    def expr(d):
        parts = [term(d)]
        while r.random() < .45 and len(parts) < 6:
            parts += [r.choice(BINARY), term(d - 1)]
        return " ".join(parts)

    def relation(d):
        return "%s %s %s" % (expr(d), r.choice(RELATIONS), expr(d))

    return [relation(r.choice([1, 2, 2, 3])) for _ in range(count)]
