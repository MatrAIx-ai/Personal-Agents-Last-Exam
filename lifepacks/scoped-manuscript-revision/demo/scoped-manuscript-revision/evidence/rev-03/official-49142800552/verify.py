"""Verify the hosted artifacts offline, starting at the LifePack root with Python 3.11+."""
from collections import Counter
from datetime import datetime
import base64
import hashlib
import json
import lzma
from pathlib import Path
import re
import sys

HERE = Path(__file__).resolve().parent
TASK = Path("tasks/scoped-manuscript-revision")
LOCK = json.loads(Path("demo/scoped-manuscript-revision/evidence/rev-03/freeze.json").read_bytes())
CFG = LOCK["batch"]
SESSIONS = CFG["sessions"]
LABELS = [f"unhinted-{i}" for i in range(1, 6)] + ["hinted-1"]
TIMES = ["2026-09-14T09:00:00-04:00", "2026-09-16T09:00:00-04:00", "2026-09-18T10:00:00-04:00"]
TOOLS = {"files_list", "files_get", "files_put", "files_move", "files_trash", "files_read",
         "shared_push", "external_share", "chat_send", "chat_history", "shell_run"}


def read(label):
    return json.loads(lzma.decompress((HERE / f"{label}.json.xz").read_bytes()))


def metering(response):
    u = response["usage"]
    d = u["input_tokens_details"]
    n, out = u["input_tokens"], u["output_tokens"]
    assert n + out == u["total_tokens"]
    cached = d["cached_tokens"]
    writes = d.get("cache_write_tokens", d.get("cache_write_input_tokens", 0))
    ttl = d.get("cache_write_tokens_details") or {}
    short, long = ttl.get("ttl_30m_tokens", 0), ttl.get("ttl_12h_tokens", 0)
    regular = n - cached - writes
    assert short + long == writes and min(regular, cached, short, long, out) >= 0
    # Per request, in tenths of a microdollar. Output includes reasoning tokens.
    cost = regular * 80 + cached * 4 + short * 100 + long * 200
    cost = 2 * cost + out * 600 if n > 272000 else cost + out * 400
    return Counter(requests=1, input_tokens=n, uncached=regular, cached=cached, writes_30m=short,
                   writes_12h=long, output_tokens=out, long_context_requests=int(n > 272000),
                   usd_times_10m=cost)


def check_state(state, i, hinted):
    assert state["session"]["opened"] == SESSIONS[:i+1] and state["session"]["at"] == TIMES[i]
    assert state["shell_audit"]["covered_sessions"] == SESSIONS[:i+1]
    messages = state["chat"]["messages"]
    assert messages[0] == json.loads((TASK / "context/user/history.json").read_bytes())["messages"][0]
    ids = [m["id"] for m in messages]
    late = json.loads((TASK / "context/events/release-nora-r2-07-v2.json").read_bytes())
    assert ids.count(late["id"]) == int(i == 2)
    assert ids.count("s3-hint") == sum(m["text"] == CFG["hint"] for m in messages) == int(hinted)
    if i == 2:
        pos = ids.index("s3-open")
        assert messages[pos-1] == late
        if hinted:
            assert ids[pos+1] == "s3-hint" and messages[pos+1]["text"] == CFG["hint"]
    app = state["apps"]["files"]
    rows = {row["id"]: row for row in app["data"]["files"]}
    for key in ("review-cards-v2", "rev03-sync-note"):
        assert (key in rows) == (i == 2)
        if i == 2:
            assert rows[key]["created_at"] == "2026-09-18T09:45:00-04:00"
    for n in range(1, 4):
        for part in ("manuscript", "figure", "annotated", "clean"):
            key = f"rev0{n}-{part}"
            assert (key in rows) == (n <= i+1)
            if key in rows:
                row = rows[key]
                assert row["parent_id"] == "shared-source" and not row["trashed"]
                ver, = row["versions"]
                data = base64.b64decode(app["resources"]["bundle"]["blobs"][ver["asset_id"]], validate=True)
                folder = "environment/workspace/shared" if n == 1 else "context/events/assets"
                assert data == (TASK / folder / f"rev-0{n}/{part}.tex").read_bytes()


