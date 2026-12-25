"""LibreOffice reads the Math texts in FOLDER/star.json; its MathML goes to star-out.json, with null for a text on which
four fresh LibreOffices stop.  Steered from outside, LibreOffice 24.2 also stops now and then on any text, even x = 1, so one
stop says nothing.  Run with the Python that has uno."""
import json
import sys

from uno_office import Office, prop

folder = sys.argv[1]
with open(folder + "/star.json") as f:
    texts = json.load(f)
starts, tries, out, target = 0, 0, [], folder + "/one.mml"
while len(out) < len(texts):
    begun, starts = len(out), starts + 1
    try:
        with Office(folder) as office:
            doc = office.open("private:factory/smath")
            for text in texts[begun:]:
                doc.Formula = text
                doc.storeToURL("file://" + target, (prop("FilterName", "MathML XML (Math)"),))
                with open(target, encoding="utf-8") as f:
                    out.append(f.read())
            with open(folder + "/star-out.json", "w") as f:
                json.dump(out, f)
            doc.close(True)
    except Exception as e:
        if len(out) == len(texts):
            break
        if out.count(None) > 5 or starts > 40:
            raise
        tries = tries + 1 if len(out) == begun else 0
        if tries == 4:
            out.append(None)
            tries = 0
with open(folder + "/star-out.json", "w") as f:
    json.dump(out, f)
