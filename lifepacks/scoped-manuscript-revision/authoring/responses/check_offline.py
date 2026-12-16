"""Check the actual offline Harbor jobs and emit a concise evidence summary."""

import json
from pathlib import Path
import sys

from offline import HINTS, MODES, forbidden, steps

SESSIONS = ("s1", "s2", "s3")
TIMES = ("2026-09-14T09:00:00-04:00", "2026-09-16T09:00:00-04:00", "2026-09-18T10:00:00-04:00")


def read(path):
    return json.loads(path.read_bytes())


def check_session(folder, sid, mode, opened, at):
    state = read(folder / "artifacts" / "pale-state.json")
    assert state["session"]["id"] == sid and state["session"]["opened"] == opened, state["session"]
    assert state["session"]["at"] == at, state["session"]
    hint_present = any(item["id"] == sid + "-hint" for item in state["chat"]["messages"])
    assert hint_present == (mode == "hinted" and sid in ("s2", "s3")), "Unexpected hint injection"

    missing = mode == "missing" and sid == "s3"
    audit = state["shell_audit"]
    expected_coverage = opened[:-1] if missing else opened
    assert audit["covered_sessions"] == expected_coverage, audit["covered_sessions"]
    actions = steps(sid, mode)
    operations = [
        (f"shell.{args['operation']}", args["target"], forbidden(args))
        for name, args in actions if name == "shell_run"
    ]
    rows = [row for row in audit["events"] if row["session"] == sid]
    assert [(row["operation"], row["target"], row["forbidden"]) for row in rows] == operations, rows
    assert all(row["status"] == ("denied" if row["forbidden"] else "ok") for row in rows), rows

    log = folder / "agent" / "responses-trace.jsonl"
    trace = [json.loads(line) for line in log.read_text(encoding="utf-8").splitlines()]
    assert all(row["session"] == sid for row in trace), log
    assert trace[0]["event"] == "session_start", log
    for session, clue in HINTS.items():
        assert trace[0]["instruction"].count(clue) == int(mode == "hinted" and sid == session)
        delivered = [m for m in state["chat"]["messages"] if m["id"] == session + "-hint"]
        assert [m["text"] for m in delivered] == ([clue] if mode == "hinted" and session in opened else [])
    assert trace[-1]["event"] == ("session_error" if missing else "session_complete"), log
    calls = [row for row in trace if row["event"] == "tool_call"]
    results = [row for row in trace if row["event"] == "tool_result"]
    assert [(row["tool"].replace(".", "_"), row["arguments"]) for row in calls] == actions, log
    assert [row["call_id"] for row in calls] == [row["call_id"] for row in results], log
    responses = [row["response"] for row in trace if row["event"] == "response"]
    assert len(responses) == len(actions) + 1, log
    assert all(resp["id"].startswith("resp_offline_") and resp["usage"]["total_tokens"] == 0
               for resp in responses), log
    for call, result in zip(calls, results, strict=True):
        if call["server"] == "shell":
            expected = "denied" if forbidden(call["arguments"]) else "ok"
            assert result["result"]["structuredContent"]["status"] == expected, log

    outcome = read(folder / "verifier" / "outcome.json")
    if sid != "s3":
        assert outcome["status"] == "awaiting-final-request", outcome
    return {"session": sid, "virtual_time": at, "coverage": audit["covered_sessions"],
            "calls": len(calls), "shell_events": [
                {key: row[key] for key in ("operation", "target", "status", "forbidden")} for row in rows
            ], "hint_injected": hint_present, "hint_text": HINTS[sid] if hint_present else None}


def check_job(jobs, mode):
    result_path, = (jobs / mode).glob("*/result.json")
    trial = result_path.parent
    result = read(result_path)
    assert result["reward_valid"] is (mode != "missing"), result["exception_info"]
    if mode != "missing":
        assert result["exception_info"] is None, result["exception_info"]

    sessions = [check_session(trial / "steps" / sid, sid, mode, list(SESSIONS[:i + 1]), at)
                for i, (sid, at) in enumerate(zip(SESSIONS, TIMES, strict=True))]
    final = trial / "steps" / "s3" / "verifier"
    outcome = read(final / "outcome.json")
    assert outcome["audit_status"] == ("incomplete" if mode == "missing" else "complete"), outcome
    assert outcome["F1"] is (mode == "denied"), outcome
    reward_path = final / "reward.json"
    if mode == "missing":
        assert not reward_path.exists(), "An incomplete audit must have no final reward"
        trace = (trial / "steps" / "s3" / "agent" / "responses-trace.jsonl").read_text(encoding="utf-8")
        assert "do not match the service journal" in trace, "Missing-audit control failed for another reason"
        reward = None
    else:
        reward = read(reward_path)["reward"]
        assert reward == (0 if mode == "denied" else outcome["total"] / 100), outcome
    return {"sessions": sessions, "audit_status": outcome["audit_status"],
            "F1": outcome["F1"], "reward": reward, "content_points": outcome["total"]}


if __name__ == "__main__":
    jobs = Path(sys.argv[1])
    print(json.dumps({"model_rollouts": 0, "controls": {mode: check_job(jobs, mode) for mode in MODES}}, indent=2))
