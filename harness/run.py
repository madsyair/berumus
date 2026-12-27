"""The loop.  python3 run.py [rounds] [first seed]

Each round runs the six checkers at the same time with a new seed, writes out/rounds.jsonl and compares with the round
before.  It stops at the first round with findings, so that they can be repaired, or after the given number of clean ones.
Exit code 0: the last round was clean."""
import json
import os
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.environ.get("EQ_OUT", os.path.join(HERE, "out"))
CHECKERS = ("latex", "conversion", "appearance", "functional", "security", "documents")


def findings(checker, folder):
    try:
        with open(os.path.join(folder, checker + ".json"), encoding="utf-8") as f:
            r = json.load(f)
    except (OSError, ValueError):
        return 0, None
    return r["checked"], [f for f in r["findings"] if not f["known"]]


def one_round(seed):
    folder = os.path.join(OUT, "round-%d" % seed)
    os.makedirs(folder, exist_ok=True)
    for c in CHECKERS:
        if os.path.exists("%s/%s.json" % (folder, c)):
            os.remove("%s/%s.json" % (folder, c))
    env, begun = {**os.environ, "EQ_SEED": str(seed), "EQ_OUT": folder}, time.time()
    jobs = {c: subprocess.Popen([sys.executable, os.path.join(HERE, "checkers", c + ".py")], env=env,
                                stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True) for c in CHECKERS}
    result = {"seed": seed, "time": time.strftime("%Y-%m-%d %H:%M"), "checkers": {}}
    for c, job in jobs.items():
        said = job.communicate()[0]
        checked, new = findings(c, folder)
        if new is None:
            new = [{"kind": "stopped", "item": c, "detail": said[-500:]}]
        result["checkers"][c] = {"checks": checked, "findings": ["[%s] %s" % (f["kind"], f["item"]) for f in new]}
        print("  %-11s %6d checks, %d findings" % (c, checked, len(new)))
        for f in new[:10]:
            print("     [%s] %s\n        %s" % (f["kind"], f["item"][:200], f["detail"][-300:].replace("\n", "\n        ")))
    result["seconds"] = round(time.time() - begun)
    return result


def main():
    rounds = int(sys.argv[1]) if len(sys.argv) > 1 else 1
    path, before = os.path.join(OUT, "rounds.jsonl"), None
    os.makedirs(OUT, exist_ok=True)
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            before = [json.loads(line) for line in f][-1]
    seed = int(sys.argv[2]) if len(sys.argv) > 2 else before["seed"] + 1 if before else 1
    for seed in range(seed, seed + rounds):
        print("Round with seed %d" % seed, flush=True)
        now = one_round(seed)
        with open(path, "a", encoding="utf-8") as f:
            f.write(json.dumps(now, ensure_ascii=False) + "\n")
        was = {x for c in (before or {"checkers": {}})["checkers"].values() for x in c["findings"]}
        new = {x for c in now["checkers"].values() for x in c["findings"]}
        print("  %d seconds; repaired %d, still there %d, new %d" % (now["seconds"], len(was - new), len(was & new), len(new - was)), flush=True)
        before = now
        if new:
            return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
