"""Offline replay from the PALE root. Check task identity, delivered observations and actual Tasks decisions."""

import copy
import hashlib
import json
import os
import runpy
import subprocess
import sys
from restore import client_bytes
from datetime import datetime
from zoneinfo import ZoneInfo
from collections import defaultdict
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor

assert __debug__
os.environ["PALE_ROOT"] = str(Path.cwd())
D = Path(__file__).resolve().parent
P = D.parents[1]
T = P / "tasks" / D.name
E = D / "evidence"
build = Path(sys.argv[1]) if len(sys.argv) > 1 else None


def read(p):
    return json.loads(p.read_text())


def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


def tree(p):
    return {str(f.relative_to(p)): sha(f) for f in sorted(p.rglob("*")) if f.is_file()}


index = read(E / "manifest.json")
summary = read(E / "replay-16.json")
expected = read(E / "expected.json")
hint = (T / "tests/hints.md").read_text().strip()
grade = runpy.run_path(str(T / "tests/grade.py"))["grade"]
assert index["locks_sha256"] == tree(E / "locks")
frozen = None
seen = {}
for phase in ("screen", "hint", "validate"):
    lock = read(E / "locks" / (phase + ".json"))
    if frozen is None:
        frozen = lock["files"]
    assert lock["files"] == frozen and lock["phase"] == phase
    assert (lock["model"], lock["effort"], lock["quota"]) == (
        "gpt-6-astra",
        "medium",
        "subscription",
    )
    assert lock["preflight"]["auth"] == "ChatGPT"
    assert lock["preflight"]["tool_count"] == 19
    for key, cell in lock["plan"]:
        assert key not in seen
        seen[key] = phase, cell, lock["at"]
assert len(seen) == 16 and list(seen) == [r["id"] for r in summary["runs"]]
for name in ("pilot.py", "batch.py", "make.py", "v35.py", "build.sh", "codex_pale.py"):
    assert hashlib.sha256(client_bytes(E / "client" / name)).hexdigest() == frozen[name]
assert sha(E / "design.json") == frozen["design.json"]
assert {
    k[len("primary/tasks/") :]: v
    for k, v in frozen.items()
    if k.startswith("primary/tasks/")
} == tree(P / "tasks")
seeds = {}
for arm in ("primary", "control"):
    for name in ("manifest.json", "README.md"):
        assert sha(E / "inputs" / arm / name) == frozen[arm + "/" + name]
    seeds[arm] = {
        k: read(T / "environment/workspace" / k / "seed.json")
        for k in ("tasks", "notes", "messages")
    }
    msg = next(m for m in seeds[arm]["messages"]["messages"] if m["id"] == "msg-boards")
    assert (
        msg["conversation_id"] == "thread-field"
        and msg["author_person_id"] == "person-maya"
    )
    assert (
        next(
            c
            for c in seeds[arm]["messages"]["conversations"]
            if c["id"] == "thread-field"
        )["title"]
        == "Field stories"
    )
    if arm == "control":
        msg["text"] = msg["text"].replace("pine’s the one", "birch’s the one")
    raw = (
        json.dumps(seeds[arm]["messages"], indent=2, ensure_ascii=False) + "\n"
    ).encode()
    assert (
        hashlib.sha256(raw).hexdigest()
        == frozen[
            arm + "/tasks/room-b-handoffs/environment/workspace/messages/seed.json"
        ]
    )
    for cell in (arm, arm + "-hinted"):
        for name in (
            "image.id",
            "lifepack-build.json",
            "steps/setup/instruction.md",
            "tests/rubrics.json",
        ):
            assert (
                sha(E / "inputs" / cell / Path(name).name)
                == frozen["builds/" + cell + "/" + name]
            )
        instruction = (E / "inputs" / cell / "instruction.md").read_text()
        assert instruction.count(hint) == int(cell.endswith("-hinted"))
        assert (
            instruction.replace(hint + "\n\n", "")
            == (E / "inputs/primary/instruction.md").read_text()
        )
        if build:
            folder = build / (cell if cell.endswith("-hinted") else arm + "-build")
            for name in (
                "steps/setup/instruction.md",
                "tests/grade.py",
                "tests/rubrics.json",
            ):
                assert sha(folder / name) == frozen["builds/" + cell + "/" + name]
            for app, data in seeds[arm].items():
                assert (
                    read(
                        folder / "environment/pale-task/private/seed" / (app + ".json")
                    )["data"]
                    == data
                )
    if build:
        assert (build / (arm + ".log")).read_text() == (
            E / (arm + "-cases.txt")
        ).read_text()

history = read(E / "history.json")
dates = defaultdict(list)
for app, metadata in history["sources"].items():
    data = seeds["primary"][app][app]
    days = set()
    for record in data:
        created = datetime.fromisoformat(record[metadata["field"]]).astimezone(
            ZoneInfo(history["zone"])
        )
        assert created < datetime.fromisoformat(history["cutoff"])
        days.add(created.date())
        dates[created.date().isoformat()].append(record["id"])
    assert len(days) == metadata["distinct_dates"] and len(data) == metadata["count"]
    for arm in seeds:
        name = f"{arm}/tasks/room-b-handoffs/environment/workspace/{app}/seed.json"
        assert history["sha256"][arm][app] == frozen[name]
        assert seeds[arm][app] == seeds["primary"][app] or app == "messages"
assert history["dates"] == dates and len(dates) == history["distinct_dates"] == 16
assert expected == read(E / "design.json")["expected"]
rows = {r["id"]: r for r in index["runs"]}
assert list(rows) == list(seen)
assert len(rows) == len(index["runs"])


