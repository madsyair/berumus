"""Ease of use and appearance: the pane of the Word add-in in a browser and the dialogs of the LibreOffice extension,
both in English and Indonesian.  Cut off or overlapping texts, contrast, size of what is clicked, names for screen
readers, keyboard use, missing translations, steps needed for the usual work."""
import json
import os
import re
import subprocess
import sys

from common import HERE, LO, OUT, WORD, Report

SAME = re.compile(r"(LaTeX.*|LibreOffice Math|SVG|PNG|MathML|AsciiMath|OK|Folder:|[^A-Za-z]*|\d+ pt|.*(STIX|Cambria|Latin Modern).*)$")


def start(command, **env):
    return subprocess.Popen(command, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, env={**os.environ, **env})


def main():
    report, here = Report("appearance"), os.path.join(HERE, "checkers")
    os.makedirs(OUT, exist_ok=True)
    jobs = {"pane": start(["node", "--import", WORD + "/test/load.mjs", here + "/pane.mjs", WORD, OUT], PORT="8301")}
    for language in ("en", "id"):
        jobs[language] = start(["/usr/bin/python3", here + "/dialogs.py", LO, language])
    texts = {}
    for name, job in jobs.items():
        out, err = job.communicate(timeout=170)
        count = 0
        for line in out.splitlines():
            try:
                c = json.loads(line)
            except ValueError:
                continue
            if "texts" in c:
                texts[name] = c["texts"]
                continue
            count += 1
            report.test(c["ok"], c["kind"], c["item"], c["detail"])
        report.test(job.returncode == 0 and count > 100, "stopped", name, err[-500:])
    for name, english in texts.get("en", {}).items():
        for a, b in zip(english, texts.get("id", {}).get(name, [])):
            if a:
                report.test(a != b or SAME.match(a) or re.match(r"https://|Berumus [\d.]+$", a), "not translated", "%s: %s" % (name, a))
    return report.finish()


if __name__ == "__main__":
    sys.exit(main())
