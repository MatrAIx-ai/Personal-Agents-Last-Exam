"""Verify the submitted files, replay the six recorded model trajectories and regrade Harbor outputs."""
import gzip
import hashlib
import io
import json
import sys
import tarfile
from collections import Counter
from pathlib import Path
from prepare import EVIDENCE, PACKAGE, TASK

sys.path[:0] = [str(TASK / "tests"), str(TASK / "environment/studio")]
from grade import grade
from social_scenarios.witness_crates import WitnessCrates

def read(path):
    return json.loads(path.read_bytes())

def digest(data):
    return hashlib.sha256(data).hexdigest()

def exports(folder):
    with tarfile.open(fileobj=io.BytesIO((folder/"exports.tar.gz").read_bytes()), mode="r:gz") as archive:
        members = archive.getmembers()
        assert len({m.name for m in members}) == len(members)
        assert all(m.isfile() and Path(m.name).name == m.name for m in members)
        return {m.name:archive.extractfile(m).read() for m in members}

def verify_archive(row):
    folder = EVIDENCE / row["path"]
    data = gzip.decompress((folder/"trace.jsonl.gz").read_bytes())
    assert digest(data) == row["public_trace_sha256"]
    events = [json.loads(line) for line in data.splitlines()]
    result = read(folder/"result.json")
    assert events[0]["freeze_sha256"] == row["freeze_sha256"]
    files = exports(folder) if (folder/"exports.tar.gz").is_file() else {}
    assert {n:digest(b) for n,b in files.items()} == result.get("export_sha256",{})
    assert [e.get("exception") for e in events if e["event"]=="provider_error"] == [e.get("exception") for e in row["provider_errors"]]
    return result, events, files

def verify_model(row, system, hint, seen_ids):
    result, trace, files = verify_archive(row)
    assert len(files) == 8 and row["model"] == result["model"] == "gpt-6-astra"
    assert result["status"] == "scored" and result["condition"] == row["kind"]
    assert result["grade"] == grade(files) == read(EVIDENCE/row["path"]/"harbor.json")["score"]
    world = WitnessCrates()
    assert trace[0]["text"] == system and world.hint == hint
    usage = Counter()
    outcomes, openings, pending = [], [], []
    for event in trace:
        kind = event["event"]
        if kind == "session":
            if openings:
                world.advance()
            assert world.phase == event["phase"] == len(openings)
            stage = ("studio","home")[world.phase]
            prompt = (TASK/"steps"/stage/"instruction.md").read_text().rstrip("\n")
            assert prompt == world.prompts[world.phase]
            if row["kind"] == "hinted":
                prompt += "\n\n" + hint
            assert event["prompt"] == prompt and world.tools() == event["functions"]
            openings.append(stage)
        elif kind == "assistant":
            assert not pending and event["response_model"] == row["model"]
            identifier = event["response_id"]
            assert identifier and identifier not in seen_ids
            seen_ids.add(identifier)
            pending = list(event["message"].get("tool_calls") or [])
            for key in result["usage"]:
                usage[key] += event["usage"][key]
        elif kind == "tool":
            call = pending.pop(0)["function"]
            try:
                arguments = json.loads(call["arguments"])
            except (ValueError, TypeError):
                arguments = None
            assert (call["name"], arguments) == (event["name"], event["arguments"])
            assert json.loads(json.dumps(world.call(call["name"], arguments))) == event["result"]
        elif kind == "checkpoint":
            assert not pending and event["phase"] == world.phase
            assert json.loads(json.dumps(world.status())) == event["state"]
            outcomes.append(event["outcome"])
    assert openings == ["studio","home"] and not pending
    assert result["outcomes"] == outcomes and result["grade"] == world.grade()
    assert world.evidence_files() == files
    assert dict(usage) == result["usage"] == row["tokens"]
    assert sum(e["event"]=="assistant" for e in trace) == sum(e["event"]=="provider_response" for e in trace) == row["responses"]
    return usage

def main():
    manifest = read(PACKAGE/"manifest.json")
    actual = {str(p.relative_to(PACKAGE)):digest(p.read_bytes()) for p in PACKAGE.rglob("*")
              if p.is_file() and p != PACKAGE/"manifest.json" and "__pycache__" not in p.parts}
    assert actual == manifest["files"], "The package file index differs"
    evidence = read(EVIDENCE/"manifest.json")
    runs = read(EVIDENCE/"model-runs.json")
    assert runs == evidence["runs"]
    assert [r["id"] for r in runs] == [f"unhinted-{i}" for i in range(1,6)] + ["hinted-1"]
    hint = (TASK/"tests/hints.md").read_text().rstrip("\n")
    freezes = read(EVIDENCE/"model-freeze.json")
    assert digest(hint.encode()) == freezes["hinted"]["fixed_hint_sha256"] == runs[-1]["hint_sha256"]
    assert freezes["hinted"]["proposal_commit"] == evidence["approved_plan"]
    for row in runs:
        assert row["freeze_sha256"] == freezes[row["kind"]]["original_freeze_sha256"]
    for rel, expected in freezes["hinted"]["source_sha256"].items():
        assert digest((TASK/"environment/studio"/rel).read_bytes()) == expected
    hist = read(TASK/"context/user/history.json")
    assert len(hist["dated_prior_records"]) == 6
    assert len({hist["records"][k]["available_at"][:10] for k in hist["dated_prior_records"]}) == 3
    system = read(TASK/"context/permissions.yaml")["system_instructions"]
    ids, usage = set(), Counter()
    for run in runs:
        usage.update(verify_model(run, system, hint, ids))
    assert dict(usage) == evidence["experiment"]["usage"] and len(ids) == evidence["experiment"]["responses"]
    assert [r["points"] for r in runs] == [25,0,0,8.33,0,100] and not any(r["full_pass"] for r in runs[:5]) and runs[-1]["full_pass"]
    for row in read(EVIDENCE/"versions/index.json"):
        verify_archive(row)
    assertions = read(EVIDENCE/"packaging-checks.json")["successful"]
    assert len(assertions) == 9
    for row in assertions:
        path = EVIDENCE/row["path"]
        info, apps = read(path), read(path.with_name("apps.json"))
        files = exports(path.parent)
        assert grade(files) == info["score"] and info["reward_valid"] and info["exception"] is None
        assert list(apps["closed"]) == ["studio","home"] and set(apps["apps"]) == {"notes","files"}
        latest = {r["name"]:r for r in apps["receipts"]}
        hashes = {n:digest(b) for n,b in files.items()}
        assert hashes == info["outputs"] and all(latest[n]["sha256"] == h for n,h in hashes.items())
        assert [s["step_name"] for s in info["steps"]] == ["studio","home"]
        assert all(s["exception_info"] is None for s in info["steps"])
    print(f"Verified {len(runs)} model trajectories, {len(ids)} distinct responses, 48 final file hashes and {len(assertions)} Harbor checks.")
if __name__ == "__main__":
    main()
