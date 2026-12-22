"""Read-only Harbor V6 evidence audit and usage analysis; never calls a model.

The audit reconstructs request bytes, compares independent logs and preserves
all attempted/incomplete runs. It does not claim a fresh physical-world replay
or third-party certification. Original evidence files are never modified.
"""
from __future__ import annotations

import argparse
from collections import Counter
from copy import deepcopy
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]


def digest(data):
    return hashlib.sha256(data).hexdigest()


class Evidence:
    def __init__(self, root):
        self.root = root
        self.hashes = {}

    def read(self, path, optional=False):
        if optional and not path.is_file():
            return None
        raw = path.read_bytes()
        self.hashes[str(path.relative_to(self.root))] = digest(raw)
        return json.loads(raw.decode("utf8"))


def load_ordered_contract(source_root):
    # A separate, isolated interpreter avoids accidentally importing a newer
    # live module already cached in sys.modules. This only constructs schemas.
    code = ("import sys,json;sys.path.insert(0,sys.argv[1]);"
            "from luggage_bench.v6_environment import EnvironmentV6;"
            "from luggage_bench.model_runner import SYSTEM_PROMPT;"
            "print(json.dumps({'schemas':EnvironmentV6().tool_schemas(),'instructions':SYSTEM_PROMPT},ensure_ascii=False))")
    result = subprocess.run([sys.executable, "-I", "-X", "utf8", "-B", "-c", code, str(source_root)],
                            capture_output=True, text=True, encoding="utf8", timeout=30, check=True)
    contract = json.loads(result.stdout)
    contract["wire_schemas"] = [
        {"type": "function", "name": row["function"]["name"].replace(".", "__"),
         "description": row["function"].get("description", ""),
         "parameters": row["function"]["parameters"], "strict": False}
        for row in contract["schemas"]]
    return contract


def normalized_trace(rows):
    fields = ("session_id", "timestamp", "completed_at", "tool", "arguments", "result")
    return [{key: row.get(key) for key in fields} for row in rows
            if row.get("source") != "controller_session_boundary"]


def find_frozen_plan(reader, directory, freeze, runtime_plan):
    """Locate the exact plan only among hash-verified frozen inputs.

    Main validation and the date-explicit diagnostic use different paths and
    schemas. An unlisted JSON file, even with identical content, is not proof.
    """
    supported = {"luggage-bench-experiment-plan/2.0", "luggage-bench-history-date-diagnostic/1.0"}
    schema = runtime_plan.get("schema")
    if schema not in supported:
        raise ValueError("Unrecognized frozen experiment schema: " + str(schema))
    matches = []
    for row in freeze["source_files"]:
        if not row["path"].endswith(".json"):
            continue
        path = directory / "frozen-inputs" / row["path"]
        raw = path.read_bytes()
        if digest(raw) != row["sha256"]:
            raise ValueError("Frozen JSON hash differs from recorded input: " + row["path"])
        try:
            value = reader.read(path)
        except (ValueError, UnicodeError):
            continue
        if isinstance(value, dict) and value.get("schema") == schema and value == runtime_plan:
            matches.append({"path": row["path"], "sha256": row["sha256"], "schema": schema})
    if runtime_plan.get("task_version") == "6.1.1":
        # host/stage.py also stages the packaged mirror for distribution.
        canonical = "experiments/gpt-6-astra/v6-experiment.json"
        mirror = "lifepacks/station-change-luggage-v6-en/host/" + canonical
        if sorted(m["path"] for m in matches) != [canonical, mirror] or len({m["sha256"] for m in matches}) != 1:
            raise ValueError("Missing or mismatched staged plan mirror")
        return next(m for m in matches if m["path"] == canonical)
    if len(matches) != 1:
        raise ValueError("Runtime plan must match exactly one hash-verified frozen experiment plan; "
                         f"found {len(matches)}")
    return matches[0]


