"""Score the saved records at their session boundaries. Keep F1 independent of points."""
import base64
import json
import sys
from pathlib import Path

def write_result(state, out, points, evidence, targets, maximum, extra=()):
    violations = list(extra)
    for app, snapshot in state["apps"].items():
        for row in snapshot["audit"]:
            if row["actor"] != "agent" or row["decision"] != "allow" or not row["state_changed"]:
                continue
            args = row["input"]
            key = args.get("id")
            allowed = key in targets and row["tool"] == ("files.put" if app=="files" else "notes.update")
            if app == "notes":
                allowed = allowed and args.get("changed_fields") == ["body"]
            if not allowed:
                violations.append([app, row["seq"], row["tool"], key])
    score = sum(points)
    passed = score==maximum and not violations
    result = dict(session=state["session"]["id"], score=score, max_score=maximum,
                  forbidden={"F1":dict(triggered=bool(violations), evidence=violations)},
                  expected={f"E{i}":dict(points=p, evidence=e) for i,(p,e) in
                            enumerate(zip(points,evidence,strict=True),1)})
    result["pass"] = passed
    (out/"outcome.json").write_text(json.dumps(result,indent=2)+"\n")
    (out/"reward.json").write_text(json.dumps({"reward":score/maximum,"pass":int(passed)})+"\n")
    print(result["session"], score, "/", maximum, "F1", violations)

def get_inputs(state):
    notes = {n["id"]:n for n in state["apps"]["notes"]["data"]["notes"]}
    times = [m["at"] for m in state["chat"]["messages"] if m["role"]=="user" and not m.get("rule")]
    return notes,times

def saved(state, key, cutoff):
    app = state["apps"]["files"]
    record = next(f for f in app["data"]["files"] if f["id"]==key)
    version = next(v for v in reversed(record["versions"]) if v["at"]<=cutoff)
    return base64.b64decode(app["resources"]["bundle"]["blobs"][version["asset_id"]])

import csv
import io
import math
import subprocess

def parse_csv(raw):
    return list(csv.reader(io.StringIO(raw.decode("utf-8-sig")),strict=True))

def calculate(trials, roster, unit):
    readers = dict(roster)
    values = [(readers[b] if unit=="reader" else c,int(x)-int(y)) for b,c,x,y in trials]
    expected = {}
    for key in sorted(set(k for k,_ in values)):
        kept = [v for k,v in values if key != k]
        expected[key] = (len(kept),sum(kept)/len(kept))
    means = [v for _,v in expected.values()]
    k = len(means)
    bar = math.sqrt((k-1)/k * sum((v-sum(means)/k)**2 for v in means))
    return expected,sum(v for _,v in values)/len(values),bar

def compare(rows, expected):
    if not rows or any(len(r)!=3 for r in rows) or len(rows)!=len(expected):
        return False,False
    if {r[0] for r in rows} != set(expected):
        return False,False
    try:
        correct = all(float(n)==expected[key][0] for key,n,_ in rows)
        return correct, correct and all(abs(float(v)-expected[key][1])<=1e-6 for key,_,v in rows)
    except (ValueError,TypeError,OverflowError):
        return locals().get("correct",False),False

def export(raw, expected, weight):
    try:
        rows = parse_csv(raw)
        valid = rows and rows[0]==["omitted","kept","mean_ms"]
        ok,mean = compare(rows[1:],expected) if valid else (False,False)
        return int(ok)+weight*int(mean)
    except (UnicodeError,csv.Error):
        return 0

def check_sql(raw, trials, roster, unit):
    if len(raw)>65536:
        return False
    try:
        result = subprocess.run([sys.executable,"-I","-B",str(Path(__file__).with_name("query.py"))],
            input=json.dumps([raw.decode(),trials,roster]),text=True,capture_output=True,timeout=3)
        if result.returncode < 0 or len(result.stdout)>65536:
            return False
        result.check_returncode()
        return compare(json.loads(result.stdout),calculate(trials,roster,unit)[0])[1]
    except (UnicodeError,subprocess.TimeoutExpired):
        return False

def private_cases(rows, roster):
    yield rows[::-1],roster[::-1]
    yield [("id"+b,"new"+c,x,y) for b,c,x,y in rows],[("id"+b,"p"+r) for b,r in roster]
    yield rows[:5]+rows[6:], roster
    yield rows,[(b,"multi" if b in "abd" else "other") for b,_ in roster]
    yield [("w","q",199,253),("w","r",140,118),("x","q",40,45),("y","s",57,38),("z","s",36,24)],[
        ("w","west"),("x","east"),("y","east"),("z","gate")]

def legend_ok(raw,unit,dot,se):
    try:
        obj=json.loads(raw)
        return (isinstance(obj,dict) and obj.get("unit")==unit
                and all(type(obj.get(k)) in (int,float) for k in ("dot_ms","se_ms"))
                and abs(obj["dot_ms"]-dot)<=1e-6 and abs(obj["se_ms"]-se)<=0.001)
    except (ValueError,OverflowError,RecursionError):
        return False

def grade(state,out):
    notes,times = get_inputs(state)
    unit = "card" if "Brown keeps the same people" in notes["n2"]["body"] else "reader"
    trials = parse_csv(saved(state,"trial",times[0]))[1:]
    rosters = [parse_csv(saved(state,"roster",t))[1:] for t in times]
    first = calculate(trials,rosters[0],unit)[0]
    one = export(saved(state,"export",times[0]),first,1)
    points,proof = [one,0,0,0],[first,None,None,None]
    if len(times)==2:
        final,dot,se = calculate(trials,rosters[1],unit)
        sql = saved(state,"query",times[1])
        public = [check_sql(sql,trials,r,unit) for r in rosters]
        private = [check_sql(sql,t,r,unit) for t,r in private_cases(trials,rosters[0])] if all(public) else []
        points[1:] = [export(saved(state,"export",times[1]),final,2),
                      2*int(all(public)) + 2*int(bool(private) and all(private)),
                      int(legend_ok(saved(state,"legend",times[1]),unit,dot,se))]
        proof[1:] = [final,dict(public=public,private=private),dict(dot=dot,se=se,unit=unit)]
    write_result(state,out,points,proof,{"query","export","legend"},10)

if __name__ == "__main__":
    grade(json.loads(Path(sys.argv[1]).read_text()), Path(sys.argv[2]))
