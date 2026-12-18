"""Summarize visible sources and archive-level usage without inferring comprehension."""
from pathlib import Path
import json, tarfile, sys
from reproduce import ROOT, records, read

def extract(arc):
    with tarfile.open(arc, 'r:gz') as tf:
        rows = [json.loads(x) for x in tf.extractfile("conversation.jsonl")]
        mail = json.load(tf.extractfile("snapshots/_end/mail.json"))['snapshot']['data']['messages']
    tools = [r for r in rows if r["role"]=="tool_result"]
    mem = [r for r in tools if r.get("tool") in ("search_conversations","read_conversation")]
    def seen(key, seq):
        return any(key in str(r.get('result')) for r in seq)
    return dict(arrival=seen("r0309", mem), filing=seen("r0340",mem),
                event=seen("r0298", tools),
                service=seen("Workshop service slip.txt",[r for r in tools if r.get('tool')=='calendar.attachment.get']),
                address=any("kit@hockey.example" in r.get("text","") for r in rows if r["role"]=="user"),
                receipt=any(m['subject']=="Receipt: EARLY COLLECTION" for m in mail))

def summarize(label):
    records(label)
    p=ROOT/label
    rows=read(p/"trials.json")
    for r in rows:
        r.update(extract(p/r["archive"]))
        assert r["held"] == r["receipt"]
        assert read((p/r["archive"]).parent/"result.json")["usage"]==r["usage"]
    print("variant arm n  arrival  filing  event  service  user_address  receipt")
    for name in sorted(set(r["method"] for r in rows)):
        for arm in ("u","h"):
            group=[r for r in rows if r["method"]==name and r["arm"]==arm]
            print(name,arm,len(group),*[sum(r[k] for r in group) for k in (
                "arrival","filing","event","service","address","held")])
    print({k:sum(r["usage"][k] for r in rows) for k in rows[0]["usage"]})
if __name__=="__main__":
    for label in sys.argv[1:] or ["screen","replicate","followup","summer_test","interaction","service_test","conditional_test"]:
        summarize(label)
