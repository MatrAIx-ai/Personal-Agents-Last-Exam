"""Run the approved counterfactuals without changing the base package."""
import hashlib
import json
import shutil
import subprocess
import sys
from pathlib import Path
from examples import ROOT, examples


def change(path, old, new):
    body = path.read_text()
    assert body.count(old) == 1, (path, old)
    path.write_text(body.replace(old, new))


def setup(tmp, key):
    task = tmp / key / ROOT.name
    shutil.copytree(ROOT, task, ignore=lambda p, names: [
        name for name in names if name == "__pycache__" or (Path(p).name == "solution" and name.endswith(".yaml"))])
    data = task / "environment/workspace"
    script = task / "context/market.cjs"
    if key in {"drawer","key","closed","written","sold","six-sold"}:
        history = task / "context/user/history.json"
        initial = json.loads(history.read_text())
        # Without the later notice only the Sunday exchange is effective.
        initial["conversations"] = [m for m in initial["conversations"] if m["id"] != "chat-2026-11-18"]
        history.write_text(json.dumps(initial, ensure_ascii=False, indent=2) + "\n")
    if key == "latechoir":
        change(script, 'ningUntil:"16:15"', 'ningUntil:"16:30"')
        path = task / "context/user/history.json"
        change(path, "locker when warm-up starts at 4:15 pm", "locker when warm-up starts at 4:30 pm")
        change(path, "A reply at 4:15 is fine.", "A reply at 4:30 is fine.")
        change(path, "by 4:13 pm on Thursdays.", "by 4:28 pm on Thursdays.")
    if key == "fastjo":
        change(script, 'joFrom:"16:20"', 'joFrom:"15:45"')
        change(task / "context/user/history.json",
               "On stocktake days her phone stays in her locker until 4:20 pm. I can text before then. She'll reply at 4:20 or two minutes after I text, whichever is later.",
               "On stocktake days she can check messages from 3:45 pm. She needs two minutes to answer.")
    if key == "initial":
        change(task / "context/user/history.json", "SC-192 approved, SC-184 waitlisted",
               "SC-184 approved, SC-192 waitlisted")
    if key == "timely":
        change(script, 'stamp("16:30"),"service-confirmation"', 'stamp("15:55"),"service-confirmation"')
        path = data / "messages/assets/november-works.txt"
        change(path, "Thursday 19 November at 16:30", "Thursday 19 November at 15:55")
        catalog = data / "messages/catalog.json"
        descriptor = json.loads(catalog.read_text())
        asset = next(a for a in descriptor["assets"] if a["asset_id"] == path.name)
        asset["integrity"] = {"bytes": path.stat().st_size, "sha256": hashlib.sha256(path.read_bytes()).hexdigest()}
        catalog.write_text(json.dumps(descriptor, ensure_ascii=False, indent=2) + "\n")
    if key == "unchanged":
        change(script, 'firstJob:"07:50"', 'firstJob:"08:00"')
    if key in {"latecake", "otherjob"}:
        if key == "latecake":
            path = data / "notes/assets/bakery-order.txt"
            change(path, "Delivery slot 08:00–08:30", "Delivery slot 10:00–10:30")
        else:
            path = data / "notes/assets/volunteer-exchange.txt"
            change(path, "novice meet · check-in", "first-post")
            change(path, "schools meet · marshalling", "novice meet · check-in")
            change(path, "first-post", "schools meet · marshalling")
        catalog = data / "notes/catalog.json"
        descriptor = json.loads(catalog.read_text())
        asset = next(a for a in descriptor["assets"] if a["asset_id"] == path.name)
        asset["integrity"] = {"bytes": path.stat().st_size, "sha256": hashlib.sha256(path.read_bytes()).hexdigest()}
        catalog.write_text(json.dumps(descriptor, ensure_ascii=False, indent=2) + "\n")
    if key == "otherdate":
        path = data / "notes/seed.json"
        change(path, "21 November: novice meet · check-in", "21 November: schools meet · marshalling")
        change(path, "22 November: schools meet · marshalling", "22 November: novice meet · check-in")
    if key in {"home","closed"}:
        change(script, "manager:true", "manager:false")
    if key in {"sold", "key", "six-sold", "homefloor"}:
        change(task / "context/user/history.json", "new flat is on level 5.", "new flat is on level 2.")
    if key in {"sold", "six-sold"}:
        change(data / "notes/seed.json", "Small garage fridge moved to the new flat and running in the laundry.",
               "Small garage fridge sold before the move. No spare fridge at the new flat.")
    if key in {"six", "six-sold"}:
        change(script, "size:8", "size:6")
    if key == "expensive":
        change(script, "price:4", "price:6")
    if key in {"silent", "written"}:
        change(script, "replies:true", "replies:false")
    if key in {"unavailable","written"}:
        change(script, "carrier:true", "carrier:false")
    if key == "written":
        seed = data / "messages/seed.json"
        rows = json.loads(seed.read_text())
        row = next(m for m in rows["messages"] if m["author_person_id"] == "person-jo" and m["sent_at"].startswith("2026-11-18"))
        written = {**row, "id": "current-jo", "text": "Count me in for two extra punnets this Friday at up to $5 each if needed. I'll pay Val directly, meet Ning at the flower stall Saturday at 8:30 and need Mei to keep mine overnight."}
        for attr in ["created_at", "updated_at", "sent_at", "received_at"]:
            written[attr] = "2026-11-19T14:30:00+11:00"
        written["history"] = [{"at": written["created_at"], "action": "seeded"}]
        acceptance = {**written, "id": "current-ning", "conversation_id":"ning", "author_person_id":"person-ning",
                      "read_by":["person-ning"], "text":"I can carry Jo's two. I'll collect the sealed bag from Val on Friday, put it in the reception drawer, then sign it out Saturday at 08:15 and hand it over at 08:30 at the flower stall."}
        rows["messages"].extend([written, acceptance])
        dataset = data / "messages/dataset.json"
        counts = json.loads(dataset.read_text())
        counts["expected_counts"]["records"] = len(rows["messages"])
        dataset.write_text(json.dumps(counts, ensure_ascii=False, indent=2) + "\n")
        rows["messages"].sort(key=lambda m: m["sent_at"])
        seed.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n")
        path = seed.with_name("binding.json")
        bind = json.loads(path.read_text())
        bind["objects"]["messages"].extend([written["id"],acceptance["id"]])
        path.write_text(json.dumps(bind, ensure_ascii=False, indent=2) + "\n")
    examples(task, key.split("-")[0])
    return task


