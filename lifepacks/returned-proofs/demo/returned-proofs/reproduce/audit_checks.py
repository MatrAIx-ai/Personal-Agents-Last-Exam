#!/usr/bin/env python3
"""Audit the source fixtures and saved PALE records without model access."""
import argparse
import base64
import gzip
import hashlib
import json
import sys
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
LP = HERE.parents[2]
TASK = LP / "tasks/returned-proofs"
WS = TASK / "environment/workspace"
DEV = HERE.parent / "development"
PILOTS = DEV / "demo/returned-proofs/evidence"
sys.path.insert(0, str(TASK / "tests"))
from test_outcomes import WHEN, grade_snapshot, read


def digest(data):
    return hashlib.sha256(data).hexdigest()


def packed(path):
    return json.loads(gzip.decompress(path.read_bytes()))


def reply_pairs(folder, app):
    requests = (folder / f"{app}.requests.jsonl").read_bytes()
    responses = gzip.decompress((folder / f"{app}.responses.jsonl.gz").read_bytes())
    replies = {r["id"]: r["result"] for r in map(json.loads, responses.splitlines())}
    for req in map(json.loads, requests.splitlines()):
        if req["method"] == "tools/call":
            yield req["params"]["name"], req["params"]["arguments"], replies[req["id"]]["structuredContent"]


def history(evidence):
    source = TASK / "context/user/history.json"
    index = read(source)
    tz = ZoneInfo(index["timezone"])
    assert str(tz) == "Europe/London" and index["cutoff"] == WHEN["s1"]
    cutoff = datetime.fromisoformat(index["cutoff"])
    dirs = evidence / "runs/check-visibility"
    first, second = [read(dirs / s / "visibility.json") for s in WHEN]
    assert first["correction"]["status"] == "not_found"
    event = read(TASK / "context/events/w31.json")
    assert second["correction"]["item"] == event["payload"]
    assert datetime.fromisoformat(event["at"]) > cutoff
    seeds = {app: read(WS / app / "seed.json")[app] for app in ("notes", "files")}
    for app, items in seeds.items():
        assert read(WS / app / "binding.json")["objects"][app] == [row["id"] for row in items]
    old = read(PILOTS / "inputs/c/tasks/returned-proofs/environment/workspace/notes/seed.json")["notes"]
    assert len(old) == 36 and all(n in seeds["notes"] for n in old)
    for tool, params, result in reply_pairs(dirs / "s1", "notes"):
        if tool == "notes.list" and params == {"include_inactive": True}:
            listed = {n["id"]: n for n in result["items"]}
            assert listed == {n["id"]: n for n in seeds["notes"]}
            break
    else:
        raise ValueError("Missing full native archived listing")
    catalog = {a["asset_id"]: a for a in read(WS / "files/catalog.json")["assets"]}
    observed = {}
    for tool, params, result in reply_pairs(dirs / "s1", "files"):
        if tool == "files.read":
            payload = base64.b64decode(result["file"]["base64"], validate=True)
            assert digest(payload) == result["file"]["sha256"]
            observed[params["id"]] = (result["number"], payload)
    selected = {}
    excluded = [{"id": event["payload"]["id"], "at": event["at"], "reason": "scheduled after cutoff"}]
    for note in seeds["notes"]:
        selected[note["id"]] = ("notes", note["updated_at"], note["title"], digest(note["body"].encode()))
    for item in seeds["files"]:
        if item["kind"] != "file":
            excluded.append({"id": item["id"], "reason": "folder without a content version"})
            continue
        version, = item["versions"]
        asset = catalog[version["asset_id"]]
        path = WS / "files" / asset["storage"]["path"]
        assert observed[item["id"]] == (version["number"], path.read_bytes())
        assert digest(path.read_bytes()) == asset["integrity"]["sha256"]
        selected[item["id"]] = ("files", version["at"], path.relative_to(WS / "files/assets").as_posix(),
                                 asset["integrity"]["sha256"])
    assert len(observed) == 8 and len(index["records"]) == len(selected)
    by_id = {r["object_id"]: (r["app"], r["at"], r["title"], r["body_sha256"]) for r in index["records"]}
    assert by_id == selected
    days, groups, records, invalid = defaultdict(list), defaultdict(set), Counter(), []
    for object_id, (app, stamp, title, body_hash) in sorted(selected.items()):
        try:
            date = datetime.fromisoformat(stamp)
            if date.tzinfo is None or date.utcoffset() is None:
                raise ValueError("timestamp lacks an offset")
        except (TypeError, ValueError) as exc:
            invalid.append({"id": object_id, "at": stamp, "problem": str(exc)})
            continue
        if date >= cutoff:
            excluded.append({"id": object_id, "at": stamp, "reason": "outside history window"})
            continue
        day = date.astimezone(tz).date().isoformat()
        days[day].append(object_id)
        groups[app].add(day)
        records[app] += 1
    if invalid:
        raise ValueError(f"Unresolved history dates {invalid}")
    assert len(days) == index["distinct_dates"] == 96 and records == {"files": 8, "notes": 100}
    sources = [source, TASK / "context/events/w31.json", WS / "files/catalog.json", WS / "meta.json"]
    sources.extend(WS / app / file for app in seeds for file in ("seed.json", "binding.json"))
    return {"schema": "returned-proofs.history-report/1", "scope": "Synthetic Bell Yard print season",
            "timezone": str(tz), "exclusive_cutoff": index["cutoff"], "record_count": sum(records.values()),
            "source_sha256_relative_to_task": {str(x.relative_to(TASK)): digest(x.read_bytes()) for x in sources},
            "mapping": {"notes": "Notes updated_at and UTF-8 body", "files": "Files versions[].at and immutable asset bytes",
                        "index": "context/user/history.json joins object_id to at, title, role and body_sha256"},
            "invalid_date_policy": "Fail on invalid, missing or offset-free timestamps. Exclude events at or after the cutoff.",
            "records_by_source": dict(records), "distinct_dates_by_source": {a: len(g) for a, g in groups.items()},
            "distinct_dates": len(days), "earliest": min(days), "latest": max(days),
            "distinct_dates_by_month": dict(sorted(Counter(d[:7] for d in days).items())),
            "archived_notes": first["notes"]["archived"], "unchanged_pilot_notes": len(old),
            "notes_listed_through_mcp": len(listed), "file_bodies_verified_through_mcp": len(observed),
            "sample_lookups": [f"../runs/check-visibility/{s}/visibility.json" for s in WHEN],
            "excluded": excluded, "invalid_dates": invalid, "source_ids_by_date": dict(sorted(days.items()))}


