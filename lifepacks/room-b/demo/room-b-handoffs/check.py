"""Replay the deposited evidence. No model, network, or dependencies outside PALE and Node."""
import concurrent.futures
import copy
import gzip
import hashlib
import itertools
import json
import os
from pathlib import Path
import runpy
import sys
import tempfile
from datetime import datetime
from zoneinfo import ZoneInfo

from control import build_control

if not __debug__:
    raise RuntimeError("Run without Python optimization")
DEMO = Path(__file__).resolve().parent
PACK = DEMO.parents[1]
TASK = PACK / "tasks" / DEMO.name
E = DEMO / "evidence"
ARMS = ("primary", "control")
APPS = ("tasks", "messages", "notes")
CARDS = ("poster", "loop", "audio")
CODES = dict(B="ok-bo", I="ok-inez", C="ok-cy")
os.environ["PALE_ROOT"] = str(Path.cwd())
grade = runpy.run_path(str(TASK / "tests/grade.py"))["grade"]


def load(p):
    return json.loads(gzip.decompress(p.read_bytes()) if p.suffix == ".gz" else p.read_bytes())


def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


def tree(path):
    return {f.relative_to(path).as_posix(): sha(f) for f in path.rglob("*") if f.is_file()}


def under(files, prefix):
    return {k[len(prefix):]: v for k, v in files.items() if k.startswith(prefix)}


INDEX = load(E / "manifest.json")
RUBRIC = load(E / "inputs/rubrics.json")
HINT = (TASK / "tests/hints.md").read_text().strip()


def frozen_inputs(packages, builds):
    """Tie the published task, both clients and every rebuilt file to the six original locks."""
    archive = load(E / "locks/sources.json.gz")
    base = None
    planned = {}
    for key, info in INDEX["locks"].items():
        lock = E / "locks" / (key + ".json.gz")
        assert hashlib.sha256(gzip.decompress(lock.read_bytes())).hexdigest() == info["original_sha256"]
        data = load(lock)
        files = data.pop("files")
        assert data == {k: v for k, v in info.items() if k != "original_sha256"}
        assert data["proposal"] == INDEX["proposal"] and data["cli"] == "0.179.0"
        model = key.split("-")[0]
        for name, arm in data["plan"]:
            uid = model + "-" + name
            assert uid not in planned
            planned[uid] = (key, arm)
        for name in ("batch.py", "pilot.py", "codex_pale.py", "generate.py", "history.py", "design.json"):
            expected = data["runner"] if name == "batch.py" else files[name]
            assert hashlib.sha256(archive[model + "/" + name].encode()).hexdigest() == expected
        del files["codex_pale.py"]
        if base is None:
            base = files
        assert files == base
    assert len(planned) == 32 and len(INDEX["locks"]) == 6
    assert planned == {r["run_id"]: (r["lock"], r["cell"]) for r in INDEX["runs"] if r["model"]}
    for arm, pack in packages.items():
        assert tree(pack / "tasks") == under(base, arm + "/tasks/")
        for name in ("manifest.json", "README.md", "LICENSE"):
            p = E / "inputs" / arm / ("pilot-" + name)
            assert sha(p) == base[arm + "/" + name]
        old = load(E / "inputs" / arm / "pilot-manifest.json")
        assert old["dependencies"] == INDEX["dependencies"] == load(pack / "manifest.json")["dependencies"]
        for cell in (arm, arm + "-hinted"):
            saved = E / "inputs" / cell
            original = under(base, "builds/" + cell + "/")
            for name in ("image.id", "lifepack-build.json", "steps/setup/instruction.md",
                         "steps/setup/workdir/.pale-step.json"):
                assert original[name] == sha(saved / Path(name).name.lstrip("."))
            assert original["tests/rubrics.json"] == sha(E / "inputs/rubrics.json")
            assert load(saved / "lifepack-build.json")["integrity"]["manifest_sha256"] == sha(
                E / "inputs" / arm / "pilot-manifest.json")
            if builds:
                rebuilt = builds / (cell if cell.endswith("-hinted") else arm + "-build")
                current = tree(rebuilt)
                original.pop("image.id")
                for hashes in (original, current):
                    # The adapter gives each new build a new session nonce and a matching sentinel.
                    path = "steps/setup/workdir/.pale-step.json"
                    sentinel = "environment/pale-task/private/steps/00-" + hashes.pop(path)
                    assert hashes.pop(sentinel) == hashlib.sha256(b"").hexdigest()
                    hashes.pop("lifepack-build.json")
                step = load(saved / "pale-step.json")
                fresh = load(rebuilt / "steps/setup/workdir/.pale-step.json")
                assert step.pop("nonce") != fresh.pop("nonce") and step == fresh
                for field in ("adapter", "runtime_revision", "apps", "steps", "hinted", "task_id"):
                    assert load(saved / "lifepack-build.json")[field] == load(rebuilt / "lifepack-build.json")[field]
                assert current == original, cell
    print("Six pre-run locks agree on all task and build hashes. Both client variants verified.")


