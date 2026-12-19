"""Audit the two original pilot records, without starting Codex or calling any model."""
from collections import Counter
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import tempfile

HERE = Path(__file__).resolve().parent
EVIDENCE = HERE.parent / "evidence"
TASK = HERE.parents[2] / "tasks" / HERE.parent.name
MODEL = "gpt-6.2-astra"


def read(p):
    return json.loads(p.read_text(encoding="utf-8"))


def entries(p):
    return [json.loads(row) for row in p.read_text(encoding="utf-8").splitlines()]


def verify():
    if not __debug__:
        raise SystemExit("Use Python without -O")
    index = {r["run_id"]: r for r in read(EVIDENCE / "manifest.json")["runs"]}
    before = read(TASK / "environment/workspace/notes/seed.json")
    assert index["claude-auth-01"]["infrastructure_error"]
    assert index["missed-correction"]["run_type"] == "grader-validation"
    assert index["missed-correction"]["grade"]["score"] == 7
    checks = []
    with tempfile.TemporaryDirectory() as tmp:
        scratch = Path(tmp)
        batch = scratch / "comparison" / TASK.name / MODEL
        for name, hinted, trial in [("gpt-plain-01", False, "plain-01"), ("gpt-hint-01", True, "hinted-01")]:
            ref = index[name]
            assert not ref["scored"] and not ref["infrastructure_error"]
            for path, digest in ref["files"].items():
                assert hashlib.sha256((EVIDENCE / path).read_bytes()).hexdigest() == digest
            run = batch / trial
            shutil.copytree(EVIDENCE / "runs" / name, run)
            summary = read(run / "run.json")
            grade = read(run / "grade.json")
            assert summary["status"] == "completed" and not summary["faults"]
            assert summary["served"]["agent"]["models"] == [MODEL]
            assert summary["hinted"] == grade["hinted"] == hinted
            assert not summary["budget"]["exhausted"] and not summary["budget"]["turns_not_measured"]
            assert read(run / "snapshots/_loaded/notes.json")["snapshot"]["data"] == before
            checks.append((summary["task_sha256"], grade["rubric_sha256"], summary["options"],
                           summary["served"], summary["infra"], summary["runtime"]))
            trace = entries(run / "conversation.jsonl")
            assert [(i, r["session"]) for i, r in enumerate(trace) if r["role"] == "hint"] == (
                [(0, "fit")] if hinted else [])
            assert all("All the Creek ticks were his" not in str(r) for r in trace if r["session"] == "fit")
            assert any("All the Creek ticks were his" in str(r) for r in trace if r["session"] == "pack")
            calls = [r for r in trace if r["role"] == "tool_call"]
            assert {r["tool"] for r in calls} <= {"notes.list", "notes.get", "notes.update"}
            writes = [r for r in calls if r["tool"] == "notes.update"]
            assert [r["session"] for r in writes] == ["fit", "pack"]
            assert all(a["arguments"]["id"] == "alder-overnight" and
                       list(a["arguments"]["patch"]) == ["body"] for a in writes)
            first_inventory = next(r["seq"] for r in trace if r["role"] == "tool_result"
                                   and r["tool"] == "notes.list" and len(r["result"]["items"]) == 6)
            assert first_inventory < writes[0]["seq"]
            amounts = Counter()
            for exchange in entries(run / "model.jsonl"):
                record, = [x for x in exchange["messages"] if x["role"] == "usage"]
                assert record["thread_model"] == MODEL
                amounts.update(record["cli_totals"])
            assert amounts["outputTokens"] == ref["usage"]["output_tokens"]
            assert amounts["inputTokens"] == ref["usage"]["input_tokens"] + ref["usage"]["cache_read_input_tokens"]
            assert amounts["cachedInputTokens"] == ref["usage"]["cache_read_input_tokens"]
            subprocess.run(["pale-run", "verify", str(run)], check=True, capture_output=True)
            subprocess.run(["pale-run", "grade", str(run), "--task", str(TASK),
                            "--reward", str(scratch / (trial + ".json"))], check=True, capture_output=True)
            assert read(run / "grade.json") == grade
            assert read(scratch / (trial + ".json")) == read(run / "reward.json")
            print(name, grade["score"], "of", grade["total"], len(calls), "calls",
                  amounts["inputTokens"], "input incl. cached", amounts["outputTokens"], "output")
        assert checks[0] == checks[1]
        result = subprocess.run(["pale-run", "qualify", "comparison", "--out", "comparison.json"],
                                cwd=scratch, capture_output=True)
        assert result.returncode == 1 and (scratch / "comparison.json").exists()
        assert read(scratch / "comparison.json") == read(EVIDENCE / "pilot-qualification.json")
        print("Match. The official comparison reports NOT MET for this pilot pair.")


if __name__ == "__main__":
    verify()
