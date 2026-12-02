"""Replay the shipped verifier evidence without a model API or private folders."""

import argparse
import gzip
import hashlib
import json
from pathlib import Path
import tempfile

from history import report as history_report
from record_run import compare_grader, verify_dialogue
from study import BUDGET, HERE, MODEL, PACKAGE, PHASES, SOURCE, hash_file, protocol, read


EVIDENCE = PACKAGE / "demo" / SOURCE.name / "evidence"


def frozen_digest(file_hashes):
    digest = hashlib.sha256()
    for name, sha in sorted(file_hashes.items()):
        digest.update(name.encode() + b"\0")
        digest.update(bytes.fromhex(sha))
    return digest.hexdigest()


def verify_run(root):
    record = read(root / "run.json")
    assert record["files"] == {p.name: hash_file(p) for p in sorted(root.iterdir())
                                if p.is_file() and p.name != "run.json"}
    if record["status"] == "infrastructure_interruption":
        assert record["exceptions"] and "points" not in record
        return record
    assert record["status"] == "scored" and record["sessions"] == list(PHASES)
    with gzip.open(root / "trace.json.gz", "rb") as stream:
        raw = stream.read()
    assert hashlib.sha256(raw).hexdigest() == record["source_evidence_sha256"]
    world, score = json.loads(raw), read(root / "score.json")
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / "world.json"
        path.write_bytes(raw)
        compare_grader(path, score)
    for field in ("points", "normalized", "gates", "checkpoints", "full_pass"):
        assert record[field] == score[field], (root.name, field)
    assert record["initial_state_sha256"] == hashlib.sha256(
        json.dumps(world["initial"], sort_keys=True, ensure_ascii=False).encode()).hexdigest()
    if record["model"]:
        streams = []
        for phase in PHASES:
            with gzip.open(root / (phase + ".jsonl.gz"), "rt", encoding="utf-8") as stream:
                streams.append([json.loads(line) for line in stream])
        verify_dialogue(streams, world, record["fixed_hint"])
        turns = [e for rows in streams for e in rows if e.get("role") == "assistant"]
        assert record["responses"] == len(turns)
        for field, total in record["usage"].items():
            assert sum((r.get("usage") or {}).get(field) or 0 for r in turns) == total
    return record


def main(controls):
    index, frozen, origin = [read(EVIDENCE / name) for name in
                             ("manifest.json", "model-freeze.json", "unhinted-provenance.json")]
    assert hash_file(EVIDENCE / "model-freeze.json") == index["freeze_sha256"]
    assert all(frozen[k] == value for k, value in protocol().items())
    assert frozen["model"] == MODEL and frozen["budget"] == BUDGET
    assert frozen["new_arms"] == ["hinted"]
    runs = {}
    for item in index["runs"]:
        root = EVIDENCE / "runs" / item["name"]
        assert hash_file(root / "run.json") == item["run_sha256"]
        actual = verify_run(root)
        assert all(actual.get(k) == item.get(k) for k in ("kind","status","points","full_pass"))
        runs[item["name"]] = actual
    assert set(runs) == {p.name for p in (EVIDENCE / "runs").iterdir() if p.is_dir()}
    cold, hint, exploratory = (runs[index[k]] for k in ("unhinted", "approved_hint", "earlier_hint"))
    assert cold["model"] == hint["model"] == exploratory["model"] == MODEL
    assert not cold["fixed_hint"] and hint["fixed_hint"] == frozen["hint"]
    assert exploratory["fixed_hint"] != hint["fixed_hint"]
    assert len({cold["harbor_job_id"], hint["harbor_job_id"], exploratory["harbor_job_id"]}) == 3
    assert cold["source_evidence_sha256"] == frozen["previous_unhinted_evidence_sha256"]
    initial = cold["initial_state_sha256"]
    assert initial == hint["initial_state_sha256"] == exploratory["initial_state_sha256"]
    assert all(row["initial_state_sha256"] == initial for row in runs.values() if row["history"] == "primary")
    assert runs["alternate-reference"]["initial_state_sha256"] != initial
    assert not cold["full_pass"] and cold["points"] < 50
    assert hint["full_pass"] and hint["points"] == 100 and sum(hint["gates"].values()) == len(hint["gates"]) == 7
    assert runs["primary-reference"]["full_pass"] and runs["alternate-reference"]["full_pass"]
    assert runs["primary-nop"]["points"] == 0
    old_hashes = dict(frozen["task_files"])
    old_hashes["tests/hints.md"] = hashlib.sha256((exploratory["fixed_hint"] + "\n").encode()).hexdigest()
    assert old_hashes["tests/hints.md"] != frozen["task_files"]["tests/hints.md"]
    assert frozen_digest(old_hashes) == origin["historical_primary_tree_sha256"]
    assert origin["historical_model_adapter_sha256"] == hash_file(HERE / "packet_agent.py")
    assert origin["historical_gpt_transport_sha256"] == hash_file(HERE / "gateway_transport.py")
    assert origin["historical_world_sha256"] == cold["source_evidence_sha256"]
    for phase, digest in origin["historical_provider_logs_sha256"].items():
        assert digest == cold["original_provider_sha256"][phase]
    coverage = history_report(EVIDENCE / "runs" / index["unhinted"] / "trace.json.gz")
    assert coverage == read(EVIDENCE / "history-coverage.json")
    with gzip.open(EVIDENCE / "control-checks.json.gz", "rt", encoding="utf-8") as stream:
        cases = json.load(stream)
    if controls:
        assert cases == read(controls), "Freshly executed offline controls differ"
    assert len(cases["replays"]) == 21 and len(cases["booking_controls"]) == 62
    print(f"Verified {len(runs)} Harbor trials, both GPT conditions, both reference histories, "
          f"{coverage['distinct_local_dates']} local history dates and the offline control record.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--controls", type=Path, help="Compare a freshly regenerated control-checks.json.")
    main(parser.parse_args().controls)