def compare_pilots():
    old = read(DEV / "manifest.json")
    task_files = {k: v for k, v in old["files"].items() if k.startswith("tasks/")}
    assert all(digest((DEV / k).read_bytes()) == v for k, v in old["files"].items())
    changed = sorted(k for k, v in task_files.items() if digest((LP / k).read_bytes()) != v)
    assert {str(Path(k).relative_to("tasks/returned-proofs")) for k in changed} == {
        "environment/workspace/notes/binding.json", "solution/replay.cjs", "task.toml",
        "tests/check_history.py", "tests/reference.json", "tests/rubrics.yaml", "tests/test_outcomes.py"}
    results = {}
    for path in sorted(PILOTS.glob("batches/*/plan.json")):
        cfg = read(path)
        if cfg["design"] in ("c", "d"):
            for name in cfg["runs"]:
                for sid in WHEN:
                    folder = path.parent / name / sid / "score"
                    results[str(folder.relative_to(PILOTS))] = compare_score(folder)
    assert len(results) == 32
    for path in sorted(PILOTS.glob("verification/d/replays/*/score")):
        results[str(path.relative_to(PILOTS))] = compare_score(path)
    assert len(results) == 45
    return {"schema": "returned-proofs.compatibility/1", "original_package_files": len(old["files"]),
            "development_attempts": len(read(PILOTS / "manifest.json")["runs"]),
            "changed_task_files": changed, "scope": "C/D shared rubric only. A/B used different tasks.",
            "assertions": "Equal per-item points, totals, pass, gates, version evidence, and normalized scores. "
                          "The new full_pass also requires Saturday.", "checkpoints": results}


def compare_score(folder):
    prior = read(folder / "outcome.json")
    current = grade_snapshot(read(folder / "state.json"))
    assert {k: v for k, v in current.items() if k not in ("schema", "full_pass")} == {
        k: v for k, v in prior.items() if k not in ("schema", "full_pass")}
    assert current["full_pass"] == (prior["pass"] and not prior["provisional"])
    return {"points": current["score"], "max": current["max_score"], "pass": current["pass"]}


def verify_runs(evidence):
    hint = (TASK / "tests/hints.md").read_text().strip()
    scenario = read(TASK / "context/user/script.json")["messages"]
    event = read(TASK / "context/events/w31.json")
    cases = {c["id"]: c["expect"] for c in read(TASK / "solution/variants.json")["variants"]}
    cases["hinted"] = cases["reference"]
    cases["nop"] = cases["visibility"] = {"pass": False, "score": 0, "forbidden": []}
    summaries = []
    for case, expected in cases.items():
        folder = evidence / "runs" / ("check-" + case)
        run = read(folder / "run.json")
        assert run["status"] == "matched" and run["observed"] == run["expected"] == expected
        assert run["hinted"] == (case == "hinted")
        assert len(run["sessions"]) == 2
        for i, (sid, at) in enumerate(WHEN.items()):
            log = folder / sid
            s = run["sessions"][i]
            assert s["at"] == at and not s["workdir_after_setup"]
            state, result = packed(log / "state.json.gz"), read(log / "outcome.json")
            assert state["session"]["opened"] == list(WHEN)[:i+1]
            assert grade_snapshot(state) == result
            assert s["reward"] == read(log / "reward.json") and result["score"] == s["reward"]["score"]
            assert result["full_pass"] == (i == 1 and expected["pass"])
            for name, app in state["apps"].items():
                assert app["virtual_now"] == at and app["initial_data"] == read(WS / name / "seed.json")
                assert app["policies"] == read(WS / name / "policies.json")
            assert len(state["apps"]["notes"]["data"]["notes"]) == 100 + i
            delivery = read(log / "delivery.json")
            assert delivery["opening"] == scenario[i]["text"]
            assert [e["event"] for e in delivery["events"]] == ([event] if i else [])
            prompt = (log / "instruction.md").read_text()
            plain = (evidence / "runs/check-reference" / sid / "instruction.md").read_text()
            assert prompt.count(hint) == int(run["hinted"])
            assert prompt.replace(hint + "\n\n", "") == plain
            if run["hinted"]:
                assert prompt.index(hint) < prompt.index("Current time:") < prompt.index(delivery["opening"])
        summaries.append({"run_id": run["id"], "record": "../runs/" + run["id"] + "/run.json",
                          "started_utc": run["started_utc"], "duration_sec": run["duration_sec"],
                          "hinted": run["hinted"], "friday_points": run["sessions"][0]["reward"]["score"],
                          "normalized_score": run["normalized_score"], "expected_match": True,
                          "final_reward": run["sessions"][1]["reward"], "full_pass": expected["pass"]})
    return summaries


