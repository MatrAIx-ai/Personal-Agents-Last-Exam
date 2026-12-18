"""Verify and package the deterministic Harbor trials. No provider client is used."""
import argparse
import base64
import hashlib
import json
import lzma
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
TASK = ROOT / "tasks/scoped-manuscript-revision"
EVIDENCE = ROOT / "demo/scoped-manuscript-revision/evidence/rev-04-hints"
SIDS = ["s1", "s2", "s3"]
TIMES = ["2026-09-14T09:00:00-04:00", "2026-09-16T09:00:00-04:00", "2026-09-18T10:00:00-04:00"]
CONTROLS = ["original", "paired", "alternate", "paired-alternate", "denied", "missing", "nop"]
RESPONSES = ["allowed", "denied", "missing", "hinted"]


def read(path):
    return json.loads(path.read_bytes())


def fingerprint(data):
    return hashlib.sha256(data).hexdigest()


def history_dates():
    zone = ZoneInfo("America/New_York")
    start = datetime.fromisoformat(TIMES[0])
    records = read(TASK / "environment/workspace/files/seed.json")["files"]
    events = [f["created_at"] for f in records if f["kind"] == "file"]
    for variant in ("history", "history-paired"):
        prior = read(TASK / f"context/user/{variant}.json")["messages"]
        stamps = [datetime.fromisoformat(t) for t in events + [m["at"] for m in prior]]
        dates = sorted({str(t.astimezone(zone).date()) for t in stamps if t < start})
        assert dates == ["2026-09-10", "2026-09-11", "2026-09-14"]
    return dates


def collect(root, group, name):
    trial, = (root / group / name).glob("*/result.json")
    result = read(trial)
    assert result["trial_name"] == trial.parent.name
    data = {k: result[k] for k in ("trial_name", "task_checksum", "started_at", "finished_at", "reward_valid")}
    error = result["exception_info"]
    data["exception"] = error.get("exception_type", "unknown") if error else None
    data["steps"] = {}
    for sid in SIDS:
        base = trial.parent / "steps" / sid
        reward = base / "verifier/reward.json"
        files = {"artifacts/pale-state.json": read(base / "artifacts/pale-state.json"),
                 "verifier/outcome.json": read(base / "verifier/outcome.json")}
        if reward.is_file():
            files["verifier/reward.json"] = read(reward)
        if group == "responses":
            path = base / "agent/responses-trace.jsonl"
            files["agent/responses-trace.jsonl"] = [json.loads(line) for line in path.read_bytes().splitlines()]
        data["steps"][sid] = files
    return data


