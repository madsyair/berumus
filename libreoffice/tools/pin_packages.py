"""Writes pythonpath/mtmath/ocr_packages.txt: the packages of the picture reader, each with its version and the SHA-256
sums that PyPI gives.  python3 tools/pin_packages.py     Try the reader out after every change."""
import json
import os
import re
import urllib.request

MAC, WINDOWS = "sys_platform == 'darwin'", "sys_platform == 'win32'"
# onnxruntime: the last one for Macs with Intel processors, which also runs on macOS 13.
PACKAGES = (("onnxruntime", "1.32.0", "sys_platform != 'darwin'"), ("onnxruntime", "1.23.2", MAC),
            ("numpy", "2.5.5", ""), ("pillow", "13.0.0", ""),
            ("flatbuffers", "26.12.11", ""), ("packaging", "26.4", ""), ("protobuf", "7.37.1", ""),
            # what onnxruntime 1.23 needs besides
            ("coloredlogs", "15.0.1", MAC), ("humanfriendly", "10.0", MAC), ("sympy", "1.14.0", MAC), ("mpmath", "1.3.0", MAC),
            ("msvc-runtime", "14.51.36231", WINDOWS))       # Windows may lack it
# For the Python 3.13 that ocr.py downloads, on the systems Berumus is made for.
WHEEL = re.compile(r"-(cp313-cp313|cp31\d-abi3|py3-none|py2\.py3-none)-(any|manylinux\S*_(x86_64|aarch64)|macosx\S*|win_(amd64|arm64))\.whl$")


def main():
    lines = ["# Made by tools/pin_packages.py."]
    for name, version, where in PACKAGES:
        with urllib.request.urlopen("https://pypi.org/pypi/%s/%s/json" % (name, version)) as reply:
            files = json.load(reply)["urls"]
        sums = sorted(f["digests"]["sha256"] for f in files if WHEEL.search(f["filename"]) and not f["yanked"])
        if not sums:
            raise SystemExit("no wheels: %s %s" % (name, version))
        lines.append("%s==%s%s \\\n%s" % (name, version, " ; " + where if where else "", " \\\n".join("    --hash=sha256:" + s for s in sums)))
    here = os.path.dirname(os.path.abspath(__file__))
    with open(os.path.join(here, "..", "pythonpath", "mtmath", "ocr_packages.txt"), "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(lines) + "\n")


if __name__ == "__main__":
    main()