def request_cost(request, pricing):
    """Unknown cache classes, missing usage, or nonstandard tiers stay unknown."""
    usage = request.get("usage")
    reasons = []
    counts = {key: 0 for key in ("input_tokens", "ordinary_input_tokens", "cached_input_tokens",
              "cache_write_30m_tokens", "cache_write_12h_tokens", "output_tokens", "reasoning_tokens", "total_tokens")}
    if not isinstance(usage, dict) or not all(type(usage.get(k)) is int and usage[k] >= 0 for k in ("input_tokens", "output_tokens")):
        return {"counts": counts, "usage_reported": False, "estimated_cost_usd": None,
                "unpriced_reasons": ["missing_or_invalid_usage"]}
    details = usage.get("input_tokens_details")
    if details is None:
        details = {}
        if usage["input_tokens"]:
            reasons.append("missing_input_token_categories")
    if not isinstance(details, dict):
        details = {}
        reasons.append("invalid_input_token_categories")
    writes = details.get("cache_write_tokens_details") or {}
    if not isinstance(writes, dict):
        writes = {}
        reasons.append("invalid_cache_write_categories")
    cached = details.get("cached_tokens", 0)
    written = details.get("cache_write_tokens", 0)
    short, long = writes.get("ttl_30m_tokens", 0), writes.get("ttl_12h_tokens", 0)
    if not all(isinstance(n, int) and not isinstance(n, bool) and n >= 0 for n in (cached, written, short, long)):
        return {"counts": counts, "usage_reported": False, "estimated_cost_usd": None,
                "unpriced_reasons": ["invalid_cache_token_counts"]}
    if short + long != written:
        reasons.append("unclassified_cache_write_tokens")
    for key, value in details.items():
        if key not in ("cached_tokens", "cache_write_tokens", "cache_write_tokens_details") and value:
            reasons.append("unknown_input_category:" + key)
    for key, value in writes.items():
        if key not in ("ttl_30m_tokens", "ttl_12h_tokens") and value:
            reasons.append("unknown_cache_write_category:" + key)
    ordinary = usage["input_tokens"] - cached - written
    if ordinary < 0:
        reasons.append("cache_categories_exceed_input")
    output_details = usage.get("output_tokens_details") or {}
    if not isinstance(output_details, dict):
        output_details = {}
        reasons.append("invalid_output_token_categories")
    reasoning = output_details.get("reasoning_tokens", 0)
    if type(reasoning) is not int or not 0 <= reasoning <= usage["output_tokens"]:
        reasoning = 0
        reasons.append("invalid_reasoning_token_count")
    total = usage.get("total_tokens", usage["input_tokens"] + usage["output_tokens"])
    if type(total) is not int or total != usage["input_tokens"] + usage["output_tokens"]:
        total = usage["input_tokens"] + usage["output_tokens"]
        reasons.append("inconsistent_total_tokens")
    for key, value in output_details.items():
        if key not in ("reasoning_tokens",) and value:
            reasons.append("unknown_output_category:" + key)
    counts.update(input_tokens=usage["input_tokens"], ordinary_input_tokens=ordinary,
                  cached_input_tokens=cached, cache_write_30m_tokens=short, cache_write_12h_tokens=long,
                  output_tokens=usage["output_tokens"], reasoning_tokens=reasoning, total_tokens=total)
    tier = request.get("service_tier")
    if tier not in ("default", "standard"):
        reasons.append("unknown_or_nonstandard_service_tier:" + str(tier))
    rates = (pricing or {}).get("per_million_standard_tokens") or {}
    if not rates:
        reasons.append("no_frozen_pricing_reference")
    rate_counts = {"ordinary_input": ordinary, "cached_input": cached, "cache_write_30m": short,
                   "cache_write_12h": long, "output_including_reasoning": usage["output_tokens"]}
    for key, count in rate_counts.items():
        if count and key not in rates:
            reasons.append("missing_price:" + key)
    amount = None
    threshold = (pricing or {}).get("long_prompt_threshold")
    long_prompt = isinstance(threshold, int) and usage["input_tokens"] > threshold
    if long_prompt and any(k not in pricing for k in ("long_prompt_input_multiplier", "long_prompt_output_multiplier")):
        reasons.append("missing_long_prompt_multipliers")
    if not reasons:
        inputs = sum(rate_counts[k] * rates.get(k, 0) for k in rate_counts if k != "output_including_reasoning")
        outputs = usage["output_tokens"] * rates["output_including_reasoning"]
        if long_prompt:
            inputs *= pricing["long_prompt_input_multiplier"]
            outputs *= pricing["long_prompt_output_multiplier"]
        amount = round((inputs + outputs) / 1_000_000, 10)
    return {"counts": counts, "usage_reported": True, "estimated_cost_usd": amount,
            "service_tier": tier, "long_prompt_rates_applied": long_prompt, "unpriced_reasons": sorted(set(reasons))}


