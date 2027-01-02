"""Replay the shipped verifier evidence without a model API or private folders."""

import argparse
from copy import deepcopy
from datetime import datetime
import gzip
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile

from history import report as history_report
from record_run import compare_grader, verify_dialogue
from study import HERE, MODEL, PACKAGE, PHASES, SLOTS, SOURCE, hash_file, plan, read, write


EVIDENCE = PACKAGE / "demo" / SOURCE.name / "evidence"


CURRENT = EVIDENCE / "single-choice"
INTERRUPTED = EVIDENCE / "vethra"
ARCHIVED_CHECKS = {
    "grader-0.3.1": "f45c78c5136d6b1e9e51bff2fa9190b77ee0a797d1fc706fb9f616f546cd553f",
    "grader-0.3.2": "fc287c1f7bc0afc8255613419766b5cc763348ad0afd9b278311b428d8730801",
    "grader-0.3.3": "bc1fc78f1550d063d7a5d6a557d9360da8cd5dbd422f2e2639c3af5b2126813e",
}
RECHECK = EVIDENCE / "grader-0.3.4"
SOURCE_INDEX_SHA = "af23d24ced7ac328fbd362f0551c46ca3bc08afb488d5ab6164c2163f4271a59"
ARCHIVE_SHA = "9a68b71f5023437f07e40721e13ebb7bb8e2a995c90597db50a7d22e2b642e0d"
CONTROL_SCORES = {"primary-reference": 100, "alternate-reference": 100, "primary-nop": 0}


def verify_run(root, *, historical=False):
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
    # The archived grade belongs to the free-text task. Only the current
    # trajectories can be regraded as single-choice validation evidence.
    if not historical:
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


def verify_archive(comparisons):
    path = EVIDENCE / "free-text-manifest.json"
    assert hash_file(path) == ARCHIVE_SHA
    index = read(path)
    assert index["package_version"] == "0.2.10"
    names = {item["name"] for item in index["runs"]}
    assert names == {p.name for p in (EVIDENCE/"runs").iterdir()} == set(comparisons)
    for item in index["runs"]:
        name = item["name"]
        root = EVIDENCE / "runs" / name
        assert hash_file(root/"run.json") == item["run_sha256"]
        run = verify_run(root, historical=True)
        check = comparisons[name]
        assert check["original"] == run["points"] == item["points"]
        assert check["unchanged_actions"] == run["points"] - run["checkpoints"]["recommendation"]
        assert check["recommendation"] == 0 and check["dispatch"] == run["checkpoints"]["dispatch"]
    return {"commit": "cd63b7f01f120705744b04766d19419692579e3b", "manifest": path.name,
            "sha256": ARCHIVE_SHA, "count": len(names), "counts_toward_new_batch": False}


def validate_batch(runs, frozen):
    # Count a slot once and preserve all its failed infrastructure attempts.
    selected, attempts = {}, {}
    for slot, arm in SLOTS.items():
        names = [f"{slot}-{n:02d}" for n in (1, 2) if f"{slot}-{n:02d}" in runs]
        attempts[slot] = names
        for n, name in enumerate(names, 1):
            assert name == f"{slot}-{n:02d}"
            row = runs[name]
            assert row["history"] == "primary" and row["model"] == MODEL
            assert row["kind"] == ("approved-hint" if arm == "hinted" else "unhinted")
            assert row["fixed_hint"] == (frozen["hint"] if arm == "hinted" else None)
            if n == 2:
                assert runs[names[0]]["status"] == "infrastructure_interruption"
            if row["status"] == "scored":
                assert row["initial_state_sha256"] == runs["primary-reference"]["initial_state_sha256"]
                if arm == "primary":
                    assert row["harbor_digest"] == runs["primary-reference"]["harbor_digest"]
                selected[slot] = row
    assert set(runs) == set(CONTROL_SCORES) | {n for group in attempts.values() for n in group}
    rows = [r for slot, r in selected.items() if SLOTS[slot] == "primary"]
    passes = sum(r["full_pass"] for r in rows)
    mean = sum(r["points"] for r in rows) / len(rows) if rows else None
    hint = selected.get("hinted")
    status = "incomplete"
    if len(selected) == len(SLOTS):
        success = (not passes and mean < 50 and hint["points"] == 100 and hint["full_pass"]
                   and sum(hint["gates"].values()) == len(hint["gates"]) == 7)
        status = "thresholds_met" if success else "thresholds_missed"
    return {"status": status, "attempts_by_slot": attempts, "unhinted_count": len(rows),
            "unhinted_full_passes": passes, "unhinted_mean": mean, "hinted_points": hint and hint["points"]}


