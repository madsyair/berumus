"""The keys of the menu: one command each, none that Writer, a desktop or the Mac needs, and the same as in Word."""
import glob
import os
import re
import sys
import unittest
import xml.etree.ElementTree as ElementTree

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(HERE, "pythonpath"))
from mtmath.menu import LETTERS, MENU, SHORTCUTS  # noqa: E402

OOR = "{http://openoffice.org/2001/registry}"


def commands(items=MENU):
    for item in items:
        if len(item) > 1:
            yield from commands(item[2]) if isinstance(item[2], list) else [item[2]]


class Shortcuts(unittest.TestCase):
    def test_commands(self):
        self.assertEqual(len(set(LETTERS.values())), len(LETTERS))
        self.assertLessEqual(set(SHORTCUTS.values()), set(commands()))

    def test_left_alone(self):
        # V: Writer and macOS paste without format; R: GNOME and Cinnamon record the screen; Q: macOS logs out;
        # S: Styles in Word
        self.assertFalse(set("VRQS") & set(LETTERS))

    def test_like_word(self):
        with open(os.path.join(HERE, "..", "word", "src", "shortcuts.js"), encoding="utf-8") as f:
            word = dict(re.findall(r"(\w+): '([A-Z])'", f.read()))
        same = {"new": "insert_inline", "load": "edit", "number": "reference", "numbering": "numberformat",
                "renew": "numberupdate", "following": "next"}
        for name, letter in word.items():
            if letter in LETTERS:
                self.assertEqual(LETTERS[letter], same.get(name, name))

    def test_libreoffice(self):
        """Against the keys of the LibreOffice on this computer: everywhere, and in Writer."""
        files = [f for d in ("/usr/lib/libreoffice", "/opt/libreoffice*", "/Applications/LibreOffice.app/Contents/Resources")
                 for f in glob.glob(d + "/share/registry/main.xcd") + glob.glob(d + "/registry/main.xcd")]
        if not files:
            self.skipTest("no LibreOffice here")
        used = set()
        for part in ElementTree.parse(files[0]).getroot():
            if part.get(OOR + "name") != "Accelerators":
                continue
            for kind in part:
                for node in kind.iter("node"):
                    name = node.get(OOR + "name")
                    if name == "Global" or name == "com.sun.star.text.TextDocument":
                        used |= {k.get(OOR + "name") for k in node}
        self.assertIn("V_SHIFT_MOD1_MOD2", used)
        self.assertFalse(used & {k for k in SHORTCUTS if k.endswith("_SHIFT_MOD1_MOD2")})


if __name__ == "__main__":
    unittest.main()
