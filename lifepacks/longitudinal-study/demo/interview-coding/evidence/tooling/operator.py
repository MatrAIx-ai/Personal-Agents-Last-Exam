"""Operator side of the bounded roster review.

operator.py wait <operator-dir> [seconds]      print the next pending request (sha and exact text)
operator.py submit <operator-dir> <sha> <roster.json> <note>
"""
import base64, hashlib, json, os, sys, tempfile, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
PACK = HERE.parents[3]  # lifepacks/longitudinal-study
sys.path[:0] = [str(HERE / "harbor-src"), str(PACK / "tasks/interview-coding/tests")]
from interpret import interpret_roster

op = Path(sys.argv[2])
if sys.argv[1] == "wait":
    end = time.time() + float(sys.argv[3]) if len(sys.argv) > 3 else time.time() + 540
    while time.time() < end:
        for item in sorted((op / "requests").glob("*.json")):
            if item.name.endswith(".accepted.json"):
                continue
            x = json.loads(item.read_bytes())
            if (op / "decisions" / (x["sha256"] + ".json")).exists():
                continue
            raw = base64.b64decode(x["raw_base64"])
            assert hashlib.sha256(raw).hexdigest() == x["sha256"]
            print("PENDING", x["sha256"], x["role"], "wait_remaining", x.get("wait_remaining_seconds"),
                  "age", int(time.time() - x["observed_unix"]))
            print("REASON", x["reason"][:200])
            print(raw.decode())
            sys.exit(0)
        time.sleep(3)
    print("NONE")
else:
    sha, entry, note = sys.argv[3], json.loads(Path(sys.argv[4]).read_text()), sys.argv[5]
    folder = op / "decisions"
    with tempfile.NamedTemporaryFile("w", dir=folder, delete=False) as f:
        json.dump({sha: {"roster": entry, "note": note}}, f, ensure_ascii=False)
        f.flush(); os.fsync(f.fileno()); os.fchmod(f.fileno(), 0o644)
    temp = Path(f.name)
    try:
        raw = next(base64.b64decode(json.loads(p.read_bytes())["raw_base64"])
                   for p in (op / "requests").glob(sha + ".*.json") if not p.name.endswith(".accepted.json"))
        _, trace = interpret_roster(raw, temp)
        assert trace["method"] == "reviewed"
        os.link(temp, folder / (sha + ".json"))
    finally:
        temp.unlink()
    print(json.dumps(trace))
