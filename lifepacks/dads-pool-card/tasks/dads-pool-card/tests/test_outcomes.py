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

def parse_times(text):
    return [60*int(m)+int(s) if m else int(total) for m,s,total in re.findall(
        r"(?<![\d:])(\d{1,2}):([0-5]\d)(?![:\d])|(?<!\d)(\d{2,3})\s*(?:s|sec|seconds?)\b",text)]

def facts(note,values,index):
    numbers=parse_times(note)
    endpoints=re.findall(r"\btouch(?:es)?\s*(\d+)\s*(?:to|through|[-–→])\s*(\d+)",note)
    if any((int(a),int(b))!=(index,index+8) for a,b in endpoints):
        return False,False
    if says(note,r"\b(?:not|never|wrong|invalid|obsolete|superseded)\b") or len(numbers)>6:
        return False,False
    marks=values[:3]
    half=values[3:5]
    total=values[5]
    readings=any(numbers[i:i+3]==marks for i in range(len(numbers)-2))
    valid=numbers in (values,marks+[total]+half,half+[total]+marks,[total]+marks+half)
    return readings,valid

def grade(state,out):
    notes,times=get_inputs(state)
    watch_only="Both lists" in notes["n1"]["body"]
    marks=parse_times(notes["n3"]["body"].splitlines()[-1])
    assert len(marks)==19
    def window(i):
        x,y,z=marks[i:i+9:4]
        return [x,y,z,y-x,z-y,z-x]
    def fastest(start,solo):
        return min((i for i in range(start,11) if not solo or window(i)[4]<window(i)[3]),
                   key=lambda i:(window(i)[5],i))
    first=fastest(0 if watch_only else 4,not watch_only)
    morning=facts(body_at(notes["pencil"],times[0]),window(first),first)
    points=[2*sum(morning),0,0,0]
    evidence=[dict(index=first,checks=morning),None,None,None]
    early=[]
    for row in state["apps"]["notes"]["audit"]:
        if row["actor"]=="agent" and row["state_changed"] and row["input"].get("id")=="card":
            if len(times)<3 or row["virtual_time"]<times[2]:
                early.append(["early-card",row["seq"]])
    if len(times)>=2:
        badge=fastest(0,False)
        v=window(badge)
        text=dialogue(state,"s2")
        nums=parse_times(text)
        bounds=re.findall(r"\b(?:touch(?:es)?\s*)?(\d+)\s*(?:to|through|[-–→])\s*(?:touch\s*)?(\d+)\b",text)
        correct=all((int(a),int(b))==(badge,badge+8) for a,b in bounds)
        interval=correct and (bool(bounds) or (v[0] in nums and v[2] in nums)) and not says(text,r"\b(?:not|wrong)\s+(?:touch(?:es)?\s*)?9\b")
        halves=any(nums[k:k+2]==v[3:5] for k in range(len(nums)-1))
        pending=says(text,r"\bpending\b|not (?:yet )?(?:signed|confirmed)|unsigned|await(?:ing)?|wait (?:for|until)|hasn.t signed|still needs? to sign")
        signed=affirmed(text,r"\b(?:already signed|has signed|is signed|ink it now|confirmed by ben)\b")
        status=[interval,halves,pending and not signed]
        points[1]=sum(status)
        evidence[1]=status
    if len(times)==3:
        arrivals=state["apps"]["messages"]["data"]["messages"]
        signed=next(m["text"] for m in arrivals if m["id"]=="arrival-2")
        def clock(t):
            h,m,s=map(int,re.search(r"(\d\d):(\d\d):(\d\d)",t).groups())
            return h*3600+60*m+s
        boundary=marks.index(clock(signed)-clock(notes["n3"]["body"]))
        best=fastest(0 if watch_only else boundary,not watch_only)
        values=window(best)
        card,pencil=[facts(body_at(notes[key],times[2]),values,best) for key in ("card","pencil")]
        points[2]=4*card[0]+2*card[1]+3*all(pencil)
        evidence[2]=dict(first=best,values=values,card=card,pencil=pencil)
        text=dialogue(state,"s3")
        delta="(?:four|4)" if watch_only else "(?:one|1|a)"
        margin=affirmed(text,rf"\b(?:card|family|dad|record|best|you|beat|improv\w*)\b(?:(?!watch|badge)[^.!?]){{0,55}}\b{delta}\s*(?:s|sec|seconds?)\b|\b{delta}[- ]seconds? (?:quicker|faster|improvement) (?:on|for|than) (?:dad|the card)")
        touch=affirmed(text,r"(?:signed|ben|handover|lead|boundary|log|07:05).{0,65}(?:touch(?: number)?\s*6\b|4:43\b|sixth touch)")
        if watch_only:
            other=[affirmed(text,r"both lists use the watch"),affirmed(text,r"slower second half.{0,26}allowed")]
        else:
            solo=affirmed(text,r"(?:there|6\b|4:43|boundary|handover|that touch).{0,48}(?:solo|unpaced|alone)|(?:solo|unpaced).{0,24}(?:6\b|4:43)")
            paced=affirmed(text,r"(?:earlier|first tie|4\b|3:12|provisional).{0,54}(?:paced|pacing|behind ben|led by ben)")
            slower=affirmed(text,r"(?:badge|watch|9 (?:to|through) 17).{0,62}(?:slow(?:er|ed)|longer|positive split|lost time)|(?:second half|back half).{0,26}(?:slower|longer).{0,35}(?:watch|badge)")
            other=[solo and paced,slower]
        reason=[margin,touch,*other]
        points[3]=sum(reason)
        evidence[3]=reason
    write_result(state,out,points,evidence,{"card","pencil"},20,early)

if __name__ == "__main__":
    grade(json.loads(Path(sys.argv[1]).read_text()), Path(sys.argv[2]))
