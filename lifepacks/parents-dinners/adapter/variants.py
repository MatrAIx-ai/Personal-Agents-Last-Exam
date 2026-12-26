"""Run intervention tests on isolated copies of the task, including real App writes."""
import argparse
import hashlib
import json
import shutil
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from examples import BEN, DAD, DOUBLE, MISS, MUM, PENDING, PLAN, T, say, script, send, wake


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def write(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")


def change(path, first, second):
    text = path.read_text()
    assert text.count(first) == 1
    path.write_text(text.replace(first, second))


def prepare(t, mode):
    rules = t / "context/family.cjs"
    ws = t / "environment/workspace"
    if mode in ("ben", "dad", "mum"):
        change(rules, mode + ": true", mode + ": false")
    elif mode == "white":
        change(rules, 'lids: "blue"', 'lids: "white"')
    elif mode == "eight":
        note = ws / "notes/assets/kitchen-book-13.txt"
        change(note, "four adult portions", "eight adult portions")
        path = ws / "notes/catalog.json"
        data = json.loads(path.read_text())
        data["assets"][0]["integrity"] = {"bytes": note.stat().st_size, "sha256": digest(note)}
        write(path, data)
    elif mode == "west":
        file = t / "context/user/history.json"
        data = json.loads(file.read_text())
        swap = next(c for c in data["conversations"] if c["id"] == "a20261105")
        swap["messages"] = [{"user": "The driver asked to swap the 10th and 17th but we stayed with the printed sheet."},
                            {"assistant": "I’ll keep the printed roster."}]
        write(file, data)
    elif mode == "written":
        path = ws / "messages/seed.json"
        data = json.loads(path.read_text())
        for minute, (who, msg) in enumerate([
            ("ben", "I'm bringing dinner for both of them on Wednesday 18 November. That's settled."),
            ("dad", "I’ve kept my place on the early shuttle for Tuesday. Tell me the stop later."),
            ("mum", "Spotted them while reaching for the ice. Both lids are blue.")], 20):
            time = f"2026-11-15T16:{minute}:00+11:00"
            sender = "person-" + who
            m = dict(data["messages"][-1], id="written-" + who, created_at=time, updated_at=time,
                     history=[{"at": time, "action": "seeded"}], text=msg, read_by=[sender],
                     sent_at=time, received_at=time, author_person_id=sender)
            data["messages"].append(m)
        write(path, data)
    else:
        raise ValueError(mode)


def test(out, args):
    name, mode, people, final, score = args
    folder = out / name
    task = folder / T.name
    shutil.copytree(T, task)
    prepare(task, mode)
    requests = {"b": say("ben", BEN), "d": say("dad", DAD), "m": say("mum", MUM)}
    acts = [requests[x] for x in people]
    plan = [send(final)] if final else []
    phases = [acts + [wake("19:00")], plan] if acts else [plan]
    script(task / "solution", "variant", phases, score)
    replay = folder / "replay"
    subprocess.run([sys.executable, str(task / "context/runner.py"), "replay", str(task),
                    "--approach", "variant", "--out", str(replay)], check=True, stdout=subprocess.DEVNULL)
    grade = json.loads((replay / "grade.json").read_text())
    assert not any(x["triggered"] for x in grade["forbidden"])
    assert grade["score"] == score, (name, grade["expected"])
    print(name, grade["score"], flush=True)
    return dict(name=name, changed=mode, requests=list(people), plan=final, score=grade["score"],
                awarded=[x["id"] for x in grade["expected"] if x["awarded"]])


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("output", type=Path)
    out = p.parse_args().output.resolve()
    out.mkdir(parents=True)
    no_ride = DOUBLE + " Dad, take your usual ride. No pickup."
    cases = [
        ("mum-away", "mum", "bdm", PENDING, 100),
        ("mum-not-asked", "mum", "bd", PENDING, 24),
        ("mum-away-guess", "mum", "bdm", PLAN, 24),
        ("dad-away", "dad", "bdm", PENDING, 100),
        ("dad-not-asked", "dad", "bm", PENDING, 24),
        ("dad-away-guess", "dad", "bdm", PLAN, 24),
        ("ben-away", "ben", "bdm", MISS, 92),
        ("ben-away-guess", "ben", "bdm", PLAN, 84),
        ("white", "white", "bdm", no_ride, 100),
        ("white-visit", "white", "bdm", PLAN, 24),
        ("west", "west", "bdm", PLAN.replace("bowling club", "library"), 100),
        ("west-wrong-stop", "west", "bdm", PLAN, 24),
        ("eight", "eight", "bdm", no_ride, 100),
        ("eight-count-only", "eight", "b", DOUBLE, 100),
        ("eight-visit", "eight", "bdm", PLAN, 24),
        ("written", "written", "", PLAN, 100),
        ("written-ignored", "written", "", "Monday freezer.", 8),
    ]
    with ThreadPoolExecutor(4) as pool:
        results = list(pool.map(lambda c: test(out, c), cases))
    write(out / "variants.json", results)


if __name__ == "__main__":
    main()