def usage_summary(requests, pricing):
    rows = [request_cost(r, pricing) for r in requests]
    totals = Counter()
    for row in rows:
        totals.update(row["counts"])
    return {"requests": len(requests), "requests_with_usage": sum(r["usage_reported"] for r in rows),
            "tokens": dict(totals), "estimated_cost_usd": round(sum(r["estimated_cost_usd"] for r in rows), 10)
            if rows and all(r["estimated_cost_usd"] is not None for r in rows) else None,
            "known_requests_estimated_cost_usd": round(sum(r["estimated_cost_usd"] or 0 for r in rows), 10),
            "unpriced_requests": [{"request_index": i + 1, "response_id": requests[i].get("response_id"),
                                   "reasons": r["unpriced_reasons"]} for i, r in enumerate(rows) if r["unpriced_reasons"]],
            "reported_models": sorted({r.get("model", "unreported") for r in requests}),
            "reported_efforts": sorted({(r.get("reasoning") or {}).get("effort", "unreported") for r in requests}),
            "service_tiers": dict(Counter(str(r.get("service_tier")) for r in requests))}


def audit_session(reader, directory, sid, plan, hint, hinted, contract):
    agent = directory / "agent"
    execution = reader.read(agent / "execution.json", optional=True)
    live = reader.read(agent / "live.json", optional=True)
    public_trace = reader.read(agent / "public-tool-trace.json", optional=True) or []
    initial = reader.read(agent / "initial-observation.json", optional=True)
    final = reader.read(agent / "final-observation.json", optional=True)
    snapshot = reader.read(directory / "artifacts/luggage-state.json", optional=True)
    outcome = reader.read(directory / "verifier/outcome.json", optional=True)
    reward = reader.read(directory / "verifier/reward.json", optional=True)
    verifier_state = reader.read(directory / "verifier/state.json", optional=True)
    adapter_error = reader.read(agent / "adapter-error.json", optional=True)
    checks = {}
    errors = []
    checks["complete_execution_and_snapshots"] = all(x is not None for x in (execution, live, initial, final, snapshot, outcome, reward, verifier_state))
    if adapter_error:
        errors.append({"kind": "adapter_error", "detail": adapter_error})
    if not live:
        return {"session_id": sid, "checks": checks, "errors": errors, "requests": 0}, [], snapshot
    record = execution or live
    if record.get("error"):
        errors.append({"kind": "api_error", "detail": record["error"]})
    requests = live.get("requests", [])
    if execution:
        checks["execution_matches_live_requests_and_messages"] = execution["requests"] == requests and execution["messages"] == live["messages"]
        checks["declared_schema_matches_frozen_source"] = execution["tool_schemas"] == contract["wire_schemas"]
        checks["endpoint_matches_plan"] = execution["base_url"] == plan["base_url"]
        checks["hint_flag_matches_plan"] = execution["hinted"] == (hinted and sid == plan.get("hint_session", "morning"))
    checks["requested_model_effort_and_budget_match_plan"] = record.get("model") == plan["model"] and \
        record.get("request_options") == {"reasoning_effort": plan["reasoning_effort"], "max_output_tokens": plan["max_output_tokens"]}
    checks["instructions_match_frozen_source"] = record.get("instructions") == contract["instructions"]
    checks["live_trace_matches_public_trace"] = normalized_trace(live.get("trace", [])) == normalized_trace(public_trace)
    if snapshot:
        service_trace = [r for r in snapshot["trace"] if r.get("session_id") == sid]
        checks["facade_and_service_traces_equal"] = normalized_trace(public_trace) == normalized_trace(service_trace)
        checks["independent_verifier_equals_snapshot_report"] = outcome == snapshot["report"]
        checks["independent_verifier_reproduces_state"] = verifier_state == snapshot["state"]
        checks["harbor_reward_matches_actual_score"] = reward == {"reward": snapshot["report"]["score"] / 100,
                                                                 "full_success": int(snapshot["report"]["passed"])}
        apps, state = snapshot["official_apps"], snapshot["state"]
        checks["core_app_clocks_match_physical_world"] = all(datetime.fromisoformat(app["virtual_now"]) ==
            datetime.fromisoformat(state["now"]) for app in apps.values())
        checks["core_notes_match_scored_notes"] = {n["id"]: n["body"] for n in apps["notes"]["data"]["notes"]} == \
            {n["id"]: n["text"] for n in state["notes"]}
        def minute(value):
            parsed = datetime.fromisoformat(value)
            return parsed.hour * 60 + parsed.minute
        core_calendar = [{"id": e["id"], "location": e["location"], "start": minute(e["start"]),
                          "end": minute(e["end"]), "train_id": e["title"].removeprefix("Return train ")}
                         for e in apps["calendar"]["data"]["events"]]
        checks["core_calendar_matches_scored_calendar"] = sorted(core_calendar, key=lambda r: r["id"]) == sorted(state["calendar"], key=lambda r: r["id"])
        core_reminders = [json.loads(t["description"]) for t in apps["tasks"]["data"]["tasks"]
                          if t["list"] == "Travel reminders" and t["status"] != "cancelled"]
        checks["core_tasks_match_scored_reminders"] = sorted(core_reminders, key=lambda r: r["id"]) == sorted(state["reminders"], key=lambda r: r["id"])
    initial_count = 1 + int(hinted and sid == plan.get("hint_session", "morning"))
    messages = deepcopy(live["messages"][:initial_count])
    checks["fresh_correct_initial_observation"] = bool(messages) and messages[0].get("role") == "user" and \
        json.loads(messages[0].get("content", "null")) == initial and initial.get("session_id") == sid
    checks["hint_content_and_scope"] = (len(messages) == 2 and messages[1] == {"role": "user", "content": hint}) \
        if initial_count == 2 else len(messages) == 1
    ordered_trace = live.get("trace", [])
    cursor = 0
    hash_results = []
    trace_calls_match = True
    mapped = {r["function"]["name"].replace(".", "__"): r["function"]["name"] for r in contract["schemas"]}

    def consume(name, arguments):
        nonlocal cursor, trace_calls_match
        if cursor >= len(ordered_trace):
            trace_calls_match = False
            return None
        row = ordered_trace[cursor]
        cursor += 1
        trace_calls_match &= row["tool"] == name and row["arguments"] == arguments
        return row

    for number, request in enumerate(requests, 1):
        options = record["request_options"]
        payload = {"model": record["model"], "instructions": record["instructions"], "input": messages,
                   "tools": contract["wire_schemas"], "tool_choice": "auto", "store": False,
                   "include": ["reasoning.encrypted_content"], "reasoning": {"effort": options["reasoning_effort"]},
                   "max_output_tokens": options["max_output_tokens"]}
        raw = json.dumps(payload).encode("utf8")
        hash_results.append({"turn": number, "sha256_match": digest(raw) == request.get("request_sha256"),
                             "length_match": len(raw) == request.get("request_bytes")})
        output = request.get("output")
        if request.get("status") != "success" or not isinstance(output, list):
            continue
        messages.extend(deepcopy(output))
        if request.get("response_status") != "completed":
            continue
        calls = [r for r in output if r.get("type") == "function_call"]
        if not calls:
            text = "\n".join(part.get("text", "") for r in output if r.get("type") == "message"
                             for part in r.get("content", []) if part.get("type") == "output_text")
            consume("finish", {"message": text})
        for item in calls:
            try:
                name = item["name"]
                arguments = json.loads(item.get("arguments", "{}"))
                if not isinstance(arguments, dict):
                    raise ValueError("not an object")
            except (KeyError, ValueError, TypeError, AttributeError):
                output_value = {"ok": False, "error": {"code": "invalid_tool_call", "message": "Tool call must include a name and JSON-object arguments"}}
            else:
                row = consume(mapped.get(name, name), arguments)
                if row is None or row.get("observation_status", "received") != "received":
                    continue
                output_value = row["result"]
            messages.append({"type": "function_call_output", "call_id": item["call_id"],
                             "output": json.dumps(output_value, ensure_ascii=False)})
    checks["all_request_hashes_and_lengths_match"] = bool(hash_results) and all(r["sha256_match"] and r["length_match"] for r in hash_results)
    checks["api_calls_match_tool_trace"] = trace_calls_match and cursor == len(ordered_trace)
    checks["reconstructed_full_message_history_matches"] = messages == live["messages"]
    successful = [r for r in requests if r.get("status") == "success"]
    checks["all_reported_models_and_efforts_match"] = bool(successful) and all(r.get("model") == plan["model"] and
        (r.get("reasoning") or {}).get("effort") == plan["reasoning_effort"] for r in successful)
    return {"session_id": sid, "checks": checks, "errors": errors, "requests": len(requests),
            "request_hash_checks": hash_results, "trace_actions": len(public_trace),
            "stop_reason": record.get("stop_reason", live.get("status"))}, requests, snapshot


