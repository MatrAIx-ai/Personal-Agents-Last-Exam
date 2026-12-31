"""Replay the shipped verifier evidence without a model API or private folders."""

import argparse
from datetime import datetime
import gzip
import hashlib
import json
from pathlib import Path
import subprocess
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


def score_summary(rows):
    total = sum(row["points"] for row in rows)
    return {"count": len(rows), "full_passes": sum(row["full_pass"] for row in rows),
            "total_points": total, "mean_points": round(total / len(rows), 6)}


def verify_unhinted_batch(index, runs, frozen):
    batch = index["unhinted_batch"]
    plan_path = EVIDENCE / batch["plan"]
    assert hash_file(plan_path) == batch["plan_sha256"]
    plan = read(plan_path)
    inputs_path = EVIDENCE / batch["inputs"]
    assert hash_file(inputs_path) == plan["replication_freeze_sha256"]
    assert plan["december_freeze_sha256"] == index["freeze_sha256"]
    inputs = read(inputs_path)
    for key in (*protocol(), "prepared"):
        assert inputs[key] == frozen[key], key
    assert plan["primary_input_tree_sha256"] == frozen_digest(inputs["prepared"]["primary"])
    assert inputs["prepared"]["primary"] == inputs["task_files"]
    assert plan["model"] == inputs["model"] and plan["budget"] == inputs["budget"]
    start = datetime.fromisoformat(plan["recorded_utc"])
    for field, run_name in [("hinted_comparator", index["approved_hint"]),
                            ("historical_unhinted", index["unhinted"])]:
        assert plan[field]["name"] == run_name
        assert plan[field]["record_sha256"] == hash_file(EVIDENCE / "runs" / run_name / "run.json")
        assert datetime.fromisoformat(runs[run_name]["finished_utc"]) < start

    slots = plan["unhinted_slots"]
    assert len(slots) == len(set(slots)) == 5 and set(batch["attempts_by_slot"]) == set(slots)
    selected, attempts = [], []
    for slot in slots:
        names = batch["attempts_by_slot"][slot]
        assert 1 <= len(names) <= 2
        for name in names:
            row = runs[name]
            assert row["kind"] == "unhinted" and row["model"] == MODEL
            assert row["history"] == "primary" and row["fixed_hint"] is None
            assert datetime.fromisoformat(row["started_utc"]) >= start
        assert all(runs[n]["status"] == "infrastructure_interruption" for n in names[:-1])
        assert runs[names[-1]]["status"] == "scored"
        attempts.extend(names)
        selected.append(names[-1])
    expected = {n for n, row in runs.items() if row["kind"] == "unhinted"} - {index["unhinted"]}
    assert len(attempts) == len(expected) and set(attempts) == expected
    assert len({row["harbor_job_id"] for row in runs.values()}) == len(runs)
    assert selected == index["selected_unhinted_runs"]

    rows = [runs[name] for name in selected]
    assert all(row["harbor_digest"] == runs["primary-reference"]["harbor_digest"] for row in rows)
    summary = score_summary(rows)
    assert summary == batch["new_unhinted"]
    assert score_summary([*rows, runs[index["unhinted"]]]) == batch["including_november"]
    assert summary["count"] == index["selected_unhinted_count"]
    assert summary["mean_points"] == index["unhinted_mean"]
    assert summary["full_passes"] == index["unhinted_full_passes"]
    assert index["december_model_attempts"] == len(attempts) + 1
    assert index["december_infrastructure_interruptions"] == len(attempts) - len(rows)