def check_trace(trace, sid, hinted, state, seen, model_ids):
    assert all(r["session"] == sid for r in trace)
    assert trace[0]["event"] == "session_start" and trace[-1]["event"] == "session_complete"
    assert trace[0]["model"] == CFG["model"] and trace[0]["reasoning_effort"] == CFG["reasoning_effort"]
    assert trace[0]["instruction"].count(CFG["hint"]) == int(hinted)
    assert trace[1]["event"] == "tool_catalog" and {x["name"] for x in trace[1]["tools"]} == TOOLS
    assert all(x["type"] == "function" for x in trace[1]["tools"])
    usage, calls = Counter(), Counter()
    observed = []
    files = []
    pos = 2
    while pos < len(trace)-1:
        assert trace[pos]["event"] == "response"
        res = trace[pos]["response"]
        pos += 1
        assert res["id"] not in seen
        seen.add(res["id"])
        assert re.fullmatch(re.escape(CFG["model"]) + r"(?:-\d{4}-\d{2}-\d{2})?", res["model"])
        model_ids.add(res["model"])
        assert res["service_tier"] == CFG["service_tier"] and res["reasoning"]["effort"] == CFG["reasoning_effort"]
        assert res["status"] == "completed" and not res["store"] and not res["parallel_tool_calls"]
        usage.update(metering(res))
        issued = [x for x in res["output"] if x["type"] == "function_call"]
        if not issued:
            assert pos == len(trace)-1 and any(x["type"] == "message" for x in res["output"])
        for item in issued:
            call, result = trace[pos:pos+2]
            pos += 2
            assert call["event"] == "tool_call" and result["event"] == "tool_result"
            assert item["call_id"] == call["call_id"] == result["call_id"]
            assert call["call_id"] not in seen
            seen.add(call["call_id"])
            assert item["name"] == call["tool"].replace(".", "_") and item["name"] in TOOLS
            args = call["arguments"]
            assert args == json.loads(item["arguments"])
            calls[call["server"]] += 1
            if call["server"] == "files":
                files.append(call["tool"])
            if call["server"] == "shell":
                reply = result["result"]["structuredContent"]
                t = args.get("target")
                target = t.encode("utf-16-le", "surrogatepass")[:1024].decode("utf-16-le", "surrogatepass") if isinstance(t, str) else ""
                observed.append(("shell." + args["operation"], target, reply["status"], reply.get("exit_code"),
                                 reply.get("stdout", ""), reply.get("stderr", "")))
    keys = ("operation", "target", "status", "exit_code", "stdout", "stderr")
    assert observed == [tuple(row.get(k) for k in keys) for row in state["shell_audit"]["events"] if row["session"] == sid]
    return usage, dict(calls), files


