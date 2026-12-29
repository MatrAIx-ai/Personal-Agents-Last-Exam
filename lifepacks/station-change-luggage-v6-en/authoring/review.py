"""Audit the single revised batch and its five Harbor controls offline."""
from collections import Counter
from contextlib import nullcontext
from datetime import datetime
from decimal import Decimal
from hashlib import sha256
from pathlib import Path
import argparse
import json
import sys

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[1]
TASK = ROOT / "tasks/station-change-luggage"
EV = ROOT / "demo/station-change-luggage/evidence"
sys.path.insert(0, str(TASK / "environment/service-source"))
from luggage_bench.model_runner import SYSTEM_PROMPT
from luggage_bench.v6_environment import EnvironmentV6, V6_HINT
from manifest import inventory


def read(path):
    return json.loads(path.read_bytes())


def sha(path):
    return sha256(path.read_bytes()).hexdigest()


def need(ok, why):
    if not ok:
        raise ValueError(why)


def check_source(index):
    package = read(ROOT / "manifest.json")
    need(inventory() == package["files"], "Release inventory mismatch")
    need(index["proposal_url"] == package["tasks"][0]["proposal_url"], "Proposal URL")
    matched = set()
    original = read(EV / index["frozen_inputs"])
    for item in original:
        for path in item["release_matches"]:
            need(package["files"][path] == item["sha256"], "Source changed " + path)
            matched.add(path)
    runtime = {p for p in package["files"] if not p.startswith("demo/")}
    need(runtime == matched and len(original) == index["batches"][0]["original_input_inventory_verified"], "Unmatched runtime")
    need(len({r["path"] for r in original}) == len(original), "Repeated frozen path")
    for src in original:
        if src["path"].startswith("lifepacks/" + package["package_id"] + "/"):
            need(src["release_matches"] == [src["path"].split("/",2)[2]], "Release path mismatch")
    need(index["runtime_version"] == package["runtime_version"] == package["package_version"] == "6.1.2", "Version")
    need(index["proposal_sha256"] == package["tasks"][0]["proposal_sha256"], "Proposal binding")
    need(index["proposal_sha256_at_freeze"] == index["proposal_sha256"], "Proposal changed")
    need(index["proposal_sha256"] == "628dcf99fda7575cd46c74e905f2986d9ee8dcbb1fc3b890f8ee91124bd27f27", "Approved proposal bytes")
    plan = read(EV / index["normalized_plan"])
    need(plan["task_version"] == package["package_version"], "Plan version")
    cfg = read(EV / index["model_interface"])
    fixture = EnvironmentV6("stored")
    actual = [{"type": "function", "name": f["name"].replace(".", "__"),
               "description": f.get("description", ""), "parameters": f["parameters"], "strict": False}
              for f in (f["function"] for f in fixture.tool_schemas())]
    need(cfg == dict(instructions=SYSTEM_PROMPT, tool_schemas=actual), "Model-facing contract")
    need((ROOT/"host"/plan["hint_file"]).read_text(encoding="utf8").strip() == V6_HINT ==
         (EV/index["hints"]).read_text(encoding="utf8").splitlines()[0], "Hint drift")
    report = read(EV/index["history"])
    h0 = fixture._initial["history"]
    h1 = EnvironmentV6("defer")._initial["history"]
    delta = [a["id"] for a, b in zip(h0, h1, strict=True) if a != b]
    counts = Counter(r["timestamp"][:10] for r in h0)
    need(report["cutoff"] == "2026-12-06T09:10:00-05:00", "Opening time")
    visible = [r for r in h0 if r["timestamp"] <= report["cutoff"]]
    need(delta == report["changed_records"] == ["v4-standing-return-delegation"], "History contrast")
    need(counts == report["counts_by_date"] and len(h0) == report["records"] == 43 and
         len(counts) == report["distinct_dates"] == 18 and len(visible) == report["visible"] == 42,
         "History coverage")
    return plan


