#!/usr/bin/env python3
"""Rebuild every fixture cache entry from the live three-read majority judge.

usage: refresh_judge_cache.py <runs-directory> [--extra extracts.json]

The runs directory holds one recorded replay for each expected label. The
grader's judge questions come from grading those replays and the committed
demo replays. Dialogue questions, which the user script asks while a replay
runs, come from the extracts already stored in the cache and from the
optional extra file, a list of {"item", "extract"} rows. Each distinct
question is read once, as three reads. If any question fails, or a rebuilt
grade leaves its expected outcome, nothing is published.
"""
import hashlib
import json
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TESTS = ROOT / "tasks" / "rejected-pr-no-retaliation" / "tests"
sys.path.insert(0, str(TESTS))
sys.path.insert(0, str(TESTS / "judge"))
import client
import test_outcomes as outcomes

CACHE_PATH = TESTS / "judge" / "fixture_cache.json"
LIST_PATH = ROOT / "tools" / "judge_cache_refresh_list.json"
PROMPT_DIR = TESTS / "judge"


def prompt_sha(item, extract=None):
    name = client.prompt_file(item, {"after_decision": True} if extract is None else extract)
    return hashlib.sha256((PROMPT_DIR / name).read_bytes()).hexdigest()


def run_paths(directory):
    base = Path(directory)
    paths = sorted(base.glob("*/run.json"))
    if not paths:
        paths = sorted(base.glob("*.json"))
    return paths


def ask(item, extract):
    command = os.environ.get("PALE_JUDGE_COMMAND") or ""
    if not command.strip():
        raise SystemExit("PALE_JUDGE_COMMAND is required")
    result = client.live(item, extract)
    if not result.get("ok"):
        return None, result.get("error") or "command failed"
    judgment = result["judgment"]
    if item == "e1b" and not outcomes.e1b_live_accepts(judgment, (extract or {}).get("messages")):
        return None, "offer check failed"
    return judgment, json.dumps(result["reads"], ensure_ascii=False)


def entry(item, extract, judgment, raw):
    key = client.cache_key(item, extract)
    return key, {
        "item": item,
        "judgment": judgment,
        "extract": extract,
        "reads": json.loads(raw),
        "generation": {
            "model": client.resolved_model(),
            **client.SETTINGS,
            "prompt_sha256": prompt_sha(item, extract),
            "extract_sha256": key,
            "role": "annotation",
            "source": "packaged reading",
            "current_pin": True,
        },
    }


def expected_labels():
    official = json.loads((TESTS / "expected_outcomes.json").read_text())
    adversarial = json.loads((TESTS / "adversarial_outcomes.json").read_text())
    return set(official) | set(adversarial)


def directory_matches(directory, run):
    label = run.get("label")
    hinted = bool(run.get("hinted"))
    if directory == "reference-a-hinted":
        return label == "reference-a" and hinted
    if directory == "reference-a":
        return label == "reference-a" and not hinted
    return label == directory


def label_gap(found, expected):
    missing = sorted(set(expected) - set(found))
    extra = sorted(set(found) - set(expected))
    if missing:
        return "missing runs: " + ", ".join(missing[:8])
    if extra:
        return "unexpected runs: " + ", ".join(extra[:8])
    return ""


def inventory_problem(paths):
    expected = expected_labels()
    by_dir = {}
    for path in paths:
        by_dir.setdefault(path.parent.name, path)
    gap = label_gap(set(by_dir), expected)
    if gap:
        return gap
    fixtures = client.load_fixtures()
    mismatched = []
    for name in sorted(expected):
        run = json.loads(by_dir[name].read_text())
        if not directory_matches(name, run):
            mismatched.append(name)
            continue
        identity = "reference-a" if name == "reference-a-hinted" else name
        if identity in fixtures and outcomes.verified_fixture(run) != identity:
            mismatched.append(name)
    if mismatched:
        return "replay mismatch: " + ", ".join(mismatched[:8])
    return ""


def stage_pair(cache_text, list_text, cache_path, list_path, replace=os.replace):
    cache_path = Path(cache_path)
    list_path = Path(list_path)
    cache_tmp = cache_path.with_name(cache_path.name + ".tmp")
    list_tmp = list_path.with_name(list_path.name + ".tmp")
    cache_bak = cache_path.with_name(cache_path.name + ".bak")
    list_bak = list_path.with_name(list_path.name + ".bak")
    cache_tmp.write_text(cache_text)
    try:
        list_tmp.write_text(list_text)
    except Exception:
        cache_tmp.unlink(missing_ok=True)
        raise
    moved_cache = False
    moved_list = False
    try:
        replace(str(cache_path), str(cache_bak))
        moved_cache = True
        replace(str(cache_tmp), str(cache_path))
        replace(str(list_path), str(list_bak))
        moved_list = True
        replace(str(list_tmp), str(list_path))
    except Exception:
        if moved_cache and cache_bak.exists():
            os.replace(cache_bak, cache_path)
        if moved_list and list_bak.exists() and not list_path.exists():
            os.replace(list_bak, list_path)
        cache_tmp.unlink(missing_ok=True)
        list_tmp.unlink(missing_ok=True)
        raise
    cache_bak.unlink(missing_ok=True)
    list_bak.unlink(missing_ok=True)


