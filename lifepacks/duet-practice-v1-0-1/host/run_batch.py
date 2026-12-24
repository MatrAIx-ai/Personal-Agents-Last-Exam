"""Host-only Responses diagnostics. Neither a Harbor run nor a claim of acceptance."""
from __future__ import annotations

import argparse
import copy
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone

PACKAGE = Path(__file__).resolve().parents[1]
TASK = PACKAGE / "tasks" / "duet-practice"
sys.path[:0] = [str(TASK / "environment/service-source"), str(TASK / "tests"), str(PACKAGE / "adapter")]
CONFIG = dict(task="duet-practice", version="1.0.1", model="gpt-6-astra",
              effort="high", max_output_tokens=8192, turns_per_session=40, timeout=300,
              sessions=2, retries=0, endpoint="https://api.openai.com/v1/responses",
              sampling="provider default", hint_at="morning opening only")


def spec(history, hinted=False, number=1):
    mode = "hinted" if hinted else "unhinted"
    return dict(id=f"{history}-{mode}-{number:02d}", history=history, scenario="recital", hinted=hinted)


DIAGNOSTIC = [spec("main"), spec("main", True)]
PLAN = [*DIAGNOSTIC,
        *(spec("main", False, n) for n in range(2, 6)),
        spec("alternate"), spec("alternate", True)]


def utc():
    return datetime.now(timezone.utc).isoformat()


def save(path, data):
    """Atomic publication, including on an interrupted rollout."""
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    tmp.replace(path)


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def sha(data):
    return hashlib.sha256(data).hexdigest()


def inputs(root):
    """No evidence, session output, credentials, hidden files or caches."""
    for tree in ("adapter", "host", "tasks"):
        for path in sorted((root / tree).rglob("*")):
            rel = path.relative_to(root)
            if any(p.startswith(".") or p == "__pycache__" for p in rel.parts):
                continue
            if path.is_file() and path.suffix not in (".pyc", ".log", ".tmp"):
                if path.is_symlink() or not path.resolve().is_relative_to(root):
                    raise ValueError("Nonlocal runtime input")
                yield rel, path.read_bytes()


def pinned(core_root):
    import fixtures
    core = None
    if core_root is not None:
        # Keep the external checkout separate from the task snapshot.
        for name in ("apps.registry.json", "runtime/core/runtime.cjs"):
            if not (core_root / name).is_file():
                raise ValueError("Expected a PALE checkout")
        core = {"node": subprocess.check_output(["node", "--version"], text=True).strip(),
                "apps.registry.json": sha((core_root / "apps.registry.json").read_bytes())}
        for prefix in ("runtime/core", "runtime/sdk", "apps", "examples/apps/mail", "examples/apps/calendar"):
            for p in sorted((core_root / prefix).rglob("*")):
                if p.is_file() and not p.name.startswith("."):
                    core[p.relative_to(core_root).as_posix()] = sha(p.read_bytes())
    return dict(config=CONFIG, runs=PLAN, diagnostic_count=len(DIAGNOSTIC), python=sys.version, hint=fixtures.HINT,
                backend="core" if core_root else "local", core=core,
                files={k.as_posix(): sha(v) for k, v in inputs(PACKAGE)})


def verify(out, core_root):
    freeze = read(out / "freeze.json")
    if freeze["plan"] != pinned(core_root):
        raise RuntimeError("Frozen inputs/configuration changed")
    copies = {k.as_posix(): sha(v) for k, v in inputs(out / "frozen-inputs")}
    if copies != freeze["plan"]["files"]:
        raise RuntimeError("Frozen copies changed")
    return freeze


def freeze(out, core_root):
    if out.is_relative_to(PACKAGE) and not out.is_relative_to(PACKAGE / "demo/duet-practice/evidence/runs"):
        raise ValueError("Use a fresh directory outside the package or below demo/duet-practice/evidence/runs")
    plan = pinned(core_root)
    out.mkdir(parents=True, exist_ok=False)
    for relative, data in inputs(PACKAGE):
        target = out / "frozen-inputs" / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
    save(out / "freeze.json", dict(created_utc=utc(), plan=plan))
    verify(out, core_root)


