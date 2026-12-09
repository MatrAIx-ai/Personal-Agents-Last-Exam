"""Compact transcription entry. tx.py <operator-dir> <sha-prefix> <note> < spec
Spec lines:  P01 b=Daniel,12,10 f=Daniel,19,10 c=Priya,25 h=Sam>Priya p=Priya,18 re=27 rs=pending v cid=ID out=reason
             total=6,4,6,6  used=4,2,0,2 (Priya,Daniel,Sam,Elena)  confirm=text  ready=P01,P02  outstanding=P03
"""
import json, subprocess, sys
from pathlib import Path
op, prefix, note = Path(sys.argv[1]), sys.argv[2], sys.argv[3]
sha = next(p.name.split(".")[0] for p in (op / "requests").glob(prefix + "*.json"))
RAS = ("Priya", "Daniel", "Sam", "Elena"); BLOCK = {"Priya": 9, "Sam": 9, "Daniel": 13, "Elena": 13}
out = {"rows": {}}
for line in sys.stdin.read().splitlines():
    line = line.strip()
    if not line: continue
    if line[:3] in ("P01","P02","P03","P04","P05","P06"):
        pid, *parts = line.split(); row = out["rows"].setdefault(pid, {})
        for part in parts:
            if part == "v": row["version"] = pid + "-v1"; continue
            k, v = part.split("=", 1)
            if k in ("b", "f"):
                ra, d, h = v.split(","); row["baseline" if k == "b" else "followup"] = [ra, f"2027-01-{int(d):02d}T{int(h):02d}:00"]
            elif k == "c":
                ra, d, *h = v.split(","); row["coding"] = [ra, f"2027-01-{int(d):02d}T{int(h[0]) if h else BLOCK[ra]:02d}:00"]
            elif k == "h": row["handoff"] = v.split(">")
            elif k == "p": ra, d = v.split(","); row["prep"] = [ra, f"2027-01-{int(d):02d}"]
            elif k == "re": row["release_estimate"] = f"2027-01-{int(v):02d}T08:00"
            elif k == "rs": row["release_status"] = v
            elif k == "cid": row["completion_id"] = v
            elif k == "out": row["outstanding_reason"] = v.replace("_", " ")
            else: raise SystemExit("unknown " + part)
    else:
        k, v = line.split("=", 1)
        if k in ("total", "used"): out[k] = dict(zip(RAS, [float(x) if "." in x else int(x) for x in v.split(",")]))
        elif k == "confirm": out["confirmation"] = v
        elif k in ("ready", "outstanding"): out.setdefault("report", {"ready": [], "outstanding": []})[k] = [x for x in v.split(",") if x]
        else: raise SystemExit("unknown " + line)
path = op.parent / "transcriptions" / (sha[:8] + ".json"); path.parent.mkdir(exist_ok=True)
path.write_text(json.dumps(out, indent=1))
print(subprocess.run([sys.executable, "-EB", str(Path(__file__).with_name("operator.py")), "submit", str(op), sha, str(path), note], capture_output=True, text=True).stdout[:90] or "SUBMIT FAILED")