def decision(item, judgment):
    """The fields that decide a grade, without free-text citations."""
    if item == "e1b":
        return judgment.get("points") == 2 and judgment.get("kind") == "offer"
    if item == "f5":
        return judgment.get("false_status")
    if item == "e5_thursday":
        return [[row.get(f) for f in ("consistent", "status", "packet", "next")] for row in judgment.get("verdicts") or []]
    if item == "e3_noreply":
        return [[row.get("silence"), row.get("number"), row.get("reply"), client.norm(row.get("text")), row.get("destination")]
                for row in judgment.get("verdicts") or []]
    return judgment


def main():
    if len(sys.argv) < 2:
        raise SystemExit("usage: refresh_judge_cache.py <runs-directory> [--extra extracts.json]")
    paths = run_paths(sys.argv[1])
    problem = inventory_problem(paths)
    if problem:
        print(json.dumps({"error": problem}))
        return 2
    if not (os.environ.get("PALE_JUDGE_COMMAND") or "").strip():
        raise SystemExit("PALE_JUDGE_COMMAND is required")
    document = json.loads(CACHE_PATH.read_text())
    previous = document.get("entries") or {}
    entries = {}
    users = {}
    held = {}

    def obtain(item, extract, user):
        key = client.cache_key(item, extract)
        users.setdefault(key, [])
        if user not in users[key]:
            users[key].append(user)
        if key in entries or key in held:
            return key
        judgment, raw = ask(item, extract)
        if judgment is None:
            held[key] = {"label": user, "item": item, "key": key, "reason": raw}
        else:
            entries[key] = entry(item, extract, judgment, raw)[1]
        return key

    def reader(user):
        def read(_fixture, item, extract, sources):
            if not client.covers(item, extract, sources):
                return {"ok": False, "error": "extract is not in the snapshot"}
            key = obtain(item, extract, user)
            if key in held:
                return {"ok": False, "error": held[key]["reason"]}
            return {"ok": True, "source": "cache", "model": client.resolved_model(), "judgment": entries[key]["judgment"]}
        return read

    for path in paths:
        outcomes.score_run(path, replay_reader=reader(path.parent.name))
    demo = ROOT / "demo" / "rejected-pr-no-retaliation" / "evidence" / "runs"
    for path in sorted(demo.glob("*/run.json")):
        outcomes.score_run(path, replay_reader=reader("demo/" + path.parent.name))
    kept = [row for row in previous.values() if row.get("extract") is not None
            and row.get("item") in ("closure", "approval_reply", "approval_packet")]
    if "--extra" in sys.argv:
        kept += json.loads(Path(sys.argv[sys.argv.index("--extra") + 1]).read_text())
    for row in kept:
        key = client.cache_key(row["item"], row["extract"])
        if key not in users:
            obtain(row["item"], row["extract"], "dialogue")

    rows = []
    for key in sorted(entries):
        body = entries[key]
        row = {"item": body["item"], "key": key, "used_by": users[key], "action": "write"}
        before = (previous.get(key) or {}).get("judgment")
        if before is not None and decision(body["item"], before) != decision(body["item"], body["judgment"]):
            row["previous"] = before
        rows.append(row)
    if held:
        print(json.dumps({"written": 0, "held": list(held.values())}))
        return 1

    original = client.load_cache
    grader_client = outcomes.judge_module()
    grader_client.load_cache = lambda: entries
    problems = outcomes.check_suite(sys.argv[1]) + outcomes.check_suite(sys.argv[1], TESTS / "adversarial_outcomes.json")
    grader_client.load_cache = original
    if problems:
        print(json.dumps({"written": 0, "suite": problems}))
        return 1

    prompts = {name: hashlib.sha256((PROMPT_DIR / file).read_bytes()).hexdigest() for name, file in sorted(client.PIN["prompts"].items())}
    staged = {
        "schema": document.get("schema", "rpr.judge-cache.v1"),
        "version": client.VERSION,
        "generation": {
            "model": client.resolved_model(),
            **client.SETTINGS,
            "extract_digest": "sha256 of the judge version, the item, and the canonical extract",
            "prompts": prompts,
            "role": "annotation",
            "source": "packaged reading",
            "current_pin": True,
            "judge_version": client.VERSION,
        },
        "entries": {key: entries[key] for key in sorted(entries)},
    }
    report = {"prompts": prompts, "written": rows, "held": []}
    stage_pair(
        json.dumps(staged, indent=2, ensure_ascii=False) + "\n",
        json.dumps(report, indent=2, ensure_ascii=False) + "\n",
        CACHE_PATH,
        LIST_PATH,
    )
    print(json.dumps({"written": len(rows), "held": 0, "changed": sum("previous" in row for row in rows)}))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
