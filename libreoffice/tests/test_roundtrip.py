"""The equation core.  Run: python3 tests/test_roundtrip.py

Set FORMULAINK_CORE=python to test the Python modules instead of the Rust library."""
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "pythonpath"))
from mtmath import engine, latex, markup, mtef, render, starmath
from mtmath.engine import from_latex, read_equation, to_latex, to_starmath, write_ole
from mtmath.errors import LatexError, MtefError

SAMPLES = [
    r"\frac{-b \pm \sqrt{b^2 - 4ac}}{2a}",
    r"\sum_{k=1}^{n} k = \frac{n(n+1)}{2}",
    r"\int_0^1 \frac{x^2}{\sqrt{1+x}} \, dx",
    r"\begin{pmatrix} a & b \\ c & d \end{pmatrix}",
    r"\lim_{x \to 0} \frac{\sin x}{x} = 1",
    r"\sqrt[3]{x+1} \geq \alpha_1 + \hat{\beta}",
    r"f(x) = \begin{cases} 1 & x > 0 \\ 0 & x \leq 0 \end{cases}",
]


class RoundTrip(unittest.TestCase):
    """LaTeX -> tree -> MathType OLE -> tree -> LaTeX."""

    def test_samples(self):
        for source in SAMPLES:
            with self.subTest(source):
                tree = from_latex(source)
                back = read_equation(write_ole(tree, True))
                self.assertEqual(to_latex(back), to_latex(tree))
                self.assertTrue(to_starmath(back)[0])

    def test_errors(self):
        self.assertRaises(LatexError, from_latex, r"\frac{1}{")
        self.assertRaises(MtefError, read_equation, b"nothing")

    def test_colour(self):
        tree = from_latex("x+1")
        red = engine.coloured(tree, "FF0000")
        self.assertNotEqual(to_latex(red), to_latex(tree))
        self.assertEqual(engine.uncoloured(red), tree)


class SameAnswers(unittest.TestCase):
    """The library and the Python modules must agree: documents move between computers."""

    def test_samples(self):
        for source in SAMPLES:
            with self.subTest(source):
                a, b = from_latex(source), latex.from_latex(source)
                self.assertEqual(to_latex(a), latex.to_latex(b))
                self.assertEqual(write_ole(a, False, 10.5), mtef.write_ole(b, False, 10.5))
                self.assertEqual(to_starmath(a), starmath.to_starmath(b))
                self.assertEqual(engine.to_mathml(a, True), markup.to_mathml(b, True))
                for font in ("latinmodern", "stixtwo"):
                    p = engine.Picture(a, font, 11, True, None, True)
                    q = render.Picture(b, font, 11, True, None, True)
                    for name in ("width", "height", "ascent", "descent"):
                        self.assertAlmostEqual(getattr(p, name), getattr(q, name), 2)


if __name__ == "__main__":
    print("core:", engine.CORE)
    unittest.main()