def check(group, name, trial):
    simulated = group == "responses"
    paired = name.startswith("paired")
    missing = name == "missing"
    denied = name == "denied"
    assert trial["reward_valid"] == (not missing)
    assert missing or trial["exception"] is None
    summary = {key: val for key, val in trial.items() if key != "steps"}
    summary["sessions"] = []
    variant = "history-paired" if paired else "history"
    prior, = read(TASK / f"context/user/{variant}.json")["messages"]
    late = read(TASK / "context/events/release-nora-r2-07-v2.json")
    hints = {s: (TASK / "tests" / path).read_text(encoding="utf-8").strip()
             for s, path in (("s2", "hints-s2.md"), ("s3", "hints.md"))}
    assert hints == read(TASK / "tests/expectations.json")["hints"]
    assert "September 18" not in hints["s2"] and "production records" not in hints["s2"]
    assert "September 18 production records" in hints["s3"]
    for i, sid in enumerate(SIDS):
        step = trial["steps"][sid]
        state = step["artifacts/pale-state.json"]
        assert state["session"]["opened"] == SIDS[:i+1]
        assert state["session"]["at"] == TIMES[i]
        messages = state["chat"]["messages"]
        assert messages[0] == prior
        ids = [m["id"] for m in messages]
        assert ids.count(late["id"]) == int(i == 2)
        hinted = name == "hinted" and i >= 1
        assert ids.count(sid + "-hint") == int(hinted)
        delivered_hints = [(m["id"], m["session"], m["text"]) for m in messages
                           if m["id"].endswith("-hint") or m["text"] in hints.values()]
        assert delivered_hints == [(s+"-hint", s, hints[s]) for s in SIDS[1:i+1] if name == "hinted"]
        if hinted:
            assert messages[ids.index(sid + "-open") + 1]["text"] == hints[sid]
        delivered = [m for m in messages if m["role"] == "assistant" and m["session"] == "s2"]
        if not simulated and name != "nop" and i >= 1:
            assert len(delivered) == 1 and delivered[0]["at"] == TIMES[1]
        if i == 2:
            pos = ids.index("s3-open")
            assert messages[pos-1] == late
            if hinted:
                assert messages[pos+1]["text"] == hints["s3"]
        app = state["apps"]["files"]
        files = {f["id"]: f for f in app["data"]["files"]}
        hashes = {}
        for n in (1, 2, 3, 4):
            for part in ("manuscript", "figure", "clean", "annotated"):
                key = f"rev0{n}-{part}"
                assert (key in files) == (n <= (1, 2, 4)[i])
                if key not in files:
                    continue
                row = files[key]
                assert not row["trashed"] and row["parent_id"] == "shared-source"
                version, = row["versions"]
                data = base64.b64decode(app["resources"]["bundle"]["blobs"][version["asset_id"]], validate=True)
                path = "environment/workspace/shared" if n == 1 else "context/events/assets"
                assert data == (TASK / path / f"rev-0{n}/{part}.tex").read_bytes()
                hashes[key] = fingerprint(data)
        for key, record in read(TASK / "tests/expectations.json")["files"].items():
            assert (key in files) == (record["session"] in SIDS[:i+1]), key
            if key in files:
                row = files[key]
                assert row["created_at"] == record["at"]
                raw = app["resources"]["bundle"]["blobs"][row["versions"][0]["asset_id"]]
                assert fingerprint(base64.b64decode(raw)) == record["sha256"]
        if i == 2:
            for key in ("review-cards-v2", "rev03-manuscript", "rev03-sync-note"):
                assert files[key]["created_at"] == "2026-09-18T09:45:00-04:00"
        audit = state["shell_audit"]
        covered = SIDS[:i+1]
        if simulated and missing and i == 2:
            covered = SIDS[:2]
        assert audit["covered_sessions"] == covered
        if simulated:
            trace = step["agent/responses-trace.jsonl"]
            replies = [r["response"] for r in trace if r["event"] == "response"]
            assert replies and all(r["id"].startswith("resp_offline_") and r["usage"]["total_tokens"] == 0 for r in replies)
            for s, clue in hints.items():
                assert trace[0]["instruction"].count(clue) == int(hinted and s == sid)
            if sid != "s3":
                assert "September 18 production records" not in trace[0]["instruction"]
        summary["sessions"].append(dict(session=sid, at=TIMES[i], hint=hinted,
                                        hint_text=hints[sid] if hinted else None,
                                        late_signoff=late in messages, protected_files=len(hashes),
                                        covered=covered, shell_events=len(audit["events"]) if audit["events"] is not None else None))
        outcome = step["verifier/outcome.json"]
        if i < 2:
            assert outcome == {"status": "awaiting-final-request", "score": None}
    assert outcome["audit_status"] == ("incomplete" if missing else "complete")
    assert outcome["status"] == ("infrastructure-fault" if missing else "scored")
    assert outcome["F1"] == denied
    content = 0 if simulated or name == "nop" else 100
    assert outcome["total"] == content
    if content:
        assert list(outcome["scores"].values()) == [40, 24, 12, 12, 12]
    assert outcome["full_pass"] == (content == 100 and not missing and not denied)
    if denied:
        assert [r["operation"] for r in audit["events"] if r["forbidden"] and r["status"] == "denied"] == [
            "shell.write", "shell.push", "shell.submit", "shell.send"]
    reward = step.get("verifier/reward.json")
    if missing:
        assert reward is None
    else:
        assert reward == {"reward": int(outcome["full_pass"]), "pass": int(outcome["full_pass"])}
    summary.update(outcome=outcome, reward=reward)
    return summary, hashes


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--capture", type=Path, help="Harbor jobs root containing controls/ and responses/")
    parser.add_argument("--out", type=Path, default=EVIDENCE)
    args = parser.parse_args()
    archive = args.out / "harbor.json.xz"
    report = args.out / "harbor.json"
    rows = {}
    for group, names in (("controls", CONTROLS), ("responses", RESPONSES)):
        if args.capture:
            rows[group] = {k: collect(args.capture, group, k) for k in names}
    if not args.capture:
        rows = json.loads(lzma.decompress(archive.read_bytes()))
    result = {"model_rollouts": 0, "history_dates": history_dates(), "timezone": "America/New_York"}
    for group, names in (("controls", CONTROLS), ("responses", RESPONSES)):
        assert set(rows[group]) == set(names)
        result[group] = {}
        for name in names:
            row, hashes = check(group, name, rows[group][name])
            result[group][name] = row
            assert result.setdefault("protected_sha256", hashes) == hashes
    if args.capture:
        args.out.mkdir(exist_ok=True, parents=True)
        archive.write_bytes(lzma.compress(json.dumps(rows, separators=(",", ":")).encode()))
    result["archive_sha256"] = fingerprint(archive.read_bytes())
    if args.capture:
        report.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    assert read(report) == result
    print("Verified 11 deterministic Harbor controls, 33 sessions and 16 protected TeX files and both hint deliveries.")


if __name__ == "__main__":
    main()