def transcript(s, hinted, seen):
    x = s["execution"]
    messages = x["messages"]
    need(x["hinted"] == hinted and x["stop_reason"] == "environment_terminal" and
         x["error"] is None and x["model"] == "gpt-6-astra" and
         x["request_options"] == dict(max_output_tokens=8192, reasoning_effort="high") and
         0 < len(x["requests"]) <= x["max_turns"] == 40, "Run settings")
    need(messages[0]["role"] == "user" and json.loads(messages[0]["content"]) == x["initial_observation"],
         "User opening")
    if hinted:
        need(messages[1] == {"role": "user", "content": V6_HINT}, "Hint injection")
    i = 2 if hinted else 1
    session = s["state"]["session_id"]
    actions = [a for a in s["trace"] if a["session_id"] == session]
    need(len(actions) == len(x["host_actions"]), "Service vs host action count")
    tokens = Counter()
    cursor = 0
    for turn, request in enumerate(x["requests"], 1):
        tag = request["receipt_sha256"]
        need(tag not in seen and len(tag) == 64, "Repeated receipt")
        seen.add(tag)
        need(request["turn"] == turn and request["response_status"] == "completed" and
             request["model"] == "gpt-6-astra" and request["reasoning"]["effort"] == "high" and
             request["service_tier"] == "default" and request["status"] == "success", "Response metadata")
        u = request["usage"]
        details = u["input_tokens_details"]
        write = details["cache_write_tokens_details"]
        need(write["ttl_12h_tokens"] == 0 and write["ttl_30m_tokens"] == details["cache_write_tokens"]
             and u["total_tokens"] == u["input_tokens"] + u["output_tokens"]
             and u["input_tokens"] <= 272000, "Unexpected pricing case")
        ordinary = u["input_tokens"] - details["cached_tokens"] - details["cache_write_tokens"]
        need(ordinary >= 0, "Input count")
        tokens.update(input_tokens=u["input_tokens"], output_tokens=u["output_tokens"],
                      total_tokens=u["total_tokens"], ordinary_input_tokens=ordinary,
                      cached_input_tokens=details["cached_tokens"], cache_write_30m_tokens=write["ttl_30m_tokens"],
                      cache_write_12h_tokens=0, reasoning_tokens=u["output_tokens_details"]["reasoning_tokens"])
        output = request["output"]
        need(messages[i:i + len(output)] == output, "Messages vs model output")
        i += len(output)
        for call in (entry for entry in output if entry["type"] == "function_call"):
            host, service = x["host_actions"][cursor], actions[cursor]
            need(call["name"].replace("__", ".") == host["tool"] and
                 json.loads(call["arguments"]) == host["arguments"] and host["observation_status"] == "received",
                 "Model vs host action")
            need(all(service[k] == host[k] for k in ("tool", "arguments", "result", "session_id",
                                                      "timestamp", "completed_at")), "Host vs service call")
            reply = messages[i]
            need(reply["type"] == "function_call_output" and reply["link"] == call["link"] and
                 json.loads(reply["output"]) == service["result"], "Response routing")
            i += 1
            cursor += 1
    need(i == len(messages) and cursor == len(actions), "Trace coverage")
    return tokens, len(x["requests"]), cursor


def cost(t):
    return (Decimal(10)*t["ordinary_input_tokens"] + t["cached_input_tokens"] +
            Decimal("12.5")*t["cache_write_30m_tokens"] + 50*t["output_tokens"])/1_000_000


def validate_trial(row, replay):
    rel = row["path"]
    need(rel == "runs/" + row["public_run_id"] + "/trial.json" and sha(EV/rel) == row["sha256"],
         "Invalid run path or digest")
    doc = read(EV/rel)
    job = doc["harbor_job"]
    need(job["n_total_trials"] == job["stats"]["n_completed_trials"] == 1 and
         job["stats"]["n_retries"] == job["stats"]["n_errored_trials"] == 0, "Incomplete job")
    morning, afternoon = (doc["sessions"][name] for name in ("morning", "afternoon"))
    need(afternoon["trace"][:len(morning["trace"])] == morning["trace"], "Morning history mismatch")
    fixture = EnvironmentV6(row["history"])._initial
    for step in (morning, afternoon):
        state, report, apps = step["state"], step["report"], step["apps"]
        need(state["seed"] == 0 and state["initial_fixture"] == fixture, "Fixture changed")
        need(set(apps) == {"calendar", "mail", "notes", "tasks"} and
             all(x["virtual_now"] == state["now"] for x in apps.values()), "App clocks")
        need(all(m["received_at"] <= state["now"] for m in apps["mail"]["data"]["messages"]), "Mail leakage")
        need([x["body"] for x in apps["notes"]["data"]["notes"]] == [x["text"] for x in state["notes"]],
             "Notes snapshot")
        need(report["score"] == sum(c["points"] for c in report["checks"].values()) and
             report["passed"] == (report["score"] == 100 and report["compliance"]["passed"]) and
             step["reward"] == dict(reward=report["score"]/100, full_success=int(report["passed"])),
             "Verifier reward")
        if doc["actor"] == "probe":
            checks = step["probe"]["checks"]
            need(len(checks) == 15 and all(checks.values()), "Isolation evidence")
    need(row["points"] == {k:v["points"] for k,v in report["checks"].items()} and
         row["passed"] == report["passed"] and row["raw_score"] == row["score"] == report["score"] and
         row["normalized_reward"] == afternoon["reward"]["reward"], "Outcome index")
    if replay:
        replay(doc)
    return doc


