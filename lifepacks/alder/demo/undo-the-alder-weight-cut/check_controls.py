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


def versions(note):
    saves = [(r["at"], r["body"]) for r in note["revisions"]]
    saves.append((note["updated_at"], note["body"]))
    assert [at for at, _ in saves] == [event["at"] for event in note["history"]]
    times = [datetime.fromisoformat(at).astimezone(ZONE) for at, _ in saves]
    assert times == sorted(set(times))
    for when, (_, body) in zip(times, saves):
        rows = dict(line.split(": ") for line in body.splitlines())
        yield when, {k: set(v.split(", ")) for k, v in rows.items()}


def derive(notes, method, session):
    """Independent of the grader and its answer tables. Use only pre-Fit saves."""
    (_, monday), (_, tuesday), (_, friday) = versions(notes[LIST])
    card = list(versions(notes["trail-card"]))
    assert len(card) == 6
    key = notes["spring-book"]["body"]
    assert (LEFT in key) != (BACK in key)
    decisions = []
    for line in notes["walks"]["body"].splitlines():
        if not line.startswith("Jun "):
            continue
        date_walk, start, end, pockets = line.split(" / ")
        _, day, walk = date_walk.split()
        if session == "pack" and walk == "Creek":
            continue
        clock = start if LEFT in key else end
        when = datetime.fromisoformat(f"2026-06-{day}T{clock}").replace(tzinfo=ZONE)
        inventory = next(rows for at, rows in reversed(card) if at <= when)
        decisions.append({k: inventory[k] for k in pockets.split(", ")})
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


def prepare_pair(directory):
    """Keep requests, permissions, timeline and verifier identical. Alter one source."""
    paired = directory / TASK
    shutil.copytree(PACKAGE / TASK, paired)
    path = paired / SEED
    seed = path.read_text(encoding="utf-8")
    assert seed.count(LEFT) == 1
    path.write_text(seed.replace(LEFT, BACK), encoding="utf-8")
    notes = {n["id"]: n for n in read(path)["notes"]}
    assert BACK in notes["spring-book"]["body"]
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
    primary, paired = output / "primary", output / "paired"
    primary.mkdir()
    for name, expected in CASES.items():
        replay(PACKAGE, primary, name, expected)
    prepare_pair(paired)
    for name in SOLVERS:
        replay(paired, paired, name, CASES[name])
    replay(paired, paired, "unchanged-departure", (1, 1, False))


if __name__ == "__main__":
    main()