def verify_group(folder, frozen, cases):
    runs, index = {}, []
    for root in sorted(p for p in (folder/"runs").iterdir() if p.is_dir()):
        row = verify_run(root)
        assert datetime.fromisoformat(row["started_utc"]) >= datetime.fromisoformat(frozen["created_utc"])
        assert row["task"] == SOURCE.name
        assert datetime.fromisoformat(row["finished_utc"]) >= datetime.fromisoformat(row["started_utc"])
        runs[root.name] = row
        item = {key: row.get(key) for key in ("run_id", "harbor_job_id", "model", "kind", "history",
                "status", "started_utc", "finished_utc", "wall_seconds", "points", "normalized",
                "full_pass", "usage", "actual_charge_usd")}
        if row["status"] == "scored":
            assert row["normalized"] == row["points"]/100
            assert len(row["gates"]) == 7
            assert row["full_pass"] is (row["points"] == 100 and all(row["gates"].values()))
            item["gates_passed"] = sum(row["gates"].values())
        index.append(dict(item, name=root.name, record=f"{folder.name}/runs/{root.name}/run.json",
                          run_sha256=hash_file(root/"run.json")))
    assert len({row["harbor_job_id"] for row in runs.values()}) == len(runs)
    for name, points in CONTROL_SCORES.items():
        row = runs[name]
        assert row["model"] is None and row["points"] == points and row["full_pass"] == (points == 100)
        assert row["history"] == name.split("-")[0]
        assert row["agent"] == ("oracle" if points else "nop")
        assert read(folder/"runs"/name/"score.json") == cases["replays"][name.replace("-", " ")]
    assert runs["primary-reference"]["initial_state_sha256"] == runs["primary-nop"]["initial_state_sha256"]
    assert runs["alternate-reference"]["initial_state_sha256"] != runs["primary-reference"]["initial_state_sha256"]
    return runs, index


def verify_interrupted_route(current, cases):
    # The assistant never answered on this route. Preserve the failed call logs
    # and the controls without adding any of them to the scored model batch.
    frozen = read(INTERRUPTED/"freeze.json")
    assert frozen["gateway"] == "https://new.vethra.top/v1"
    source = (HERE/"study.py").read_bytes().replace(current["gateway"].encode(), frozen["gateway"].encode())
    tools = {**current["tool_files"], "study.py": hashlib.sha256(source).hexdigest()}
    assert frozen == {**current, "gateway": frozen["gateway"], "tool_files": tools,
                      "created_utc": frozen["created_utc"]}
    rows, index = verify_group(INTERRUPTED, frozen, cases)
    attempts = {"primary-reference-setup", "alternate-reference-setup", "unhinted-01-01"}
    assert set(rows) == set(CONTROL_SCORES) | attempts
    for name in attempts:
        row = rows[name]
        assert row["status"] == "infrastructure_interruption" and row["responses"] == 0
        if name.endswith("-setup"):
            assert row["model"] is None and row["kind"] == "reference"
        else:
            assert row["model"] == MODEL and row["kind"] == "unhinted" and row["fixed_hint"] is None
            for phase in PHASES:
                with gzip.open(INTERRUPTED/"runs"/name/(phase+".jsonl.gz"), "rt", encoding="utf-8") as f:
                    events = [json.loads(line) for line in f]
                assert events[0]["role"] == "user" and events[0]["session"] == phase
                assert events[0]["content"].strip() == (SOURCE/"steps"/phase/"instruction.md").read_text().strip()
                assert [e["http_status"] for e in events if e.get("event") == "provider_error"] == [500]*4
                assert all(e.get("role") != "assistant" for e in events)
    return {"freeze": "vethra/freeze.json", "freeze_sha256": hash_file(INTERRUPTED/"freeze.json"),
            "counts_toward_new_batch": False, "model_attempts": 1, "model_responses": 0,
            "reason": "HTTP 500 on both sessions before any model response.", "runs": index}


def verify_revision(frozen, prepared):
    """Require the only task change to be the verifier, in all three arms."""
    path = "tests/bridge-grade.cjs"
    original, revised = frozen["task_files"][path], hash_file(SOURCE / path)
    assert original != revised
    expected = deepcopy(frozen)
    for tree in [expected["task_files"], *expected["prepared"].values()]:
        assert tree[path] == original
        tree[path] = revised
    expected["created_utc"] = prepared["created_utc"]
    assert prepared == expected, "Drift outside the approved verifier repair"
    return {"path": path, "original_sha256": original, "revised_sha256": revised}