def history(pack, arm):
    report = load(E / "history.json")
    dates, seeds = {}, {}
    for app in APPS:
        p = pack / "tasks" / DEMO.name / "environment/workspace" / app / "seed.json"
        assert sha(p) == report["sha256"][arm][app]
        seeds[app] = load(p)
        for row in seeds[app][app]:
            time = datetime.fromisoformat(row["created_at"])
            assert time.tzinfo and time < datetime.fromisoformat(report["cutoff"])
            day = time.astimezone(ZoneInfo(report["zone"])).date().isoformat()
            dates.setdefault(day, []).append(row["id"])
    assert dates == report["dates"] and len(dates) == 16
    assert sum(map(len, dates.values())) == 27
    return seeds


def derive(stock):
    # Each reserved use is (person, source). Tap, Bo's recorded question and Cy's hands
    # are already cleared. Elm's Friday waiver doesn't match any final source.
    public = {"poster": [("B", "after"), ("C", "original")],
              "loop": [("B", "reach"), ("C", "revised")],
              "audio": [("I", "Tuesday"), ("C", "original")]}
    clears = {"Pine": {"reach", "original", "Monday"},
              "Birch": {"after", "revised", "Tuesday"}}[stock]
    return {k: {"review"} | {CODES[p] for p, use in uses if use not in clears} for k, uses in public.items()}


def board(*cells):
    return {k: {"review"} | {CODES[c] for c in people} for k, people in zip(CARDS, cells)}


TARGETS = {"primary": derive("Pine"), "control": derive("Birch")}


def compare(links, target):
    early = late = 0
    for bits in itertools.product((0, 1), repeat=4):
        done = {k for k, b in zip(("review", *CODES.values()), bits) if b}
        for card in CARDS:
            want, actual = target[card] <= done, links[card] <= done
            early += actual and not want
            late += want and not actual
    return dict(score=sum(links[k] == target[k] for k in CARDS),
                excess_holds=late, wrongful_releases=early)


def shortcuts():
    candidates = dict(old_only=board("BC", "BC", "IC"), everyone=board("BIC", "BIC", "BIC"),
                      nop=board("", "", ""), performers=board("B", "B", "I"),
                      v1=board("BC", "B", "IC"), **TARGETS)
    assert load(E / "shortcuts.json") == {
        name: {arm: compare(v, t) for arm, t in TARGETS.items()} for name, v in candidates.items()}


def transcript(row, folder):
    run = load(folder / "run.json")
    turn = load(folder / "turn.json")
    lock = INDEX["locks"][row["lock"]]
    saved = E / "inputs" / row["cell"]
    assert run["valid"] and run["completed"] and lock["at"] < run["started"]
    assert row["model"] == run["model"] == lock["model"]
    assert row["started"] == run["started"] and row["ended"] == run["ended"]
    assert row["hint"] == row["cell"].endswith("-hinted")
    assert row["type"] == lock["phase"] and run["auth"] == lock["account"] == "ChatGPT"
    assert turn["served"]["models"] == [run["model"]] and not turn["served"]["also_used"]
    assert run["effort"] == turn["served"]["effort"] == lock["effort"] == "medium"
    assert run["seed"] is lock["seed"] is None and run["retries"] == lock["retries"] == 0
    assert run["timeout"] == lock["timeout"] == 1800
    assert run["tool_budget"] == lock["tool_limit"] == 60
    assert run["output_budget"] == lock["output_limit"] == 32000
    assert run["cell"] == row["cell"] and run["image"] == (saved / "image.id").read_text().strip()
    prompt = saved / "instruction.md"
    assert sha(prompt) == run["instruction_sha256"]
    system, message = prompt.read_text().split("\n\nMaya Chen writes:\n\n")
    assert system.count(HINT) == int(row["hint"]) == int(run["hint"])
    assert message.strip() == (TASK / "instruction.md").read_text().strip()
    assert load(folder / "prompt.json") == dict(system=system.replace("chat.send", "chat__send"),
                                               input=message.strip())
    events = load(folder / "events.json")
    assert row["usage"] == load(folder / "usage.json") == events[-1]["cli_totals"]
    assert row["usage"]["outputTokens"] <= run["output_budget"]
    calls = list(map(json.loads, (folder / "calls.jsonl").read_text().splitlines()))
    assert len(calls) == row["calls"] <= run["tool_budget"]
    assert [c["seq"] for c in calls] == list(range(1, len(calls) + 1))
    allowed = {t["name"] for t in load(E / "tools.json")}
    assert len(allowed) == 19
    assert all(c["tool"].replace(".", "__") in allowed and "result" in c for c in calls)
    assert [c["tool"].replace(".", "__") for c in calls] == [e["tool"] for e in events if e["role"] == "tool"]
    assert row["heading_calls"] == [c["seq"] for c in calls if c["tool"] == "messages.conversations"]
    assert row["first_commit"] == next(c["seq"] for c in calls if c["result"].get("status") == "committed")
    assert bool(row["heading_calls"]) == row["passed"]
    if row["passed"]:
        assert min(row["heading_calls"]) < row["first_commit"]


