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

import io
import warnings
from PIL import Image, UnidentifiedImageError

SIZE=(128,80)
SHEET={(x,y) for x in range(128) for y in range(80)}
def decode(raw):
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(io.BytesIO(raw),formats=["PNG"]) as im:
                if im.size!=SIZE or im.mode!="L" or im.n_frames!=1 or "transparency" in im.info:
                    return None
                im.verify()
            with Image.open(io.BytesIO(raw),formats=["PNG"]) as im:
                if any(c not in (0,255) for _,c in im.getcolors()):
                    return None
                return {p for p in SHEET if im.getpixel(p)==0}
    except (OSError,ValueError,SyntaxError,IndexError,Image.DecompressionBombError,Image.DecompressionBombWarning):
        return None

def grade(state,out):
    notes,times=get_inputs(state)
    docket=notes["n3"]["attachments"][0]
    raw=state["apps"]["notes"]["resources"]["bundle"]["blobs"][docket]
    rows=[line.split() for line in base64.b64decode(raw).decode().splitlines()]
    cut,=[row[2] for row in rows if row and row[0]=="K"]
    grain,=[row[1] for row in rows if row and row[0]==cut]
    shop=grain=="long" or "marked shell" in notes["n1"]["body"]
    def ink(key,time):
        return decode(saved(state,key,time))
    building,title=(ink(k,times[0]) for k in ("building","title"))
    panes=[ink("pane"+str(n),times[0]) for n in range(1,7)]
    assert len(set.union(*panes))==720 and set.union(*panes)<=building and not title & building
    pairs=[panes[i]|panes[i+1] for i in (0,2,4)]
    outside=SHEET-set.union(*panes)
    points=[0,0,0,0]
    details=[None,None,None,None]
    for index,time in enumerate(times):
        selection=(2,3,6) if shop else ((1,3,5) if index else (1,4,5))
        lights=set.union(*(panes[k-1] for k in selection))
        holes={(x,y) for x,y in lights if {(x+1,y),(x-1,y),(x,y+1),(x,y-1)}<=lights}
        assert len(lights)==360 and len(holes)==240
        expected_a,expected_b=title|lights,building-holes
        a,b=ink("amber",time),ink("blue",time)
        if index==0:
            details[0]=[a==expected_a,b==expected_b]
            points[0]=sum(details[0])
        else:
            printed={(x+2,y+1) for x,y in b} if b is not None else None
            details[1]=[a is not None and (a & area)==(expected_a & area) for area in pairs]
            details[2]=[printed is not None and (printed & area)==(expected_b & area) for area in pairs]
            details[3]=[a is not None and (a & outside)==(expected_a & outside),
                        printed is not None and printed<=SHEET and (printed & outside)==(expected_b & outside)]
            points[1:]=[sum(row) for row in details[1:]]
            b=printed
        if a is not None and b is not None:
            proof=Image.new("RGB",SIZE,"white")
            for p in SHEET & (a|b):
                proof.putpixel(p,(49,116,107) if p in a and p in b else (243,170,60) if p in a else (44,74,136))
            proof.save(out/f"proof-s{index+1}.png")
    write_result(state,out,points,details,{"amber","blue"},10)

if __name__ == "__main__":
    grade(json.loads(Path(sys.argv[1]).read_text()), Path(sys.argv[2]))
