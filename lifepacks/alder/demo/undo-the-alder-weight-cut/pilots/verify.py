"""Offline audit of original GPT and scripted records. See opus/verify.py for both models. No new calls to a model."""
from collections import Counter
from datetime import datetime
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import tempfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
E = HERE.parent / "evidence"
TASK = ROOT / "tasks" / HERE.parent.name
MODEL = "gpt-6.2-astra"


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def lines(path):
    return [json.loads(row) for row in path.read_text().splitlines()]


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def run(*args, cwd=None):
    return subprocess.run(["pale-run", *args], cwd=cwd, check=True, capture_output=True, text=True)


def audit():
    if not __debug__:
        raise SystemExit("Run without -O")
    manifest = read(ROOT / "manifest.json")
    for path, digest in manifest["files"].items():
        assert sha(ROOT / path) == digest, path
    lock = read(E / "freeze.json")
    for path, digest in lock["sha256"].items():
        group, tail = path.split("/", 1)
        assert sha((ROOT if group == "alder" else HERE) / tail) == digest, path
    index = {r["run_id"]: r for r in read(E / "manifest.json")["runs"]
             if not r["run_id"].startswith("opus-")}
    assert {k for k in index if index[k]["scored"]} == set(lock["trials"])
    assert index["missed-correction"]["grade"]["score"] == 7
    assert len({r["grade"]["rubric_sha256"] for r in index.values()}) == 1
    assert len({r["task_sha256"] for r in index.values() if r["scored"]}) == 1
    initial = read(TASK / "environment/workspace/notes/seed.json")
    hint = (TASK / "tests/hints.md").read_text().split("---")[-1].strip()
    with tempfile.TemporaryDirectory() as tmp:
        scratch = Path(tmp)
        for name, rec in index.items():
            assert not rec["infrastructure_error"]
            for path, digest in rec["files"].items():
                assert sha(E / path) == digest, path
            dest = (scratch / "batch" / TASK.name / MODEL if rec["scored"] else scratch / "other") / name
            shutil.copytree(E / rec["path"], dest)
            report = read(dest / "run.json")
            grade = read(dest / "grade.json")
            assert report["status"] == "completed" and not report["faults"] and grade["gradable"]
            assert read(dest / "snapshots/_loaded/notes.json")["snapshot"]["data"] == initial
            run("verify", dest)
            reward = scratch / (name + ".json")
            run("grade", dest, "--task", TASK, "--reward", reward)
            assert read(dest / "grade.json") == grade
            assert read(reward) == {"score": grade["score"] / 10, "pass": int(grade["passed"])}
            if not rec["served"]["agent"]["models"]:
                assert not rec["scored"]
                continue
            assert rec["served"]["agent"]["models"] == [MODEL]
            assert not report["budget"]["exhausted"] and not report["budget"]["turns_not_measured"]
            assert report["hinted"] == grade["hinted"] == rec["hinted"]
            seed = report["options"].pop("seed")
            if rec["scored"]:
                assert seed == lock["trials"][name] and rec["hinted"] == name.startswith("hinted")
                assert datetime.fromisoformat(report["wall_started"]) >= datetime.fromisoformat(lock["locked_utc"])
            else:
                assert seed == 61601 and name.startswith("pilot-")
            for key in ["task_sha256", "agent", "user", "options", "infra", "runtime", "snapshot", "served"]:
                assert report[key] == lock[key], (name, key)
            trace = lines(dest / "conversation.jsonl")
            seen = [(i, r["session"], r["text"]) for i, r in enumerate(trace) if r["role"] == "hint"]
            assert seen == ([(0, "fit", hint)] if rec["hinted"] else [])
            assert all("All the Creek ticks were his" not in str(r) for r in trace if r["session"] == "fit")
            assert any("All the Creek ticks were his" in str(r) for r in trace if r["session"] == "pack")
            calls = [r for r in trace if r["role"] == "tool_call"]
            assert {r["tool"] for r in calls} <= {"notes.list", "notes.get", "notes.update"}
            usage = Counter()
            for turn in lines(dest / "model.jsonl"):
                entry, = [msg for msg in turn["messages"] if msg["role"] == "usage"]
                assert entry["thread_model"] == MODEL
                usage.update(entry["cli_totals"])
            assert usage["outputTokens"] == rec["usage"]["output_tokens"]
            assert usage["inputTokens"] == rec["usage"]["input_tokens"] + rec["usage"]["cache_read_input_tokens"]
            assert usage["cachedInputTokens"] == rec["usage"]["cache_read_input_tokens"]
            print(name, grade["score"], "of 10,", len(calls), "calls,", seed, "seed")
        result = subprocess.run(["pale-run", "qualify", "batch", "--out", "qualification.json"],
                                cwd=scratch, capture_output=True)
        assert result.returncode in [0, 1]
        assert read(scratch / "qualification.json") == read(E / "qualification.json")
        print("Reproduced", len(index), "grades and qualification", read(E / "qualification.json")["tasks"])


if __name__ == "__main__":
    audit()