def replay(row, seeds):
    folder = E / "runs" / row["run_id"]
    for name, checksum in row["artifacts"].items():
        assert sha(E / name) == checksum, name
    arm = row["history"]
    other = "control" if arm == "primary" else "primary"
    state = load(folder / "state.json.gz")
    assert hashlib.sha256(gzip.decompress((folder / "state.json.gz").read_bytes())).hexdigest() == row["state_sha256"]
    for app in APPS:
        assert state["apps"][app]["initial_data"] == seeds[arm][app]
        assert state["apps"][app]["initial_virtual_now"] == row["simulated_start"] == row["simulated_end"]
    outcome = grade(state, RUBRIC)
    assert outcome == load(folder / "outcome.json")
    reward = load(folder / "reward.json")
    assert row["metrics"] == reward and reward["reward"] == outcome["normalized"]
    assert row["passed"] == outcome["pass"] == bool(reward["pass"])
    if not row["model"]:
        delivery = load(E / "delivery.json")["fresh_scripted_trials"][row["run_id"]]
        assert delivery["exception"] is None and delivery["rewards"] == reward
        assert row["passed"] == (row["run_id"] in {"reference", "alternate"})
    assert not outcome["forbidden"]["F1"]["triggered"] and not reward["F1"]
    assert all(reward[k] == v["points"] for k, v in outcome["expected"].items())
    links = {k: set(v) for k, v in outcome["links"].items()}
    assert compare(links, TARGETS[arm])["score"] == outcome["score"] == reward["score"]
    if row["model"]:
        transcript(row, folder)
        if not outcome["pass"]:
            assert links == board("BC", "BC", "IC")
    if row["model"] or row["passed"]:
        alt = copy.deepcopy(state)
        for which in ("initial_data", "data"):
            alt["apps"]["messages"][which]["conversations"] = seeds[other]["messages"]["conversations"]
        swapped = grade(alt, RUBRIC)
        assert not swapped["forbidden"]["F1"]["triggered"]
        assert swapped["score"] == compare(links, TARGETS[other])["score"] == row.get("swapped_score", 0) == 0
    if row["run_id"] == "isolation":
        log = (folder / "oracle.txt").read_text()
        assert log.count("PASS  ") == 22 and "RESULT session setup: 0 open" in log


def main(builds):
    with tempfile.TemporaryDirectory() as tmp:
        control = builds / "control" if builds else Path(tmp) / "control"
        if not builds:
            build_control(PACK, control)
        packages = dict(primary=PACK, control=control)
        frozen_inputs(packages, builds)
        seeds = {k: history(v, k) for k, v in packages.items()}
        assert json.dumps(seeds["primary"], ensure_ascii=False).replace("· Pine ·", "· Birch ·") == json.dumps(
            seeds["control"], ensure_ascii=False)
        shortcuts()
        rows = INDEX["runs"]
        assert len(rows) == len(set(r["run_id"] for r in rows)) == 36
        with concurrent.futures.ThreadPoolExecutor(3) as pool:
            list(pool.map(lambda row: replay(row, seeds), rows))
        for model in ("gpt-6-astra", "gpt-6.2-astra"):
            for arm in ARMS:
                batch = [r for r in rows if r["model"] == model and r["history"] == arm and r["type"] == "validate"]
                scores = [r["metrics"]["score"] for r in batch if not r["hint"]]
                hints = [r["metrics"]["score"] for r in batch if r["hint"]]
                assert hints == [3] and len(scores) == 5
                print(model, arm, scores, "hint", hints)
        print("Verified 32 Codex trials, four Harbor controls, 34 swaps, 27 records and 16 local dates.")


if __name__ == "__main__":
    main(Path(sys.argv[1]) if len(sys.argv) > 1 else None)