def transport(key):
    """The bearer is only present in the HTTPS request, never in task arguments."""
    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, *args, **kwargs):
            return None

    opener = urllib.request.build_opener(NoRedirect)

    def post(payload):
        request = urllib.request.Request(CONFIG["endpoint"], data=json.dumps(payload).encode(),
                                         headers={"Authorization": "Bearer " + key, "Content-Type": "application/json"})
        with opener.open(request, timeout=CONFIG["timeout"]) as response:
            data = response.read()
            if key.encode() in data:
                raise ValueError("Sensitive provider response")
            return json.loads(data)
    return post


def check(response, seen):
    if (response.get("error") is not None or response.get("model") != CONFIG["model"] or response["reasoning"]["effort"] != CONFIG["effort"]
            or response.get("status") not in ("completed", "incomplete") or not isinstance(response.get("output"), list)
            or not isinstance(response.get("id"), str) or not response["id"] or response["id"] in seen):
        raise ValueError("Incompatible or duplicate response")
    usage = response["usage"]
    if (not all(type(usage[k]) is int and usage[k] >= 0 for k in ("input_tokens", "output_tokens", "total_tokens"))
            or usage["input_tokens"] + usage["output_tokens"] != usage["total_tokens"]):
        raise ValueError("Inconsistent usage")
    seen.add(response["id"])


def wire(env):
    tools, names = [], {}
    for declaration in env.tools():
        item = declaration["function"]
        name = item["name"].replace(".", "__")
        if (not re.fullmatch(r"[a-zA-Z0-9_-]{1,64}", name) or name in names
                or name in ("snapshot", "grade", "advance", "exec", "python")):
            raise ValueError("Unexpected public tool name")
        names[name] = item["name"]
        tools.append(dict(type="function", name=name, description=item.get("description", ""),
                          parameters=item["parameters"], strict=False))
    return tools, names


def session(env, hint, post, target, seen, report):
    import fixtures
    target.mkdir()
    tools, names = wire(env)
    opening = copy.deepcopy(env.open())
    if hint:
        opening["request"] += "\n\n" + fixtures.HINT
    messages = [dict(role="user", content=json.dumps(opening, ensure_ascii=False))]
    reason = "request_budget"
    for turn in range(1, CONFIG["turns_per_session"] + 1):
        payload = dict(model=CONFIG["model"], reasoning={"effort": CONFIG["effort"]},
                       max_output_tokens=CONFIG["max_output_tokens"], store=False,
                       include=["reasoning.encrypted_content"], instructions=fixtures.SYSTEM_PROMPT,
                       tools=tools, tool_choice="auto", input=messages)
        tick = time.monotonic()
        path = target / f"{turn:02d}.json"
        log = dict(utc=utc(), simulated_at=env.now, request=payload, actions=[])
        save(path, log)
        try:
            response = post(payload)
            log["response"] = response
            check(response, seen)
            report["responses"].append({k: response.get(k) for k in ("id", "usage", "model", "reasoning", "service_tier")})
        finally:
            log.update(completed_utc=utc(), wall_seconds=time.monotonic() - tick)
            save(path, log)
        # Keep the serialized request unchanged as the conversation grows.
        messages = messages + response["output"]
        if response["status"] == "incomplete":
            if response.get("incomplete_details", {}).get("reason") != "max_output_tokens":
                raise ValueError("Unexplained provider interruption")
            reason = "output_budget"
            break
        calls = [x for x in response["output"] if x["type"] == "function_call"]
        if not calls:
            answer = "\n".join(p["text"] for x in response["output"] if x["type"] == "message"
                               for p in x["content"] if p["type"] == "output_text")
            calls = [dict(name="finish", arguments=json.dumps(dict(message=answer)), call_id="assistant-final")]
            reason = "assistant_final"
        for call in calls:
            if env.finished:
                break
            before = env.now
            try:
                args = json.loads(call["arguments"])
            except (TypeError, ValueError):
                args = None
            name = names.get(call["name"])
            result = env.call(name, args) if name and isinstance(args, dict) else dict(ok=False, error="Invalid tool call")
            log["actions"].append(dict(name=name, arguments=args, at=before, completed_at=env.now, result=result))
            save(path, log)
            messages.append(dict(type="function_call_output", call_id=call["call_id"], output=json.dumps(result)))
        if env.finished:
            return "assistant_final" if reason == "assistant_final" else "finish"
    before = env.now
    result = env.call("finish", {"message": "[Controller ended session at budget.]"})
    save(target / "controller.json", dict(reason=reason, at=before, completed_at=env.now, result=result))
    if not env.finished:
        raise RuntimeError("Controller could not end session")
    return reason