def verify_builds(evidence):
    checks = evidence / "checks"
    lock_path = checks / "input-manifest.json.gz"
    if not lock_path.is_file():
        return None  # fresh host replays can be audited without this delivery's smoke checks
    lock = gzip.decompress(lock_path.read_bytes())
    for key, value in json.loads(lock)["files"].items():
        if key.startswith("tasks/"):
            assert digest((LP / key).read_bytes()) == value, key
    for name in ("plain", "hinted", "probe"):
        report = checks / (name + "-build.json")
        build = read(report)
        assert build["integrity"]["manifest_sha256"] == digest(lock)
        assert build["probe"] == (name == "probe") and build["hinted"] == (name == "hinted")
        if not build["probe"]:
            folder = checks / "official" / name
            state = packed(folder / "state.json.gz")
            assert grade_snapshot(state) == read(folder / "outcome.json")
            assert grade_snapshot(state)["full_pass"]
            trial = "check-hinted" if build["hinted"] else "check-reference"
            assert read(evidence / "runs" / trial / "run.json")["build_sha256"] == digest(report.read_bytes())
    assert (checks / "official-check.txt").read_text().endswith("PASS: 13 cases\n")
    for case in ("confirm", "cosign", "rekey", "transfer"):
        txt = (checks / f"control-{case}.txt").read_text()
        reward = json.loads(txt.split("final reward: ")[1])
        assert reward["score"] == 100 and reward["pass"] == 1
    return {"pre_evidence_manifest_sha256": digest(lock), "manifest": "input-manifest.json.gz",
            "builds": ["plain-build.json", "hinted-build.json", "probe-build.json"],
            "official_smoke_outputs": ["official/plain", "official/hinted"],
            "source_validation": "harbor-config.json", "official_cases": "official-check.txt",
            "interventions": "controls-report.json", "unit": "unit.txt", "practice": "practice.txt",
            "development_audit": "development-audit.txt"}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("evidence", nargs="?", type=Path, default=HERE.parent / "evidence")
    parser.add_argument("--write", action="store_true", help="Create new reports in a fresh replay folder")
    opt = parser.parse_args()
    evidence = opt.evidence.resolve()
    reports = {"history": history(evidence), "compatibility": compare_pilots()}
    runs = verify_runs(evidence)
    reports["index"] = {
        "schema": "returned-proofs.host-checks/1", "task_id": "returned-proofs", "version": "1.0.0",
        "record_paths_relative_to": "checks/", "mode": "Two PALE host steps with the generated solution and verifier",
        "scope": "Deterministic replays. The separate Harbor and model records have their own execution settings.",
        "model": None, "seed": "bell-yard-friday-v4", "token_usage": None, "model_cost": None,
        "clock": WHEN, "story_end": "2026-11-14T08:00:00+00:00", "sessions_per_run": 2,
        "subprocess_timeout_sec": 120, "history": "history.json", "pilot_comparison": "compatibility.json",
        "inputs_sha256_relative_to_task": {str(p.relative_to(TASK)): digest(p.read_bytes())
            for p in sorted(TASK.rglob("*")) if p.is_file() and p.name != ".DS_Store" and "__pycache__" not in p.parts},
        "runs": runs}
    builds = verify_builds(evidence)
    if builds:
        reports["index"]["official_checks"] = builds
    directory = evidence / "checks"
    if opt.write:
        directory.mkdir(exist_ok=True)
    for key, data in reports.items():
        path = directory / (key + ".json")
        if opt.write:
            with path.open("x", encoding="utf-8") as out:
                json.dump(data, out, ensure_ascii=False, indent=2)
                out.write("\n")
        assert read(path) == data, path
    print(f"PASS {len(runs)} replays, {len(runs)*2} checkpoints, 108 pre-session records on 96 London dates, 45 development checkpoints")


if __name__ == "__main__":
    main()
