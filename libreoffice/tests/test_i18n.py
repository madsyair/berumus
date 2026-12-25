"""Every tr("...") text has an Indonesian version with the same % places."""
import ast
import glob
import os
import re
import sys
import unittest

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
sys.path.insert(0, os.path.join(ROOT, "pythonpath"))
from mtmath import i18n, menu, palette


class Translations(unittest.TestCase):
    def test_complete(self):
        used = {name for name, _ in palette.PALETTE} | {title for _, title in menu.titles()}
        for path in glob.glob(ROOT + "/pythonpath/mtmath/*.py") + [ROOT + "/mtmath_addon.py"]:
            with open(path, encoding="utf-8") as f:
                for node in ast.walk(ast.parse(f.read())):
                    if isinstance(node, ast.Call) and getattr(node.func, "id", "") == "tr" \
                            and isinstance(node.args[0], ast.Constant):
                        used.add(node.args[0].value)
        self.assertEqual(sorted(used - set(i18n.INDONESIAN)), [])

    def test_places(self):
        for en, other in i18n.INDONESIAN.items():
            self.assertEqual(re.findall("%[sd]", en), re.findall("%[sd]", other), en)

    def test_default_is_english(self):
        self.assertEqual(i18n.tr("Cancel"), "Cancel")
        i18n.set_language("id")
        self.assertEqual(i18n.tr("Cancel"), "Batal")
        i18n.set_language("en")


if __name__ == "__main__":
    unittest.main()