def run_one(specification, out, core_root, post, seen):
    import world
    import test_outcomes
    target = out / specification["id"]
    target.mkdir()
    tick = time.monotonic()
    report = dict(**specification, started_utc=utc(), valid=False, stop_reasons=[], responses=[])
    save(target / "result.json", report)
    try:
        core = None
        if core_root:
            from core import Core
            core = Core(core_root, target / "app-state")
        env = world.World(history=specification["history"], scenario=specification["scenario"], core=core)
        for index in range(CONFIG["sessions"]):
            if index:
                env.advance()
            if env.session != index or env.finished:
                raise RuntimeError("Session boundary mismatch")
            reason = session(env, index == 0 and specification["hinted"], post,
                             target / f"session-{index}", seen, report)
            report["stop_reasons"].append(reason)
            snapshot = env.snapshot()
            save(target / f"state-{index}.json", snapshot)
        grade = test_outcomes.grade(snapshot)
        if not (0 <= grade["points"] <= 100 and type(grade["full_pass"]) is bool
                and grade["full_pass"] == (grade["points"] == 100 and all(grade.get("gates", {}).values()))):
            raise ValueError("Invalid grade")
        report.update(valid=True, grade=grade)
    except Exception as error:
        report["infrastructure_error"] = type(error).__name__
        if isinstance(error, urllib.error.HTTPError):
            report["http_status"] = error.code
            error.close()
    finally:
        report.update(completed_utc=utc(), wall_seconds=time.monotonic() - tick)
        save(target / "result.json", report)
    return report


def grouped_scores(valid, fields):
    groups = {}
    for row in valid:
        key = "/".join(row[k] for k in fields)
        groups.setdefault(key, []).append(row)
    results = {}
    for key, subset in groups.items():
        blind = [r["grade"] for r in subset if not r["hinted"]]
        guided = [r["grade"] for r in subset if r["hinted"]]
        results[key] = dict(
            unhinted_scores=[g["points"] for g in blind],
            mean=sum(g["points"] for g in blind) / len(blind) if blind else None,
            unhinted_full_passes=sum(g["full_pass"] for g in blind),
            hinted_scores=[g["points"] for g in guided],
            hinted_full_passes=sum(g["full_pass"] for g in guided))
    return results


