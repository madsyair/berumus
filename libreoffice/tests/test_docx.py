"""Equations put into a Word file, without LibreOffice.  python3 tests/test_docx.py"""
import os
import sys
import tempfile
import xml.etree.ElementTree as ET
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "pythonpath"))
from mtmath import docx  # noqa: E402

W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
TYPES = ('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
         '<Default Extension="xml" ContentType="application/xml"/></Types>')
RELS = '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>'


def insert(text, equations):
    with tempfile.TemporaryDirectory() as folder:
        a, b = (os.path.join(folder, n) for n in ("a.docx", "b.docx"))
        with zipfile.ZipFile(a, "w") as z:
            z.writestr("[Content_Types].xml", TYPES)
            z.writestr("word/document.xml", '<w:document xmlns:w="%s"><w:body><w:p><w:r><w:t>%s</w:t></w:r></w:p>'
                       '</w:body></w:document>' % (W, text))
            z.writestr("word/_rels/document.xml.rels", RELS)
        docx.insert_equations(a, b, equations)
        with zipfile.ZipFile(b) as z:
            for name in z.namelist():
                if name.endswith((".xml", ".rels")):
                    ET.fromstring(z.read(name))
            return z.read("word/document.xml").decode()


equation = docx.WordEquation("<m:oMath><m:r><m:t>x</m:t></m:r></m:oMath>")
found = insert("a " + docx.MARK % 1 + " b", {1: equation})
assert found.count("<m:oMath ") == 1 and docx.MARK % 1 not in found, found
found = insert("a " + docx.MARK % 1, {1: docx.Equation(b"ole", b"wmf", 10, 12, 3)})
assert "Equation.DSMT4" in found, found

# Text of the document that looks like a mark, or names an equation that is not there, stays text.
for text in ("MTMATHxq000001qxMTMATH", "MTMATHxq000009qxMTMATH", docx.MARK % 9, "a " + docx.MARK % 9 + " b"):
    found = insert(text + docx.MARK % 1, {1: equation})
    assert text in found and found.count("<m:oMath ") == 1, found
print("Word files all right")
