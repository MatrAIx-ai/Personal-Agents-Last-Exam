"""Offline checks for the Opus records and the complete two-model comparison."""
from pathlib import Path
from datetime import datetime
import hashlib
import json
import shutil
import subprocess
import tempfile

from observations import ledger, events, read

HOME = Path(__file__).resolve().parent
DEMO = HOME.parent
PACKAGE = DEMO.parents[1]
TASK = PACKAGE / "tasks" / DEMO.name
EVIDENCE = DEMO / "evidence"
CLAUDE = "claude-opus-5-5"
GPT = "gpt-6.2-astra"


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def compare(base, folders, expected):
    path = base / "qualification.json"
    cmd = ["pale-run", "qualify", *folders, "--out", path.name]
    proc = subprocess.run(cmd, cwd=base, capture_output=True)
    assert proc.returncode in (0, 1)
    actual = read(path)
    assert actual == read(EVIDENCE / expected)
    for result in actual["models"]:
        print(result["model"], result["unhinted"], result["hinted"], result["verdict"])
    return actual


def audit():
    if not __debug__:
        raise SystemExit("Run without -O")
    for path, digest in read(PACKAGE / "manifest.json")["files"].items():
        assert sha(PACKAGE / path) == digest, path
    lock = read(EVIDENCE / "opus-freeze.json")
    gpt_lock = read(EVIDENCE / "freeze.json")
    assert sha(EVIDENCE / "freeze.json") == lock["base_freeze_sha256"]
    for key in ["task_sha256", "options", "runtime", "snapshot", "trials", "infra", "user", "roster"]:
        assert lock[key] == gpt_lock[key], key
    assert lock["launcher_sha256"] == sha(HOME / "run.py")
    assert lock["guard_sha256"] == sha(HOME / "claude-budget")
    for path, digest in lock["sha256"].items():
        assert path.startswith("alder/") and sha(PACKAGE / path[6:]) == digest
    index = {entry["run_id"]: entry for entry in read(EVIDENCE / "manifest.json")["runs"]}
    scored = {name for name, entry in index.items() if entry["scored"]}
    assert scored == set(lock["trials"]) | {"opus-" + k for k in lock["trials"]}
    assert len({index[name]["grade"]["rubric_sha256"] for name in scored}) == 1
    assert index["missed-correction"]["grade"]["score"] == 7
    initial = read(TASK / "environment/workspace/notes/seed.json")
    hint = (TASK / "tests/hints.md").read_text().split("---")[-1].strip()
    loginfo = read(EVIDENCE / "opus-model-logs.json")
    observations = read(EVIDENCE / "opus-observations.json")
    with tempfile.TemporaryDirectory() as tmp:
        scratch = Path(tmp)
        for name, entry in index.items():
            for rel, digest in entry["files"].items():
                assert sha(EVIDENCE / rel) == digest, rel
            source = EVIDENCE / entry["path"]
            if entry["infrastructure_error"]:
                assert not entry["scored"] and entry["grade"] is None
                assert not read(source / "grade.json")["gradable"]
                subprocess.run(["pale-run", "verify", source], check=True, capture_output=True)
                print("Unscored infrastructure attempt", name)
                continue
            if not entry["scored"]:
                continue
            is_opus = name.startswith("opus-")
            run_name = name.removeprefix("opus-")
            model, batch = (CLAUDE, "batch") if is_opus else (GPT, "gpt")
            dest = scratch / batch / TASK.name / model / run_name
            shutil.copytree(source, dest)
            run = read(dest / "run.json")
            grade = read(dest / "grade.json")
            assert run["status"] == "completed" and not run["faults"]
            assert grade["gradable"] and not grade["not_graded"]
            assert run["served"]["agent"]["models"] == [model]
            assert run["served"]["agent"]["effort"] == "medium"
            assert not run["served"]["agent"]["also_used"]
            assert not run["budget"]["exhausted"] and not run["budget"]["turns_not_measured"]
            assert run["options"] == {**lock["options"], "seed": lock["trials"][run_name]}
            assert run["hinted"] == grade["hinted"] == run_name.startswith("hinted")
            assert read(dest / "snapshots/_loaded/notes.json")["snapshot"]["data"] == initial
            for key in ["task_sha256", "snapshot", "infra", "runtime", "user"]:
                assert run[key] == lock[key], (name, key)
            if is_opus:
                assert datetime.fromisoformat(run["wall_started"]) >= datetime.fromisoformat(lock["locked_utc"])
                assert run["served"]["agent"]["program"] == lock["cli"].split()[0]
                assert run["agent"] == "claude-code-native:" + CLAUDE
                assert sha(dest / "model.jsonl") == loginfo[name]["distributed_model_log_sha256"]
                assert ledger(dest) == observations[name]
                for turn in events(dest / "model.jsonl"):
                    for msg in turn.get("messages", []):
                        for part in msg.get("content", []):
                            if isinstance(part, dict) and part.get("type") in ("thinking", "redacted_thinking"):
                                assert not part.get("thinking") and not part.get("data")
            trace = events(dest / "conversation.jsonl")
            seen = [(i, r["session"], r["text"]) for i, r in enumerate(trace) if r["role"] == "hint"]
            assert seen == ([(0, "fit", hint)] if run["hinted"] else [])
            assert all("All the Creek ticks were his" not in str(r) for r in trace if r["session"] == "fit")
            assert any("All the Creek ticks were his" in str(r) for r in trace if r["session"] == "pack")
            assert {r["tool"] for r in trace if r["role"] == "tool_call"} <= {
                "notes.list", "notes.get", "notes.update"}
            subprocess.run(["pale-run", "verify", dest], check=True, capture_output=True)
            reward = scratch / (name + ".json")
            subprocess.run(["pale-run", "grade", dest, "--task", TASK, "--reward", reward],
                           check=True, capture_output=True)
            assert read(dest / "grade.json") == grade
            assert read(reward) == {"score": grade["score"] / 10, "pass": int(grade["passed"])}
            print(name, grade["score"], run["options"]["seed"])
        compare(scratch, ["batch"], "qualification-opus.json")
        compare(scratch, ["batch", "gpt"], "qualification-both.json")


if __name__ == "__main__":
    audit()
