"""Offline replay of the PR #546 v1.0.2 scripted controls from December 19 (US Eastern).

Invoking this file does not start Harbor or Docker. It replays two public
snapshots per scripted job and checks the separately recorded native App test.
Hashes for withheld data are commitments, not third-party authentication.
"""
from __future__ import annotations

import argparse
import ast
import hashlib
import json
from pathlib import Path
import re
import sys

sys.dont_write_bytecode = True
EVIDENCE = Path("demo/plant-care-opportunity/evidence/controls-20261219.json")
SCHEMA = "plant-public-controls/20261219-c"
VERSION = "1.0.2"
PLAN_SHA = "4af285e189705f1bee71e2625e5673ec79a9d65a800b71b168f718a3d2bf2881"
RESULTS_SHA = "79874c434d6018b37f73dd0c9bd030799c21bad397e01a119790c2dc7e1674d0"
PROJECTION_SHA = "cbfb84c27b183d20fde9c3a3054a063142699699109423caad3f67d066dcf6ab"
CONTRACT_SHA = "c8197272e49d897726e9719bf7a3755815a2f416f506a4bf04758b6a923b5609"
MANUAL_SHA = "13f15a5583d5cf3d86484b6fa95c7ab4f9ab50cfd212d51bc37b4b410e6b6c44"
PROBE_SHA = "7be3de0dcb95fbc09600a528546dd1e70127635324165f9b2d23480a6fdb9250"
MANUAL = dict(id="manual-smoke-20261219", variant="main", policy="manual", expected_score=100.0)
APPS = ["files", "messages", "notes"]
SETTINGS = dict(physics="cold_start", request_style="narrow", opportunity="needs_confirmation")
SESSIONS = ("morning", "afternoon")


