"""Convert math fonts for the extension.

    python3 tools/make_fonts.py latinmodern-math.otf STIXTwoMath-Regular.ttf
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "pythonpath"))
from mtmath.fontdata import extract, save  # noqa: E402

for name, path in zip(("latinmodern", "stixtwo"), sys.argv[1:]):
    save(extract(path), os.path.join(HERE, "..", "pythonpath", "mtmath", "fonts",
                                     name + ".json.gz"))