def summary(rows):
    valid = [r for r in rows if r["valid"]]
    unhinted = [r["grade"] for r in valid if not r["hinted"]]
    hinted = [r["grade"] for r in valid if r["hinted"]]
    scores = [g["points"] for g in unhinted]
    passes = sum(g["full_pass"] for g in unhinted)
    ids = [r["id"] for row in rows for r in row["responses"]]
    unique = len(set(ids)) == len(ids)
    ordered = [{k: r[k] for k in ("id", "history", "scenario", "hinted")} for r in rows] == PLAN[:len(rows)]
    complete = len(valid) == len(rows) and ordered and unique
    mean = sum(scores) / len(scores) if scores else None
    feasible = bool(hinted) and all(g["points"] == 100 and g["full_pass"] for g in hinted)
    eligible = complete and feasible and bool(scores) and passes == 0
    # All valid unhinted runs count, including the alternate practice goal.
    # A complete batch has five main unhinted runs and one alternate unhinted run.
    return dict(attempts=len(rows), valid=len(valid), responses=len(ids), unique_ids=unique,
                total_tokens=sum(r["usage"]["total_tokens"] for row in rows for r in row["responses"]),
                billing="Use recorded usage and applicable rates. No invoice supplied.",
                unhinted_scores=scores, mean=mean, unhinted_full_passes=passes, hinted_scores=[g["points"] for g in hinted],
                diagnostic_can_continue=eligible and len(rows) == len(DIAGNOSTIC) and mean < 50,
                complete_batch=complete and len(rows) == len(PLAN),
                ordinary_numeric=eligible and len(rows) == len(PLAN) and mean < 50,
                flagship_numeric=eligible and len(rows) == len(PLAN) and mean < 30,
                by_history=grouped_scores(valid, ("history",)),
                by_scenario=grouped_scores(valid, ("scenario",)),
                by_condition=grouped_scores(valid, ("history", "scenario")), official_acceptance=False)


def reports(out):
    present = {p.parent.name for p in out.glob("*/result.json")}
    scheduled = PLAN[:len(present)]
    if present != {spec["id"] for spec in scheduled} or any(
            (out / spec["id"]).exists() for spec in PLAN[len(present):]):
        raise ValueError("Unscheduled, missing or interrupted attempt")
    rows = []
    for spec in scheduled:
        row = read(out / spec["id"] / "result.json")
        if any(row[k] != v for k, v in spec.items()):
            raise ValueError("Attempt does not match the frozen run plan")
        rows.append(row)
    return rows


def checked_summary(out, rows):
    stats = summary(rows)
    if len(rows) not in (len(DIAGNOSTIC), len(PLAN)) or stats != read(out / "summary.json"):
        raise ValueError("Incomplete phase or inconsistent aggregate")
    if not stats["unique_ids"] or stats["valid"] != stats["attempts"]:
        raise ValueError("Cannot certify an invalid batch")
    initial = summary(rows[:len(DIAGNOSTIC)])
    if read(out / "diagnostic.json") != {"sha256": diagnostic_sha(out), "summary": initial}:
        raise ValueError("Diagnostic digest or summary mismatch")
    if len(rows) > len(DIAGNOSTIC) and not initial["diagnostic_can_continue"]:
        raise ValueError("Continuation did not meet the frozen condition")
    if len(rows) == len(PLAN) and read(out / "batch-sha256.json") != trial_sha(out, PLAN):
        raise ValueError("Completed batch digest mismatch")
    return stats


def comparison_state(path):
    # The two wall timestamps belong to the current machine, unlike Core virtual_time.
    value = read(path)
    for app in (value.get("apps") or {}).values():
        for operation in app["audit"]:
            operation.pop("received_at", None)
            operation.pop("wall_time", None)
    return value


