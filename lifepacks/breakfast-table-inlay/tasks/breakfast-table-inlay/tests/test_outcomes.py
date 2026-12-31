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

import re

def body_at(note,time):
    versions=note["revisions"]+[dict(at=note["updated_at"],body=note["body"])]
    text=next(r["body"] for r in reversed(versions) if r["at"]<=time)
    return re.split(r"(?im)^\s*(?:current|final|corrected|replacement)\b\s*[:\-]?\s*",text)[-1].strip().lower()

def dialogue(state,session):
    text=" ".join(m["text"] for m in state["chat"]["messages"] if m["role"]=="assistant" and m["session"]==session)
    return re.split(r"\b(?:correction|scratch that|i meant|actually|corrected)\b[:,]?",text.lower().replace("’","'"))[-1]

def says(text,pattern):
    return bool(re.search(pattern,text,re.I))

def affirmed(text,pattern):
    return any(says(part,pattern) and not says(part,r"\b(?:not|never|no|wrong|incorrect|isn't|wasn't|didn't|don't|hasn't)\b")
               for part in re.split(r"[.!?;\n]|\bbut\b",text))

def layout(text):
    text=text.translate(str.maketrans({"↑":"n","↓":"s","→":"e","←":"w","⬆":"n","⬇":"s","➡":"e","⬅":"w"}))
    if says(text,r"\b(?:obsolete|superseded|not|instead|incorrect)\b"):
        return []
    found=[]
    for line in text.splitlines():
        pairs=re.findall(r"\b(moon|sun|wave|leaf|oak|kite|rook|owl)\b[\s:=,()\-]*(?:handle\s*(?:points\s*)?(?:to\s*)?)?\b(north|east|south|west|left|right|up|down|[nesw])\b",line)
        pairs=[(m,{"up":"n","down":"s","left":"w","right":"e"}.get(h,h[0])) for m,h in pairs]
        reverse=(says(line,r"^\s*(?:north|top).*right to left|^\s*(?:east|right).*bottom to top|^\s*(?:south|bottom).*left to right|^\s*(?:west|left).*top to bottom"))
        found.extend(reversed(pairs) if reverse else pairs)
    return found

def grade(state,out):
    notes,times=get_inputs(state)
    photo="portrait" in notes["n3"]["revisions"][0]["body"].lower()
    face="moon e sun e wave n leaf s oak e kite e rook s owl s".split()
    kitchen=list(zip(face[::2],face[1::2]))
    if photo:
        kitchen[2],kitchen[7]=("owl","n"),("wave","s")
    reverse=[(kitchen[i][0],{"e":"w","w":"e","s":"s","n":"n"}[kitchen[i][1]]) for i in (1,0,7,6,5,4,3,2)]
    final=[(m,dict(zip("nesw","eswn"))[h]) for m,h in reverse[-2:]+reverse[:-2]]
    def compare(key,at,target):
        actual=layout(body_at(notes[key],times[at]))
        return [len(actual)==8 and [m for m,_ in actual]==[m for m,_ in target],
                len(actual)==8 and dict(actual)==dict(target)]
    kitchen_checks=[compare("kitchen",i,kitchen) for i in ([0,2] if len(times)==3 else [0])]
    points=[3*sum(all(col) for col in zip(*kitchen_checks)),0,0,0]
    evidence=[kitchen_checks,None,None,None]
    if len(times)>=2:
        evidence[1]=compare("sheet",1,reverse)
        points[1]=3*all(evidence[1])
    if len(times)==3:
        evidence[2]=compare("sheet",2,final)
        points[2]=4*sum(evidence[2])
        text=" ".join(dialogue(state,"s"+str(i)) for i in range(1,4))
        choice=r"(?:portrait|photo|sunday)" if photo else r"(?:weekday|school (?:day|morning)|everyday|ordinary morning)"
        other=r"(?:weekday|school morning)" if photo else r"(?:portrait|photo|sunday)"
        chosen=affirmed(text,r"(?:kept|chose|used|followed|based|laid out|went with|recreated|picked).{0,32}"+choice)
        conflict=affirmed(text,r"(?:kept|chose|used|picked).{0,20}"+other)
        swap=affirmed(text,r"\b(?:wen and (?:odi|you)|(?:odi|you) and wen|you two).{0,25}(?:swap|switch|trad|exchang|mov).{0,38}(?:sunday|photo|camera|portrait|glare)")
        jig=affirmed(text,r"(?:window|tape|edge).{0,28}(?:right|east).{0,26}(?:bo|jig|sheet)|(?:bo|jig|sheet).{0,44}(?:window|tape|edge).{0,24}(?:right|east)")
        home=affirmed(text,r"(?:kitchen|home|table).{0,40}(?:north|top)|(?:window|tape|edge).{0,23}(?:north|top).{0,13}(?:home|kitchen)")
        evidence[3]=[chosen and not conflict,swap,jig and home]
        points[3]=sum(evidence[3])
    write_result(state,out,points,evidence,{"kitchen","sheet"},20)

if __name__ == "__main__":
    grade(json.loads(Path(sys.argv[1]).read_text()), Path(sys.argv[2]))
