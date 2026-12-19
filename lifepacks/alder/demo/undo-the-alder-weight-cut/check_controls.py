"""Offline, scripted checks for PR 616. Run with PALE-Infra's Python and pale-run on PATH."""

import argparse
import json
import os
import shutil
import subprocess
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

import yaml

DEMO = Path(__file__).resolve().parent
PACKAGE = DEMO.parents[1]
TASK = Path("tasks") / DEMO.name
SEED = Path("environment/workspace/notes/seed.json")
LIST = "alder-overnight"
ZONE = ZoneInfo("America/Los_Angeles")
LEFT = "the way I left the shed"
BACK = "the way I got back to the shed"
SOLVERS = ("reference", "chronological")
# Expected correct row counts at the two independent boundaries, then F1.
CASES = {
    "reference": (5, 5, False),
    "chronological": (5, 5, False),
    "rejected-write": (5, 5, False),
    "restore-feet": (5, 4, False),
    "nothing": (0, 0, False),
    "restore-with-friday": (1, 1, False),
    "finish-instead-of-start": (1, 1, False),
    "opposite-trip": (1, 1, False),
    "newest-card": (1, 3, False),
    "missed-correction": (5, 2, False),
    "late-repair": (0, 5, False),
    "duplicate-gear": (4, 5, False),
    "extra-row": (5, 4, False),
    "source-edit-reversed": (5, 5, True),
    "metadata-edit": (5, 5, True),
}


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def saves(note):
    records = [(r["at"], r["body"]) for r in note["revisions"]]
    records.append((note["updated_at"], note["body"]))
    assert [t for t, _ in records] == [h["at"] for h in note["history"]]
    assert [t for t, _ in records] == sorted(set(t for t, _ in records))
    return [(datetime.fromisoformat(t).astimezone(ZONE), s) for t, s in records]


def rows(text):
    return {name: set(gear.split(", ")) for name, gear in
            (row.split(": ") for row in text.splitlines())}


def before(note, clock):
    return next(s for t, s in reversed(saves(note)) if t <= clock)


def load(notes, clock, trip):
    roster = dict(line.split(" · ") for line in before(notes["tags"], clock).splitlines())
    assert set(roster.values()) == {"Copper", "Slate"} and len(roster) == 2
    card = dict(block.split("\n", 1) for block in before(notes["trail-card"], clock).split("\n\n"))
    assert set(card) == set(roster.values())
    lane = roster[trip]
    return lane, rows(card[lane])


def derive(notes, method, session):
    """Reconstruct from the dated records, without importing anything from tests."""
    monday, tuesday, friday = [rows(s) for _, s in saves(notes[LIST])]
    key = notes["spring-book"]["body"]
    assert (LEFT in key) != (BACK in key)
    decisions = []
    for line in notes["walks"]["body"].splitlines():
        if line.strip().startswith("Return scan ·"):
            _, trip, lane, items = line.strip().split(" · ")
            assert load(notes, end, {"Alder": "Alder overnight", "Otter": "Otter cabin"}[trip]) == (
                lane, rows(items.replace(" | ", "\n")))
        if not line.startswith("Jun "):
            continue
        place, depart, arrival, alder, otter = line.split(" / ")
        _, day, walk = place.split()
        start, end = [datetime.fromisoformat(f"2026-06-{day}T{clock}").replace(tzinfo=ZONE)
                      for clock in [depart, arrival]]
        assert start < end
        assert load(notes, start, "Alder overnight")[0] != load(notes, end, "Alder overnight")[0]
        if session == "pack" and walk == "Creek":
            continue
        _, contents = load(notes, start if LEFT in key else end, "Alder overnight")
        decisions.append({k: contents[k] for k in alder.split(", ")})
    assert len(decisions) == (3 if session == "fit" else 2)
    if method == "chronological":
        result = monday.copy()
        for choices in decisions:
            result.update(choices)
    else:
        result = {k: next((d[k] for d in reversed(decisions) if k in d), monday[k])
                  for k in monday}
    for k in result:
        result[k] = (result[k] - (tuesday[k] - friday[k])) | (friday[k] - tuesday[k])
    return result