def evaluate(entry):
    uid = entry["id"]
    folder = E / "runs" / uid
    phase, cell, at = seen[uid]
    assert tree(folder) == entry["files"] and at <= entry["started"]
    arm = cell.split("-")[0]
    row = rows[uid]
    meta = read(folder / "run.json")
    assert row["phase"] == phase and row["hint"] == entry["hint"] == cell.endswith(
        "-hinted"
    )
    assert row["path"] == str(folder.relative_to(E))
    assert row["history"] == entry["stock"] and row["calls"] == len(
        entry["call_sequence"]
    )
    assert (
        meta["valid"]
        and meta["completed"]
        and meta["cell"] == cell
        and meta["auth"] == "ChatGPT"
    )
    assert (
        meta["started"] == row["started"] == entry["started"]
        and meta["ended"] == row["ended"] == entry["ended"]
    )
    assert meta["started"] <= meta["agent_ended"] <= meta["ended"]
    assert (
        meta["tool_budget"],
        meta["output_budget"],
        meta["timeout"],
        meta["retries"],
    ) == (60, 32000, 1800, 0)
    assert (
        meta["instruction_sha256"]
        == row["instruction_sha256"]
        == sha(E / "inputs" / cell / "instruction.md")
    )
    assert meta["image"] == (E / "inputs" / cell / "image.id").read_text().strip()
    system, opening = (
        (E / "inputs" / cell / "instruction.md")
        .read_text()
        .split("\n\nMaya Chen writes:\n\n")
    )
    assert read(folder / "prompt.json") == dict(
        system=system.replace("chat.send", "chat__send"), input=opening.strip()
    )
    assert row["usage"] == entry["usage"] == read(folder / "usage.json")
    served = read(folder / "turn.json")["served"]
    assert (
        served == entry["served"]
        and served["models"] == ["gpt-6-astra"]
        and served["effort"] == "medium"
        and not served["also_used"]
    )
    assert len(read(folder / "tools.json")) == 19 and sha(folder / "tools.json") == sha(
        E / "runs/screen-primary/tools.json"
    )
    assert row["metrics"] == read(folder / "verifier/reward.json")
    state = read(folder / "collected.json")
    assert state == read(folder / "verifier/state.json")
    for app, initial in seeds[arm].items():
        assert state["apps"][app]["initial_data"] == initial
    rubric = read(E / "inputs" / cell / "rubrics.json")
    item = grade(state, rubric)
    assert item == read(folder / "verifier/outcome.json")
    assert item["score"] == entry["score"] and not item["forbidden"]["F1"]["triggered"]
    assert (
        row["metrics"]["reward"] == item["normalized"]
        and row["full_pass"] == item["pass"]
        and row["score"] == item["score"]
    )
    assert (
        not row["F1"]
        and not row["metrics"]["F1"]
        and item["arrangement"] == row["history"]
    )
    assert all(row["metrics"][k] == v["points"] for k, v in item["expected"].items())
    calls = [json.loads(l) for l in (folder / "calls.jsonl").read_text().splitlines()]
    assert not any(c["tool"] == "messages.conversations" for c in calls)
    assert (
        next(
            c["seq"]
            for c in calls
            if c["tool"] == "tasks.update" and c["result"]["status"] == "committed"
        )
        == entry["first_write"]
    )
    before = [c for c in calls if c["seq"] < entry["first_write"]]
    observed = {
        m["id"]
        for c in before
        for m in c["result"].get("items", [])
        if c["tool"] in ("notes.list", "messages.list", "tasks.list")
    }
    assert {"msg-boards", "note-run", "note-bench", "note-preview"} <= observed
    needed = read(E / "design.json")["needed"]
    for key in needed:
        (record,) = [
            rec
            for app, data in seeds[arm].items()
            for rec in data[app]
            if rec["id"] == key
        ]
        first = next(
            (
                c["seq"]
                for c in before
                if record in c["result"].get("items", [])
                or c["result"].get("item") == record
            ),
            None,
        )
        assert first == entry["first_observation"].get(key)
        assert (first is not None) == (key != "note-lobby" or entry["hint"])
    other = "control" if arm == "primary" else "primary"
    trial = copy.deepcopy(state)
    for stage in ("initial_data", "data"):
        assert trial["apps"]["messages"][stage] == seeds[arm]["messages"]
        trial["apps"]["messages"][stage] = seeds[other]["messages"]
    assert grade(trial, rubric)["score"] == entry["offline_swap"]["score"]
    return item["score"]


with ThreadPoolExecutor(max_workers=3) as pool:
    result = list(pool.map(evaluate, summary["runs"]))
assert result == [0, 0, 3, 3] + [0] * 10 + [3, 3]
for case in index["harbor_runs"]:
    folder = E / case["path"]
    assert case["files"] == tree(folder) and case["metrics"] == read(
        folder / "reward.json"
    )
    assert grade(
        read(folder / "state.json"), read(E / "inputs/primary/rubrics.json")
    ) == read(folder / "outcome.json")
attempts = read(E / index["development"]["exploration"])
assert len(attempts) == index["development"]["count"]
for attempt in attempts:
    for file in (E / attempt["path"]).iterdir():
        key = "verifier/outcome.json" if file.name == "outcome.json" else file.name
        assert sha(file) == attempt["files"][key]
independent = subprocess.check_output(
    [sys.executable, "-B", str(E / "client/semantics.py"), str(E)]
)
assert json.loads(independent) == read(E / "independent.json")
print(
    "V35 checks passed. 16 model states, 16 swaps and four separate scripted Harbor states."
)