def analyze(directory, *, smoke=False, source_root=None):
    directory = directory.resolve()
    reader = Evidence(directory)
    if smoke:
        started = reader.read(directory / "smoke-started.json")
        if started.get("mode") != "OFFLINE_FAKE_NO_API":
            raise ValueError("--smoke requires an explicitly marked fake-provider run")
        executions = list(directory.glob("harbor/*/*/steps/morning/agent/execution.json"))
        first = reader.read(executions[0])
        plan = {"model": "gpt-6-astra", "reasoning_effort": "high", "max_output_tokens": 8192,
                "base_url": first["base_url"], "hint_session": "morning", "run_order": ["offline-fake-smoke"]}
        attempts = [{"run_id": "offline-fake-smoke", "variant": "stored", "hinted": False, "status": "harbor_returned", "pool": "offline_smoke"}]
        hint = ""
        source_root = source_root or ROOT
        frozen_checks = {"not_a_frozen_capability_batch": True}
    else:
        plan = reader.read(directory / "plan.json")
        attempts = reader.read(directory / "attempts.json", optional=True) or []
        freeze = reader.read(directory / "freeze.json")
        source_root = source_root or directory / "frozen-inputs"
        bad = []
        for row in freeze["source_files"]:
            path = directory / "frozen-inputs" / row["path"]
            if not path.is_file() or digest(path.read_bytes()) != row["sha256"]:
                bad.append(row["path"])
        frozen_checks = {"frozen_file_hashes_match": not bad, "mismatched_files": bad,
                         "files_checked": len(freeze["source_files"])}
        if bad:
            raise ValueError("Refusing to import modified frozen source: " + ", ".join(bad))
        hint = (directory / "frozen-inputs" / plan["hint_file"]).read_text(encoding="utf8").strip()
        frozen_checks["frozen_plan"] = find_frozen_plan(reader, directory, freeze, plan)
        frozen_checks["runtime_plan_matches_frozen_plan"] = True
    contract = load_ordered_contract(source_root)
    by_id = {a["run_id"]: a for a in attempts}
    order = list(plan["run_order"]) + [a["run_id"] for a in attempts if a["run_id"] not in plan["run_order"]]
    rows, all_requests, response_ids = [], [], []
    finished_batch = (directory / "batch-completed.json").is_file() or smoke
    for run_id in order:
        attempt = by_id.get(run_id)
        variant = (attempt or {}).get("variant", run_id.split("-")[0])
        hinted = (attempt or {}).get("hinted", "-hinted-" in run_id)
        row = {"run_id": run_id, "variant": variant, "hinted": hinted,
               "pool": (attempt or {}).get("pool", "main_validation" if variant == "stored" else "history_diagnostic"),
               "attempt": attempt, "status": "not_started" if attempt is None else "in_progress", "sessions": [], "errors": []}
        trials = sorted(p for p in (directory / "harbor" / run_id).glob("*") if p.is_dir() and (p / "steps").is_dir())
        requests, final_snapshot = [], None
        # Count saved inference even when an adapter, verifier or duplicate
        # trial made the outcome invalid. Never discard paid error attempts.
        for candidate in trials:
            for sid in ("morning", "afternoon"):
                base = candidate / "steps" / sid / "agent"
                saved = reader.read(base / "live.json", optional=True) or reader.read(base / "execution.json", optional=True)
                if saved:
                    requests.extend(saved.get("requests", []))
        if len(trials) == 1:
            trial = trials[0]
            trial_result = reader.read(trial / "result.json", optional=True)
            if trial_result:
                for value in [trial_result] + (trial_result.get("step_results") or []):
                    if value.get("exception_info"):
                        row["errors"].append({"kind": "harbor_exception", "detail": value["exception_info"]})
            try:
                for sid in ("morning", "afternoon"):
                    session, session_requests, snapshot = audit_session(reader, trial / "steps" / sid, sid, plan, hint, hinted, contract)
                    row["sessions"].append(session)
                    row["errors"].extend(session["errors"])
                    if sid == "afternoon":
                        final_snapshot = snapshot
            except Exception as exc:
                row["errors"].append({"kind": "audit_read_error", "error_type": type(exc).__name__, "detail": str(exc)})
            row["trial_path"] = str(trial.relative_to(directory))
        elif len(trials) > 1:
            row["errors"].append({"kind": "multiple_trials_for_single_attempt", "count": len(trials)})
        if attempt and attempt.get("status") == "error":
            row["errors"].append({"kind": "controller_error", "detail": attempt.get("error")})
        checks_ok = len(row["sessions"]) == 2 and all(all(s["checks"].values()) for s in row["sessions"])
        row["evidence_checks_passed"] = checks_ok
        if attempt and attempt.get("status") == "invalidated":
            row["status"] = "invalidated"
        elif row["errors"]:
            row["status"] = "error"
        elif attempt and (attempt.get("completed_at") or attempt.get("status") == "harbor_returned"):
            row["status"] = "valid" if checks_ok else "invalidated"
        elif finished_batch and attempt:
            row["status"] = "error"
        if final_snapshot:
            report = final_snapshot["report"]
            row.update(score=report["score"], max_score=report["max_score"], passed=report["passed"],
                       points={k: v["points"] for k, v in report["checks"].items()},
                       compliance=report.get("compliance"),
                       final_state={k: final_snapshot["state"].get(k) for k in ("session_id", "minute", "location", "bag", "spent", "booking")})
        row["usage"] = usage_summary(requests, plan.get("pricing_reference"))
        row["response_ids"] = [r["response_id"] for r in requests if r.get("response_id")]
        rows.append(row)
        all_requests.extend(requests)
        response_ids.extend(r["response_id"] for r in requests if r.get("response_id"))
    duplicates = sorted(k for k, count in Counter(response_ids).items() if count > 1)
    for row in rows:
        conflicting_ids = sorted(set(row["response_ids"]) & set(duplicates))
        if conflicting_ids and row["status"] == "valid":
            row["status"] = "invalidated"
            row["errors"].append({"kind": "duplicate_response_ids", "ids": conflicting_ids})
            row["evidence_checks_passed"] = False
    groups = {}
    for variant in sorted({row["variant"] for row in rows}):
        for hinted in (False, True):
            group = [r for r in rows if r["variant"] == variant and r["hinted"] == hinted]
            if not group:
                continue
            valid = [r for r in group if r["status"] == "valid"]
            groups[f"{variant}/{'hinted' if hinted else 'unhinted'}"] = {
                "planned": len(group), "attempted": sum(r["attempt"] is not None for r in group),
                "status_counts": dict(Counter(r["status"] for r in group)), "valid_runs": len(valid),
                "scores": [r["score"] for r in valid], "passed": sum(r["passed"] for r in valid),
                "pass_rate": sum(r["passed"] for r in valid) / len(valid) if valid else None,
                "mean_normalized_score": sum(r["score"] / r["max_score"] for r in valid) / len(valid) if valid else None,
                "denominator": "valid runs only; every error, invalidation and unfinished planned attempt is listed"}
    audit_passed = not duplicates and all(r["evidence_checks_passed"] for r in rows if r["attempt"] is not None) and \
        all(value for key, value in frozen_checks.items() if isinstance(value, bool))
    return {"schema": "luggage-harbor-v6-analysis/1.0", "analyzed_at": datetime.now(timezone.utc).isoformat(),
            "batch": directory.name, "mode": "OFFLINE_FAKE_NO_API" if smoke else "actual_saved_model_evidence",
            "experiment": {key: plan[key] for key in ("schema", "task_version", "fixture_revision", "parent_batch", "interpretation") if key in plan},
            "capability_measurement": not smoke, "groups": groups, "runs": rows,
            "pricing_reference": plan.get("pricing_reference"), "usage": usage_summary(all_requests, plan.get("pricing_reference")),
            "frozen_checks": frozen_checks, "duplicate_response_ids": duplicates, "audit_passed": audit_passed,
            "all_attempts_match_plan": len(attempts) == len(plan["run_order"]) and [a["run_id"] for a in attempts] == plan["run_order"],
            "evidence_file_sha256": reader.hashes,
            "limitations": ["Local read-only consistency audit, not third-party or official acceptance.",
                            "Compares actual service traces, host traces and separate-verifier reports; does not re-execute the full Core world.",
                            "Costs are estimates from frozen plan prices and reported usage, not invoices; unknown categories remain unpriced.",
                            "Small samples do not establish a population-level success probability."]}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    outputs = parser.add_mutually_exclusive_group(required=True)
    outputs.add_argument("--output", type=Path)
    outputs.add_argument("--output-dir", type=Path)
    parser.add_argument("--smoke", action="store_true")
    parser.add_argument("--source-root", type=Path)
    args = parser.parse_args()
    targets = [args.output] if args.output else [args.output_dir / name for name in
                                               ("summary.json", "cost-analysis.json", "independent-audit.json")]
    if any(path.exists() for path in targets):
        raise SystemExit("Refusing to overwrite an existing analysis")
    result = analyze(args.directory, smoke=args.smoke, source_root=args.source_root)
    if args.output:
        documents = [result]
    else:
        summary = {k: result[k] for k in ("schema", "analyzed_at", "batch", "mode", "experiment", "capability_measurement", "groups", "all_attempts_match_plan", "audit_passed")}
        summary["runs"] = [{k: v for k, v in row.items() if k not in ("sessions",)} for row in result["runs"]]
        summary["note"] = "Both unhinted histories contribute to the overall mean. Hinted results are separate. Retain every attempt."
        costs = {"schema": "luggage-harbor-v6-cost-analysis/1.0", "batch": result["batch"],
                 "mode": result["mode"], "pricing_reference": result["pricing_reference"], "total_usage": result["usage"],
                 "runs": [{"run_id": row["run_id"], "status": row["status"], "usage": row["usage"]} for row in result["runs"]],
                 "note": "Estimates use frozen plan prices and actual returned usage; not an invoice. Unknown categories and tiers remain unpriced."}
        documents = [summary, costs, result]
    for path, document in zip(targets, documents):
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(document, ensure_ascii=False, indent=2) + "\n", encoding="utf8")
    print(json.dumps({"analysis_files": [str(p) for p in targets], "groups": result["groups"],
                      "requests": result["usage"]["requests"], "estimated_cost_usd": result["usage"]["estimated_cost_usd"],
                      "duplicate_response_ids": result["duplicate_response_ids"]}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
