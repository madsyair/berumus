"""The examples that the Word add-in is tested with too.  python3 tests/test_counting.py"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "pythonpath"))
from mtmath.counting import count_numbers, is_prefix, point_name, read_point, read_prefix  # noqa: E402


def event(e):
    if e == "n":
        return {"number": True}
    if isinstance(e, list):
        e = e + [0, False][len(e) - 2:]
        return {"heading": e[0], "text": e[1], "list": e[2], "letters": bool(e[3])}
    return {"set": True, "chapter": e.get("chapter"), "section": e.get("section")}


with open(os.path.join(HERE, "../../harness/samples/numbering.json"), encoding="utf-8") as f:
    for case in json.load(f):
        found = count_numbers([event(e) for e in case["events"]], case["by"], ".")["numbers"]
        labels = [x["prefix"] + str(x["n"]) for x in found]
        assert labels == case["labels"], (case["name"], labels, case["labels"])
assert read_point(point_name(3, None)) == {"set": True, "chapter": 3, "section": None}
assert read_point(point_name("B", 2)) == {"set": True, "chapter": "B", "section": 2}
assert read_prefix("2-3-") == {"by": 2, "separator": "-"}
assert read_prefix("A.") == {"by": 1, "separator": "."}
for name in ("Eq_abc", "EqSet_1234567_x_1", "EqSet_ab_x_1", "EqSet_\u0663_x_1", "EqSet_\u00b2_x_1", "EqSet__x_1", "", None):
    assert read_point(name) is None, name
for text in ("", "2.", "2-3-", "A.1."):
    assert is_prefix(text), text
for text in ("2", "word 2.", "2. ", "1.2.3.", "ab.", "2.\n"):
    assert not is_prefix(text), text
print("counting all right")