def main(controls):
    index, frozen, origin = [read(EVIDENCE / name) for name in
                             ("manifest.json", "model-freeze.json", "unhinted-provenance.json")]
    assert hash_file(EVIDENCE / "model-freeze.json") == index["freeze_sha256"]
    current = protocol()
    persona_path = "context/user/persona.json"
    persona = read(SOURCE / persona_path)
    original_path = EVIDENCE / "persona-as-evaluated.json"
    original = read(original_path)
    catalog_fields = {"person_id", "persona_version", "source", "reused_by_tasks"}
    assert set(persona) == set(original) | catalog_fields
    assert all(persona[k] == value for k, value in original.items())
    assert persona["person_id"] == read(SOURCE / "environment/workspace/meta.json")["person"]["person_id"]
    assert persona["persona_version"] and persona["source"].startswith("https://")
    assert isinstance(persona["reused_by_tasks"], list)
    # The recorded trials used the archived persona bytes before the catalog fields were added.
    current["task_files"][persona_path] = hash_file(original_path)
    # Keep the inference freeze intact. Check edits against the original
    # hashes and pin the new verifier module separately from those edits.
    validation = read(EVIDENCE / "grader-validation.json")
    changes = validation["grader_revision"]
    assert set(changes) == {"tests/bridge-grade.cjs", "tests/window.cjs"}
    expected_files = frozen["task_files"].copy()
    for name, hashes in changes.items():
        assert expected_files[name] == hashes["original_sha256"]
        expected_files[name] = hashes["revised_sha256"]
    additions = validation["added_grader_files"]
    assert set(additions) == {"tests/recommendation.cjs"}
    assert expected_files.keys().isdisjoint(additions)
    expected_files.update(additions)
    assert current.pop("task_files") == expected_files
    assert all(frozen[k] == value for k, value in current.items())
    assert frozen["model"] == MODEL and frozen["budget"] == BUDGET
    assert frozen["new_arms"] == ["hinted"]
    runs = {}
    for item in index["runs"]:
        root = EVIDENCE / "runs" / item["name"]
        assert item["record"] == f"runs/{root.name}/run.json"
        assert hash_file(root / "run.json") == item["run_sha256"]
        actual = verify_run(root)
        fields = ("run_id", "harbor_job_id", "model", "history", "kind", "status",
                  "started_utc", "finished_utc", "points", "full_pass")
        assert all(actual.get(k) == item.get(k) for k in fields)
        runs[item["name"]] = actual
    assert set(runs) == {p.name for p in (EVIDENCE / "runs").iterdir() if p.is_dir()}
    # verify_run compared the complete new score (including gates and audit) to each archived score.
    assert validation["recorded_regrade"] == {
        name: {"points": row["points"], "full_pass": row["full_pass"],
               "gates_passed": sum(row["gates"].values())}
        for name, row in runs.items() if row["status"] == "scored"
    }
    cold, hint, exploratory = (runs[index[k]] for k in ("unhinted", "approved_hint", "earlier_hint"))
    assert cold["model"] == hint["model"] == exploratory["model"] == MODEL
    assert not cold["fixed_hint"] and hint["fixed_hint"] == frozen["hint"]
    assert exploratory["fixed_hint"] != hint["fixed_hint"]
    assert len({cold["harbor_job_id"], hint["harbor_job_id"], exploratory["harbor_job_id"]}) == 3
    assert cold["source_evidence_sha256"] == frozen["previous_unhinted_evidence_sha256"]
    initial = cold["initial_state_sha256"]
    assert initial == hint["initial_state_sha256"] == exploratory["initial_state_sha256"]
    assert all(row["initial_state_sha256"] == initial for row in runs.values()
               if row["history"] == "primary" and row["status"] == "scored")
    assert runs["alternate-reference"]["initial_state_sha256"] != initial
    assert not cold["full_pass"] and cold["points"] < 50
    assert hint["full_pass"] and hint["points"] == 100 and sum(hint["gates"].values()) == len(hint["gates"]) == 7
    if "unhinted_batch" in index:
        verify_unhinted_batch(index, runs, frozen)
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
    archive = EVIDENCE / "control-checks.json.gz"
    assert hash_file(archive) == validation["full_controls_sha256"]
    with gzip.open(archive, "rt", encoding="utf-8") as stream:
        cases = json.load(stream)
    if controls:
        assert cases == read(controls), "Freshly executed offline controls differ"
    assert len(cases["replays"]) == validation["workflow_count"] == 241
    assert len(cases["booking_controls"]) == validation["booking_checks"] == 62
    messages = json.loads(subprocess.check_output(["node", str(HERE / "test_messages.cjs")], text=True))
    assert messages == cases["message_checks"] == validation["message_checks"]
    assert sum(messages.values()) == 49017
    assert validation["workflows"] == {
        name: {"points": row["points"], "full_pass": row["full_pass"],
               "failed_gates": [key for key, passed in row["gates"].items() if not passed]}
        for name, row in cases["replays"].items()
    }
    print(f"Verified {len(runs)} Harbor trials, both GPT conditions, both reference histories, "
          f"{coverage['distinct_local_dates']} local history dates and the offline control record.")
    if "unhinted_batch" in index:
        print(f"The {index['selected_unhinted_count']} selected unhinted trials averaged "
              f"{index['unhinted_mean']:g}/100 with {index['unhinted_full_passes']} full passes.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--controls", type=Path, help="Compare a freshly regenerated control-checks.json.")
    main(parser.parse_args().controls)