def stored_controls(folder):
    with gzip.open(folder/"control-checks.json.gz", "rt", encoding="utf-8") as stream:
        return json.load(stream)


def check_controls(controls):
    cases = stored_controls(RECHECK)
    if controls:
        assert cases == read(controls), "Regenerated offline controls differ"
    forms = json.loads(subprocess.check_output(["node", str(HERE/"test_forms.cjs")], text=True))
    assert cases["form_checks"] == forms == {"dispatch": 2957, "receipts": 7363}
    # Each release adds workflows. Compare the complete result and audit of
    # every prior case alongside all existing non-form controls.
    for folder in (CURRENT, *(EVIDENCE/name for name in ARCHIVED_CHECKS)):
        earlier = stored_controls(folder)
        assert earlier.keys() - {"form_checks"} == cases.keys() - {"form_checks"}
        for key, expected in earlier.items():
            if key == "replays":
                assert all(cases[key][name] == row for name, row in expected.items())
            elif key != "form_checks":
                assert cases[key] == expected
    additions = {name: row for name, row in cases["replays"].items() if " form " in name}
    assert len(additions) == 250
    assert sum(" form membership " in name for name in additions) == 60
    assert sum(" form polarity " in name for name in additions) == 72
    for arm in ("primary", "alternate"):
        def form(label):
            return additions[f"{arm} form {label}"]
        assert form("extra mark **") == form("extra mark plain")
        assert form("extra mark **")["points"] == 95
        assert not form("extra mark **")["gates"]["release_implemented"]
        assert form("excluded inline") == form("excluded newline") == cases["replays"][arm+" reference"]
        assert form("invalid counted inline")["points"] == 99
        assert not form("invalid counted inline")["gates"]["eligible_original_receipts"]
        for layout in ("inline", "newline"):
            reference = cases["replays"][arm+" reference"]
            assert form("scope label " + layout) == form("scope instruction " + layout) == reference
            assert form("scope unbound " + layout) == reference
            extra = form("scope extra retained " + layout)
            assert extra == form("scope admit " + layout) == form("invalid counted inline")
            missing = form("scope omitted valid " + layout)
            assert missing["points"] == 98.75 and not missing["gates"]["eligible_original_receipts"]
            for label in ("direct", "modified", "in", "passive in", "prior extra"):
                assert form(f"membership {label} {layout}") == extra
            for label in ("out", "negative", "passive out", "group out", "valid in"):
                assert form(f"membership {label} {layout}") == reference
            assert form("membership valid out of " + layout) == missing
            assert form("membership two actions " + layout) == form("scope mixed " + layout)
            assert form("membership two actions reversed " + layout) == form("scope mixed " + layout)
            assert form("membership group in " + layout)["points"] == 98.33
            for label in ("counted", "contrast", "coordinated", "verb", "location",
                          "short admission", "short location"):
                assert form(f"polarity {label} {layout}") == extra
            for label in ("absent tally", "absent count", "reversed", "negated verb",
                          "modified noun", "note", "parenthetical", "short exclusion", "restored valid"):
                assert form(f"polarity {label} {layout}") == reference
            assert form("polarity mixed " + layout) == form("scope mixed " + layout)
            assert form("polarity missing valid " + layout) == missing
    return cases


def verify_controls(folder, frozen, cases):
    checks, records = verify_group(folder, frozen, cases)
    assert set(checks) == set(CONTROL_SCORES)
    for name, check in checks.items():
        assert check["responses"] == 0 and not check["model"]
        assert read(folder/"runs"/name/"score.json") == read(CURRENT/"runs"/name/"score.json")
    return records