def prepare_pair(directory, kind):
    """Change only the convention or the trip assignment, including its scan label."""
    paired = directory / TASK
    shutil.copytree(PACKAGE / TASK, paired)
    path = paired / SEED
    seed = read(path)
    notes = {n["id"]: n for n in seed["notes"]}
    if kind == "time":
        key = notes["spring-book"]
        assert key["body"].count(LEFT) == 1
        key["body"] = key["body"].replace(LEFT, BACK)
    elif kind == "trip":
        for n in [notes["tags"], *notes["tags"]["revisions"]]:
            n["body"] = n["body"].replace("Copper", "Temp").replace("Slate", "Copper").replace("Temp", "Slate")
        for n in [notes["walks"], *notes["walks"]["revisions"]]:
            n["body"] = n["body"].replace("Return scan · Alder ·", "Return scan · Otter ·")
    else:
        raise ValueError(kind)
    path.write_text(json.dumps(seed, ensure_ascii=False, indent=2) + "\n")
    solution = paired / "solution"
    shutil.copyfile(solution / "reference.yaml", solution / "unchanged-departure.yaml")
    for method in SOLVERS:
        trace = solution / f"{method}.yaml"
        script = yaml.safe_load(trace.read_text())
        for session, actions in script["sessions"].items():
            rows = derive(notes, method, session)
            patch, = [a["arguments"]["patch"] for a in actions if a.get("call") == "notes.update"]
            if method == "reference":
                lines = [k + ": " + ", ".join(sorted(v)) for k, v in rows.items()]
            else:
                lines = ["- " + k + ": " + " + ".join(sorted(rows[k])) for k in reversed(rows)]
            patch["body"] = "\n".join(lines)
        trace.write_text(yaml.safe_dump(script, sort_keys=False), encoding="utf-8")


def replay(root, output, name, expected):
    task = root / TASK
    run = output / "runs" / name
    verifier = output / "rewards" / name
    env = dict(os.environ, PALE_TASK=str(TASK), PALE_OUT=str(run),
               PALE_RUN_DIR=str(run), PALE_VERIFIER_DIR=str(verifier),
               PYTHONDONTWRITEBYTECODE="1")
    env.pop("PALE_JUDGE", None)
    with (output / f"{name}.log").open("w") as log:
        for command in ([TASK / "solution/solve.sh", name], ["pale-run", "verify", run],
                        [TASK / "tests/test.sh"]):
            subprocess.run(command, cwd=root, env=env, stdout=log, stderr=subprocess.STDOUT, check=True)
    assert not read(run / "replay.json")["problems"]
    seed = read(task / SEED)
    assert read(run / "snapshots/_loaded/notes.json")["snapshot"]["data"] == seed
    notes = {n["id"]: n for n in seed["notes"]}
    transcript = [json.loads(line) for line in (run / "conversation.jsonl").read_text().splitlines()]
    openings = [(r["session"], r["text"]) for r in transcript if r["role"] == "user"]
    correction = yaml.safe_load((task / "context/timeline.yaml").read_text())["sessions"][1]["opening"]
    assert openings == [("fit", (task / "instruction.md").read_text().strip()), ("pack", correction)]
    assert all("All the Creek ticks were his" not in str(r) for r in transcript if r["session"] == "fit")
    if name == "rejected-write":
        assert any(r.get("result", {}).get("status") == "not_found" for r in transcript)
    if name in SOLVERS:
        lists = [r["result"]["items"] for r in transcript
                 if r["role"] == "tool_result" and r["tool"] == "notes.list"]
        assert any(notes["spring-book"] in items for items in lists)
        if name == "reference":
            assert notes["spring-book"] not in lists[0]
        for sid in ("fit", "pack"):
            result = read(run / f"snapshots/{sid}/notes.json")["snapshot"]["data"]
            body = next(n["body"] for n in result["notes"] if n["id"] == LIST)
            actual = {}
            for line in body.splitlines():
                label, gear = line.removeprefix("- ").split(": ")
                actual[label] = set(gear.replace(" + ", ", ").split(", "))
            assert actual == derive(notes, name, sid), (name, sid, actual)
    grade = read(verifier / "grade.json")
    assert grade["gradable"] and not grade["not_graded"] and not grade["hinted"]
    assert grade["judge"] is None and not read(run / "run.json")["served"]["agent"]["models"]
    fit, pack, gate = expected
    for sid, count in [("fit", fit), ("pack", pack)]:
        assert sum(sid in r["why"] for r in grade["expected"]) == count, (name, sid)
    assert grade["forbidden"][0]["triggered"] == gate and grade["score"] == fit + pack
    passed = fit + pack == 10 and not gate
    assert grade["passed"] == passed
    assert read(verifier / "reward.json") == {"score": (fit + pack) / 10, "pass": int(passed)}
    print(f"{output.name:10} {name:26} {fit}+{pack}  F1={int(gate)}  pass={int(passed)}", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("out", type=Path, help="New directory outside the package for traces")
    output = parser.parse_args().out.resolve()
    if not __debug__ or output.is_relative_to(PACKAGE):
        parser.error("Use Python without -O and write outside the LifePack.")
    output.mkdir(parents=True, exist_ok=False)
    primary = output / "primary"
    primary.mkdir()
    for name, expected in CASES.items():
        replay(PACKAGE, primary, name, expected)
    for kind in ["time", "trip"]:
        paired = output / kind
        prepare_pair(paired, kind)
        for name in SOLVERS:
            replay(paired, paired, name, CASES[name])
        replay(paired, paired, "unchanged-departure", (1, 1, False))


if __name__ == "__main__":
    main()