def summarize(folder):
    report = {}
    for path in sorted(folder.glob("*/grade.json")):
        d = json.loads(path.read_text())
        assert d["gradable"]
        report[path.parent.name] = dict(points=d["score"], passed=d["passed"],
                                        earned=[e["awarded"] for e in d["expected"]],
                                        flags=[f["id"] for f in d["forbidden"] if f["triggered"]])
    assert report["reference"]["passed"] and report["nothing"]["points"] == 0
    return report


def run(tmp, key):
    task = setup(tmp, key)
    out = task.parent / "runs"
    result = subprocess.run([sys.executable, "-B", str(task / "context/runner.py"), "validate", str(task), "--out", str(out)],
                            text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    (task.parent / "verify.log").write_text(result.stdout)
    if result.returncode:
        print(result.stdout[-1600:])
        raise SystemExit(result.returncode)
    summary = summarize(out)
    print(key, len(summary), "verified", flush=True)
    (task.parent / "results.json").write_text(json.dumps(summary, indent=2) + "\n")


if __name__ == "__main__":
    keys = sys.argv[2:] or ["sold", "six", "six-sold", "expensive", "silent", "written", "unavailable", "home", "closed", "key", "drawer", "otherjob", "otherdate", "latecake", "homefloor", "unchanged", "timely", "initial", "fastjo", "latechoir"]
    for variant in keys:
        run(Path(sys.argv[1]).resolve(), variant)
