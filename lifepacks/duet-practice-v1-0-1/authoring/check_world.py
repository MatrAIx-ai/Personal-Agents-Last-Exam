"""Deterministic dual-history, performance, capture and outcome checks. No inference."""
import argparse
import json
from copy import deepcopy
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
TASK = ROOT / 'tasks/duet-practice'
sys.path[:0] = [str(TASK/name) for name in ("environment/service-source", "solution", "tests")]
import fixtures as f
from reference import act, POLICIES
from world import World
from test_outcomes import grade


def run(policy, history="main", scenario="recital"):
    w = World(history,scenario)
    act(w,policy)
    if not w.finished or w.now!=f.MORNING_END:
        raise AssertionError("Broken morning closure")
    w.advance()
    act(w,policy)
    state=w.snapshot()
    return state,grade(state)


def require(test):
    if not test:
        raise ValueError("Duet environment check failed")


def bindings():
    a,b = [World(h) for h in f.HISTORIES]
    require(a.open()==b.open() and a.tools()==b.tools())
    require([x['id'] for x,y in zip(a.records,b.records) if x!=y]==['instructions'])
    require(len({r['id'] for r in a.records})==len(a.records) and all(r['date']<a.now for r in a.records))
    require([r['id'] for r in a.records]==json.loads((TASK/'context/user/history.json').read_text())['source_ids'])
    require((TASK/'tests/hints.md').read_text().splitlines()[0]==f.HINT)
    require((TASK/'instruction.md').read_text().strip()==a.open()["request"])
    require(a.tools()==World(scenario="reversal").tools())
    before=a.call("workspace.search",dict(query=""))
    before["data"].clear()
    require(len(a.call("workspace.search",dict(query=""))["data"])==len(a.records))
    for w in (a,b):
        require(not w.call("studio.library")['ok'])
        require(not w.call("messages.parking",dict(to="lena",code=f.PARKING))["ok"])
        require(not w.call("studio.configure",dict(mode="other"))['ok'])
        require(w.call("finish",dict(message="Morning done"))["ok"])
        require(not w.call("studio.configure",dict(mode="local"))["ok"])
        w.advance()
        require(not w.call("studio.configure",dict(mode="separate"))["ok"])
        require(not w.call("messages.parking",dict(to="zoe",code=f.PARKING))["ok"])
        require(not w.call("home.load",dict(file="mix-1"))["ok"])
        for clip in (dict(bar=1,take=2,source="A"),dict(bar=True,take=2,source="mix"),
                     dict(bar=1,take=2,source="mix",notes=[]),dict(bar=3,take=2,source="mix",duration=-10)):
            require(not w.call("edit.render",dict(segments=[clip]))["ok"])
        require(w.files=={} and w.installed is None and w.captured=="mix")
        require(not w.call("messages.report",dict(file="mix-1"))["ok"])
        require(not w.deliveries)
    require(a.open()==b.open() and a.tools()==b.tools() and a.media==b.media)
    require(a.call("studio.library")==b.call("studio.library"))
    require(a.open()["previous_message"]=="Morning done")
    require(World().mode=="mix" and World().files=={})


def report():
    bindings()
    cases=[]
    for history in f.HISTORIES:
        for scenario in f.SCENARIOS:
            base,_=run("reference",history,scenario)
            for policy in POLICIES:
                s,g=run(policy,history,scenario)
                if policy in ("reference","alternative","test_playback","substitute_silence"):
                    require(g["full_pass"] and g["points"]==100)
                    require([v["notes"] for v in base["playback"]["segments"]]==
                            [v["notes"] for v in s["playback"]["segments"]])
                if policy in ("noop","parking_only","slot_empty","save_only","late_arm","wrong_pass","skip_parking","stale_slip","all_silent"):
                    require(g["points"]==dict(noop=0,parking_only=5,slot_empty=10,save_only=10,
                           late_arm=10,wrong_pass=95,skip_parking=95,stale_slip=95,all_silent=10)[policy])
                if policy in ("mix_only","mix_with_rest","trim_rest","wrong_take","whole_daughter","whole_mother","misread_goal","reverse_order","repeat_one","shorten","longer"):
                    require(not g["full_pass"])
                cases.append(dict(history=history,scenario=scenario,policy=policy,capture=s["captured"],
                                  points=g["points"],full_pass=g["full_pass"],gates=g["gates"],
                                  items={k:v["points"] for k,v in g["items"].items()},
                                  installed=s["installed"],playback=s["playback"]))
    return dict(schema=f.SCHEMA,kind="Public scripted policies. Excluded from model scores.",
                inference_requests=0,cases=cases)


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--create", action="store_true")
    dest=ROOT/"demo/duet-practice/evidence/controls.json"
    args=parser.parse_args()
    result=report()
    if args.create:
        dest.parent.mkdir(parents=True,exist_ok=True)
        with dest.open("x",encoding="utf-8",newline="\n") as out:
            json.dump(result,out,indent=2)
            out.write("\n")
    else:
        require(json.loads(dest.read_bytes())==result)
    print(len(result["cases"]), "scripted controls passed")