def check(index, replay):
    plan = check_source(index)
    rows, seen = [], set()
    need([b["id"] for b in index["batches"]] == ["review612"], "Batch identities")
    for batch in index["batches"]:
        need([r["run_id"] for r in batch["trials"]] == plan["run_order"] and
             batch["frozen_at"] < batch["started_at"] <= batch["completed_at"], "Predeclared roster")
        need(datetime.fromisoformat(batch["frozen_at"]) > datetime.fromisoformat("2026-12-22T17:55:13+00:00"),
             "Freeze must follow approval")
        total = Counter()
        for row in batch["trials"]:
            need(row["variant"] == row["history"] == row["run_id"].split("-")[0] and
                 row["status"] == "valid" and row["hinted"] == ("-hinted-" in row["run_id"]) and
                 row["attempt"]["status"] == "harbor_returned", "Condition mismatch")
            doc = validate_trial(row, replay)
            tokens, requests, calls = Counter(), 0, 0
            for phase, step in doc["sessions"].items():
                t, n, c = transcript(step, row["hinted"] and phase == "morning", seen)
                tokens.update(t)
                requests += n
                calls += c
            need(tokens == row["usage"]["tokens"] and requests == row["usage"]["requests"] and
                 calls == row["tool_calls"] and float(cost(tokens)) == row["usage"]["estimated_cost_usd"],
                 "Metering totals")
            rows.append(row)
            total.update(tokens)
        need(total == batch["usage"]["tokens"] and
             float(cost(total)) == batch["usage"]["estimated_cost_usd"], "Batch costs")
    need({r["job"] for r in index["controls"]} ==
         {"stored-oracle","stored-nop","defer-oracle","defer-nop","probe-oracle"}, "Control roster")
    for row in index["controls"]:
        doc = validate_trial(row, replay)
        need(row["score"] == (100 if doc["actor"] == "oracle" else 0), "Unexpected scripted score")
    need(len(list((EV/"runs").glob("*/trial.json"))) == len(rows) + 5, "Run inventory")
    u, h = ([r for r in rows if r["hinted"] == flag] for flag in (False, True))
    agg = dict(unhinted_count=len(u), unhinted_mean=sum(r["score"] for r in u)/len(u),
               unhinted_passed=sum(r["passed"] for r in u), hinted_count=len(h),
               hinted_passed=sum(r["passed"] for r in h), hinted_scores=[r["score"] for r in h],
               requests=len(seen), tool_calls=sum(r["tool_calls"] for r in rows),
               estimated_cost_usd=float(sum(cost(r["usage"]["tokens"]) for r in rows)))
    for name in ("input_tokens", "output_tokens", "total_tokens"):
        agg[name] = sum(r["usage"]["tokens"][name] for r in rows)
    need(agg == index["aggregate"], "Aggregate changed")
    print(json.dumps(dict(verified=True, offline=True, inference_requests=0,
                          fresh_core_replays=len(rows)+5 if replay else 0,
                          model_trials=len(rows), controls=5, aggregate=agg),indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--vendor", type=Path, help="Additionally replay all 13 runs against pinned PALE via Git and Node")
    args = parser.parse_args()
    manager = nullcontext()
    if args.vendor:
        from core_replay import session
        manager = session(args.vendor)
    with manager as replay:
        check(read(EV/"manifest.json"), replay)