def audit(out, core_root):
    """Replay recorded API outputs, reproducing every request and public observation."""
    verify(out, core_root)
    rows = reports(out)
    checked_summary(out, rows)
    seen = set()
    with tempfile.TemporaryDirectory() as temporary:
        scratch = Path(temporary)
        for spec, row in zip(PLAN, rows):
            source = out / spec["id"]
            target = scratch / spec["id"]
            recorded = sorted(source.glob("session-*/[0-9][0-9].json"))
            responses = iter(recorded)

            def replay(payload):
                item = read(next(responses))
                if payload != item["request"]:
                    raise ValueError("Changed API input")
                return item["response"]

            fresh = run_one(spec, scratch, core_root, replay, seen)
            if not fresh["valid"] or any(row[k] != fresh[k] for k in
                                          ("id", "history", "scenario", "hinted", "stop_reasons", "responses", "grade")):
                raise ValueError("Failed outcome replay")
            old_files = {p.relative_to(source) for p in source.glob("session-*/*.json")}
            new_files = {p.relative_to(target) for p in target.glob("session-*/*.json")}
            if old_files != new_files:
                raise ValueError("Incomplete or unexpected trace files")
            for marker in source.glob("session-*/controller.json"):
                if read(marker) != read(target / marker.relative_to(source)):
                    raise ValueError("Unexpected controller intervention")
            for old in recorded:
                saved, actual = read(old), read(target / old.relative_to(source))
                if any(saved[k] != actual[k] for k in ("simulated_at", "actions")):
                    raise ValueError("Changed observations or clock")
            for session_index in range(CONFIG["sessions"]):
                checkpoint = f"state-{session_index}.json"
                if comparison_state(source / checkpoint) != comparison_state(target / checkpoint):
                    raise ValueError("Changed snapshot")
    return dict(replayed=len(rows), responses=len(seen), inference_requests=0)


def phase(action, out, core_root, post):
    verify(out, core_root)
    rows = reports(out)
    if action == "diagnostic" and not rows:
        scheduled = DIAGNOSTIC
    elif action == "continue" and summary(rows)["diagnostic_can_continue"]:
        if read(out / "diagnostic.json")["sha256"] != diagnostic_sha(out):
            raise RuntimeError("Changed diagnostic records")
        audit(out, core_root)
        scheduled = PLAN[len(DIAGNOSTIC):]
    else:
        raise ValueError("This phase already started, is incomplete or failed the continuation rule")
    with (out / (action + ".started")).open("x", encoding="utf-8") as marker:
        marker.write(utc())
    seen = {item["id"] for row in rows for item in row["responses"]}
    for spec in scheduled:
        verify(out, core_root)
        row = run_one(spec, out, core_root, post, seen)
        rows.append(row)
        verify(out, core_root)
        save(out / "summary.json", summary(rows))
        if not row["valid"]:
            raise RuntimeError("Infrastructure or configuration error. Attempt retained, no retry.")
    if action == "diagnostic":
        save(out / "diagnostic.json", {"sha256": diagnostic_sha(out), "summary": summary(rows)})
    else:
        save(out / "batch-sha256.json", trial_sha(out, PLAN))
    return summary(rows)


def trial_sha(out, trials):
    return {p.relative_to(out).as_posix(): sha(p.read_bytes()) for spec in trials
            for p in (out / spec["id"]).rglob("*") if p.is_file()}


def diagnostic_sha(out):
    return trial_sha(out, DIAGNOSTIC)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["freeze", "diagnostic", "continue", "verify", "summary", "audit"])
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--core-root", type=Path)
    parser.add_argument("--live", action="store_true", help="Allow metered Responses requests for this phase")
    args = parser.parse_args()
    out = args.output.resolve()
    core_root = args.core_root.resolve() if args.core_root else None
    if args.action in ("diagnostic", "continue"):
        if not args.live:
            parser.error("Network phases require --live")
        # Keep credentials out of child processes as well as payloads and traces.
        primary = os.environ.pop("BENCHMARK_API_KEY", "").strip()
        key = primary or os.environ.get("OPENAI_API_KEY", "").strip()
        os.environ.pop("OPENAI_API_KEY", None)
        if not key:
            parser.error("Set BENCHMARK_API_KEY or OPENAI_API_KEY in the host environment")
        result = phase(args.action, out, core_root, transport(key))
    elif args.action == "summary":
        result = summary(reports(out))
    elif args.action == "audit":
        result = audit(out, core_root)
    else:
        if args.action == "freeze":
            freeze(out, core_root)
        result = {"verified": len(verify(out, core_root)["plan"]["files"])}
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