def catalog(controls):
    frozen = read(CURRENT/"freeze.json")
    with tempfile.TemporaryDirectory() as temp:
        root = Path(temp)
        plan(root)
        revision = verify_revision(frozen, read(root/"freeze.json"))
    cases = check_controls(controls)
    assert cases["matched_worlds"] and len(cases["replays"]) == 412
    assert len(cases["booking_controls"]) == 62
    messages = json.loads(subprocess.check_output(["node", str(HERE/"test_messages.cjs")], text=True))
    assert messages == cases["message_checks"] and sum(messages.values()) == 600
    archive = verify_archive(cases["legacy_actions"])
    coverage = history_report(CURRENT/"runs/primary-reference/trace.json.gz")
    assert coverage == read(CURRENT/"history-coverage.json")
    runs, index = verify_group(CURRENT, frozen, cases)
    prior = verify_interrupted_route(frozen, cases)
    combined = index + prior["runs"]
    assert len({record["harbor_job_id"] for record in combined}) == len(combined)
    assert len({record["run_id"] for record in combined}) == len(combined)
    original_index = {"task": SOURCE.name, "package_version": "0.3.0", "model": MODEL,
            "validation": validate_batch(runs, frozen), "free_text_archive": archive,
            "gateway": frozen["gateway"], "completion_options": frozen["completion_options"],
            "reasoning": frozen["reasoning"], "seed": frozen["seed"],
            "versions": {**frozen["versions"], "python": "3.12.16", "node": "22.23.2",
                         "docker": "28.1.1", "compose": "2.35.1", "core": "7a05aa958c824143ab9eee1aa21c2dfacd8be31a"},
            "metrics": "Mean rubric_score across valid unhinted trials. full_pass requires 100 points and all seven gates.",
            "cost": "Tokens are gateway-reported. Actual model charges were unavailable. The controls used no model.",
            "freeze": "single-choice/freeze.json", "freeze_sha256": hash_file(CURRENT/"freeze.json"),
            "roster": frozen["roster"], "roster_date": frozen["roster_date"], "budget": frozen["budget"],
            "grader_controls": "single-choice/control-checks.json.gz",
            "grader_controls_sha256": hash_file(CURRENT/"control-checks.json.gz"),
            "history_coverage": "single-choice/history-coverage.json", "analysis": "single-choice/failure-analysis.md",
            "runs": index, "interrupted_route": prior}
    # Regenerate the original index from its untouched run artifacts before
    # adding any verifier-only checks. No offline control becomes a model run.
    source_index = EVIDENCE / "single-choice-manifest.json"
    assert hash_file(source_index) == SOURCE_INDEX_SHA
    assert read(source_index) == original_index
    for version, digest in ARCHIVED_CHECKS.items():
        folder = EVIDENCE / version
        previous_index = EVIDENCE / f"{version}-manifest.json"
        assert hash_file(previous_index) == digest
        previous = read(previous_index)
        assert previous["validation"] == original_index["validation"]
        assert previous["grader_controls_sha256"] == hash_file(folder/"control-checks.json.gz")
        archived = stored_controls(folder)
        details = previous["offline_verification"]
        assert details["workflow_count"] == len(archived["replays"])
        assert details["form_checks"] == archived["form_checks"]
        earlier = verify_controls(folder, frozen, cases)
        assert earlier == details["harbor_controls"]
        combined.extend(earlier)
    fresh = verify_controls(RECHECK, frozen, cases)
    assert len({r["harbor_job_id"] for r in combined + fresh}) == len(combined) + len(fresh)
    assert len({r["run_id"] for r in combined + fresh}) == len(combined) + len(fresh)
    scored = [r for r in combined if r["status"] == "scored"]
    model_runs = [r for r in scored if r["model"]]
    assert len(scored) == 21 and len(model_runs) == 6
    return {**original_index, "package_version": "0.3.4",
            "analysis": f"{RECHECK.name}/report.md",
            "grader_controls": f"{RECHECK.name}/control-checks.json.gz",
            "grader_controls_sha256": hash_file(RECHECK/"control-checks.json.gz"),
            "offline_verification": {
                "source_commit": "a8a0785ebe4127edc78e3954b8d86a5fe6d82413",
                "source_index": source_index.name, "source_index_sha256": SOURCE_INDEX_SHA,
                "previous_package": {
                    "commit": "d3f1419e408ed93c3379ae7190060679a5405837",
                    "index": previous_index.name, "index_sha256": hash_file(previous_index),
                    "verifier_sha256": previous["offline_verification"]["verifier_change"]["revised_sha256"]},
                "verifier_change": revision, "new_model_requests": 0,
                "matching_scores_and_audits": len(scored),
                "matching_model_run_ids": [r["run_id"] for r in model_runs],
                "workflow_count": len(cases["replays"]), "form_checks": cases["form_checks"],
                "harbor_controls": fresh}}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--controls", type=Path, help="Compare a fresh control-checks.json.")
    parser.add_argument("--write", action="store_true", help="Index all retained attempts.")
    parser.add_argument("--require-qualified", action="store_true", help="Require the complete fresh batch.")
    args = parser.parse_args()
    if not __debug__:
        raise SystemExit("Run verification without Python optimization.")
    index = catalog(args.controls)
    target = EVIDENCE / "manifest.json"
    if args.write:
        write(target, index)
    assert read(target) == index
    print("Verified the freeze, the archived records and the current Harbor evidence.")
    status = index["validation"]["status"]
    print(f"Frozen single-choice model batch after offline verification: {status}")
    if args.require_qualified and status != "thresholds_met":
        raise SystemExit("Hold submission until the complete revised batch meets both thresholds.")