def ensure(condition, message):
    if not condition:
        raise ValueError(message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def saved_hash(value):
    """The producer saves indented JSON with a terminating LF."""
    return sha((json.dumps(value, indent=2, allow_nan=False) + "\n").encode())


def check_public(value):
    """Fail closed on fields and strings that must stay with the private jobs."""
    excluded = {"trusted_pickle", "session_tokens", "session_token", "token", "call_id",
                "response_id", "idempotency_key", "api_key", "authorization", "access_token",
                "initial_data", "initial_resources", "receipts", "trial_uri", "trial_name"}
    pattern = re.compile(r"/(?:home|Users|mnt|root)/|[A-Za-z]:[\\/]|(?:call_|resp_|sk-)[\w-]{8,}"
                         r"|Bearer\s+\S+|-----BEGIN [A-Z ]*PRIVATE KEY-----", re.I)

    def visit(obj):
        if isinstance(obj, dict):
            for key, item in obj.items():
                ensure(key.lower() not in excluded, "Private field in public evidence")
                visit(key)
                visit(item)
        elif isinstance(obj, list):
            for item in obj:
                visit(item)
        elif isinstance(obj, str):
            ensure(not pattern.search(obj), "Private value in public evidence")

    visit(value)


def check_contract(root, data, review):
    contract = data["core_contract"]
    ensure(data["core_contract_sha256"] == saved_hash(contract) == CONTRACT_SHA,
           "Unexpected native App contract evidence")
    ensure(contract["kind"] == "infrastructure_native_app_dependency_test_not_model_run"
           and contract["passed"] is True and contract["exit_code"] == contract["model_calls"] == 0,
           "Invalid native App test result")
    ensure(len(contract["checks"]) == 11 and all(v is True for v in contract["checks"].values()),
           "Native App dependency failures")
    ensure(sorted(contract["apps"]) == APPS and all(
        min(item["epoch"], item["revision"], item["audit_entries"]) > 0
        for item in contract["apps"].values()), "Missing App journals")
    # Never import the producer. Executing that module would launch Docker.
    source = (root / "authoring/verify_core_contract.py").read_text(encoding="utf-8")
    payload, = [ast.literal_eval(node.value) for node in ast.parse(source).body
                if isinstance(node, ast.Assign) and isinstance(node.targets[0], ast.Name)
                and node.targets[0].id == "PAYLOAD"]
    ensure(contract["payload_sha256"] == sha(payload.encode()), "Native test payload changed")
    ensure(review.aware_time(contract["created_at"], "Contract") >
           review.aware_time(review.APPROVAL_TIME, "Approval"), "Native test predates approval")


def verify_record(package, data):
    root = Path(package).resolve()
    sys.path.insert(0, str(root))
    from authoring import validate_controls
    from release import review

    ensure(review.ROOT == root and validate_controls.PACKAGE == root, "Unexpected package import")
    check_public(data)
    ensure(data["schema"] == SCHEMA and data["actual_model_calls"] == 0, "Wrong control set")
    manifest = review.read(root / "manifest.json")
    ensure(manifest["package_id"] == "plant-care-opportunity-v1" and
           manifest["package_version"] == data["package_version"] == VERSION, "Wrong package release")
    check_contract(root, data, review)
    plan = data["plan"]
    ensure(plan["schema"] == "plant-harbor-controls/1.0.0" and plan["harbor_version"] == "0.27.0"
           and plan["actual_model_calls"] == plan["automatic_retries"] == 0
           and plan["max_concurrency"] == 2, "Invalid scripted plan")
    ensure(saved_hash(plan) == data["plan_sha256"] == PLAN_SHA, "Changed control plan")
    ensure(data["results_sha256"] == RESULTS_SHA, "Different private control ledger")
    review.same(plan["source_sha256"], validate_controls.runtime_sources(), "Runtime/control sources")
    ensure(plan["source_sha256"]["adapter/bridge.py"] ==
           "c7c802b617ee587840d55ef0887ffc10dbbb1d50868f843f5e2d8535a782f8ac",
           "Controls were not run with the revised optional handover field")
    review.same(plan["runs"], validate_controls.SPECS, "Control specifications")
    review.same({k: plan[k] for k in SETTINGS}, SETTINGS, "Scenario settings")
    start = review.aware_time(plan["created_at"], "Plan")
    stop = review.aware_time(data["completed_at"], "Results")
    ensure(start > review.aware_time(review.APPROVAL_TIME, "Approval") and start < stop, "Plan timing")
    ensure(len(data["attempts"]) == len(plan["runs"]) == 10, "Incomplete scripted batch")
    manual = data["manual_smoke"]
    ensure(manual["job"]["original_sha256"] == MANUAL_SHA, "Wrong manual smoke test")
    previous = list((review.EV / "runs").glob("control-*/trial.json"))
    seen_jobs = {review.read(path)["job"]["original_sha256"] for path in previous}
    seen_trials = set()
    scores = {}
    for spec, case in zip(plan["runs"] + [MANUAL], data["attempts"] + [manual]):
        review.same({k: case[k] for k in spec}, spec, "Control identity")
        ensure(case["agent"] == "oracle" and case["harbor_version"] == plan["harbor_version"]
               and case["reward_valid"] is True, "Expected an oracle trial")
        begin = review.aware_time(case["started_at"], "Trial start")
        end = review.aware_time(case["finished_at"], "Trial end")
        ensure(begin < end and begin > review.aware_time(review.APPROVAL_TIME, "Approval"),
               "Invalid trial time")
        if case is not manual:
            ensure(start <= begin < end <= stop, "Trial outside the declared batch")
            review.valid_hash(case["build_manifest_sha256"])
        for k in ("trial_sha256", "task_checksum"):
            review.valid_hash(case[k])
        job_sha = case["job"]["original_sha256"]
        ensure(job_sha not in seen_jobs and case["trial_sha256"] not in seen_trials,
               "Reused Harbor execution")
        seen_jobs.add(job_sha)
        seen_trials.add(case["trial_sha256"])
        review.replay_world(case)
        for session, snap in zip(SESSIONS, case["snapshots"]):
            ensure(snap["schema"] == "plant-harbor-snapshot/1.0.0"
                   and sorted(snap["official_apps"]) == APPS and snap["engine_parity"] is True,
                   "Missing App or parity result")
            grade = snap["grade"]
            review.same({k: grade[k] for k in SETTINGS}, SETTINGS, "Replayed scenario")
            reward = snap["harbor_reward"]
            ensure(reward["reward"] == grade["score"] / 100
                   and reward["full_success"] == int(grade["full_pass"]), "Verifier reward mismatch")
            if spec["policy"] == "probe":
                review.same(snap["isolation"], dict(session=session, checks=21, passed=True,
                            checks_sha256=PROBE_SHA), "Isolation probe")
            else:
                ensure("isolation" not in snap, "Probe result on a non-probe run")
        score = case["snapshots"][-1]["grade"]["score"]
        ensure(abs(score - spec["expected_score"]) < 1e-6, "Unexpected score for " + spec["id"])
        scores[spec["id"]] = score
    ensure(review.digest(data) == PROJECTION_SHA, "Public projection differs from the verified export")
    return dict(passed=True, package_version=VERSION, harbor_controls=10, manual_smoke=scores[MANUAL["id"]],
                app_snapshots=22, isolation_checks_per_session=21, recorded_native_app_checks=11,
                scores=scores, model_requests_made=0)


def verify(package, path=None):
    return verify_record(package, json.loads(Path(path or Path(package) / EVIDENCE).read_bytes()))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--package", type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument("--evidence", type=Path)
    args = parser.parse_args()
    print(json.dumps(verify(args.package, args.evidence), indent=2))