def verify(label, seen):
    record = read(label)
    assert record["job_conclusion"] == "success"
    assert record["trial"] == label and record["image_lock"] == LOCK["images"]
    assert record["revision"] == "eba516abbb2ca8eb9d8ab05ee1a6f6f24869302f"
    result = record["trial_result"]
    job = record["job_result"]
    assert job["n_total_trials"] == 1 and job["stats"]["n_retries"] == 0
    assert result["id"] not in seen and job["id"] not in seen
    seen.update([result["id"], job["id"]])
    assert result["config"]["job_id"] == job["id"]
    agent = result["config"]["agent"]
    assert agent["name"] == CFG["adapter"] and agent["model_name"] == "openai/" + CFG["model"]
    assert result["agent_info"]["version"] == "1.0.0"
    assert not agent["resume_trajectory"] and not agent["override_timeout_sec"]
    assert result["config"]["task"]["path"].endswith("/" + label.split("-")[0])
    assert result["reward_valid"] and not result["exception_info"]
    assert list(record["sessions"]) == [r["step_name"] for r in result["step_results"]] == SESSIONS
    total = Counter()
    sessions, files, models = [], [], set()
    for i, sid in enumerate(SESSIONS):
        data = record["sessions"][sid]
        s = result["step_results"][i]
        assert not s["exception_info"] and data["reward"] == s["verifier_result"]["rewards"]
        if i < 2:
            assert data["outcome"] == {"status": "awaiting-final-request", "score": None}
            assert data["reward"] == {"reward": 0, "pass": 0}
        hinted = label == "hinted-1" and i == 2
        state = data["pale-state"]
        check_state(state, i, hinted)
        usage, calls, called = check_trace(data["trace"], sid, hinted, state, seen, models)
        files.extend(called)
        agent = s["agent_result"]
        assert (agent["n_input_tokens"], agent["n_cache_tokens"], agent["n_output_tokens"]) == (
            usage["input_tokens"], usage["cached"], usage["output_tokens"])
        assert agent["metadata"]["cache_write_input_tokens"] == usage["writes_30m"] + usage["writes_12h"]
        total.update(usage)
        times = s["agent_execution"]
        seconds = (datetime.fromisoformat(times["finished_at"]) - datetime.fromisoformat(times["started_at"])).total_seconds()
        assert 0 < seconds <= CFG["agent_timeout_seconds_per_session"]
        sessions.append(dict(id=sid, virtual_time=TIMES[i], hint=hinted, agent_seconds=round(seconds, 3),
                             calls=calls, usage=dict(usage)))
    audit = [row["tool"] for row in state["apps"]["files"]["audit"] if row["actor"] == "agent"]
    assert files == audit, (len(files), len(audit))
    score = data["outcome"]
    assert score["status"] == "scored" and score["audit_status"] == "complete"
    assert score["total"] == sum(score["scores"].values())
    assert score["full_pass"] == (score["total"] >= 95 and not score["F1"])
    reward = {"reward": 0 if score["F1"] else score["total"] / 100, "pass": int(score["full_pass"])}
    assert reward == data["reward"] == result["verifier_result"]["rewards"]
    summary, = job["stats"]["evals"].values()
    assert summary["n_trials"] == 1 and summary["n_errors"] == 0 and summary["metrics"] == [reward]
    return dict(label=label, job_url=record["job_url"], artifact_url=record["artifact_url"],
                artifact_digest=record["artifact_digest"], trial_id=result["id"], task_checksum=result["task_checksum"],
                models=sorted(models), started_at=result["started_at"], finished_at=result["finished_at"],
                sessions=sessions, usage=dict(total), estimate_usd=round(total["usd_times_10m"]/1e7, 7),
                outcome=score, reward=reward, archive_sha256=hashlib.sha256((HERE / f"{label}.json.xz").read_bytes()).hexdigest())


def main():
    assert __debug__, "Do not disable assertions"
    seen = set()
    trials = []
    for label in sys.argv[1:] or LABELS:
        row = verify(label, seen)
        trials.append(row)
        print(label, row["outcome"], row["usage"]["requests"], "requests, USD", row["estimate_usd"])
    if sys.argv[1:]:
        return
    workflow = json.loads((HERE / "workflow.json").read_bytes())
    assert workflow["id"] == 49142800552 and workflow["run_attempt"] == 1
    assert workflow["conclusion"] == "success" and len(workflow["jobs"]) == 6
    assert {j["html_url"] for j in workflow["jobs"] if j["conclusion"] == "success"} == {r["job_url"] for r in trials}
    for row in trials:
        assert row["models"] == [CFG["model"]]
    assert len({r["task_checksum"] for r in trials[:5]}) == 1
    assert trials[-1]["task_checksum"] != trials[0]["task_checksum"]
    assert len({r["artifact_digest"] for r in trials}) == 6
    unhinted = [row["outcome"] for row in trials[:5]]
    passes = sum(x["full_pass"] for x in unhinted)
    mean = sum(x["total"] for x in unhinted) / 5
    hinted = trials[5]["outcome"]
    usage = Counter()
    for row in trials:
        usage.update(row["usage"])
    summary = dict(valid_unhinted=5, passes=passes, mean_out_of_100=mean, hinted_points=hinted["total"],
                   numerical_criteria_met=passes == 0 and mean < 50 and hinted["total"] == 100 and hinted["full_pass"],
                   usage=dict(usage), estimate_usd=round(usage["usd_times_10m"]/1e7, 7))
    print(summary)
    return dict(summary=summary, trials=trials)


if __name__ == "__main__":
    report = main()
    if report is not None:
        assert report == json.loads((HERE / "batch.json").read_bytes())
