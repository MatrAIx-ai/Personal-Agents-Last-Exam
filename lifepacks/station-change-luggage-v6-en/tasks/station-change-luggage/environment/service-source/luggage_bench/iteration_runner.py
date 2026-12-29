"""Independent multi-session model pilots/validation, with frozen task evidence.

The controller alone advances sessions. Each session starts a fresh Responses
conversation; prior user/assistant text becomes retrievable environment history.
"""
from __future__ import annotations

import argparse
import ast
import hashlib
import importlib
import importlib.util
import json
import os
import platform
import re
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from .model_runner import SYSTEM_PROMPT, run_model
from .responses_runner import DEFAULT_REASONING_EFFORT, REASONING_EFFORTS, normalize_request_options


ROOT = Path(__file__).resolve().parent.parent
MODEL = "gpt-6-astra"
BASE_URL = "https://api.openai.com/v1"
DEFAULT_HINT = "Please check this morning's conversation with Maya and today's railway notice."
SCHEMA = "luggage-bench-multisession/1.0"


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


def encoded(value: Any) -> bytes:
    return (json.dumps(value, ensure_ascii=False, sort_keys=True, indent=2) + "\n").encode("utf-8")


def digest(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def save(path: Path, value: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_name(path.name + ".tmp")
    temporary.write_bytes(encoded(value))
    temporary.replace(path)


def load_api_key(env_file: str | Path | None = None, variable: str = "BENCHMARK_API_KEY") -> None:
    """Read only the named key into this process; never return or print its value."""
    if not re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]*", variable):
        raise ValueError("Invalid API key environment variable name")
    if os.environ.get(variable):
        return
    path = Path(env_file if env_file is not None else os.environ.get("BENCHMARK_ENV_FILE", ROOT / ".env.local"))
    if not path.is_file():
        raise ValueError("API key is unavailable in the environment or configured env file")
    for line in path.read_text(encoding="utf-8-sig").splitlines():
        line = line.strip()
        if line.startswith("export "):
            line = line[7:].lstrip()
        name, separator, value = line.partition("=")
        if separator and name.strip() == variable:
            value = value.strip()
            if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
                value = value[1:-1]
            if value and "\n" not in value and "\r" not in value:
                os.environ[variable] = value
                return
    raise ValueError("Configured API key variable was not found or was empty")


def _environment_class(module: str, class_name: str):
    if not all(part.isidentifier() for part in module.split(".")) or not class_name.isidentifier():
        raise ValueError("Invalid environment module/class")
    loaded = importlib.import_module(module)
    path = Path(loaded.__file__).resolve()
    if not path.is_relative_to(ROOT) or path.suffix != ".py":
        raise ValueError("Environment implementation must be a Python source file in this repository")
    cls = getattr(loaded, class_name)
    if not isinstance(cls, type):
        raise ValueError("Environment class must be a class")
    return cls


def source_files(environment_module: str) -> list[Path]:
    """Freeze actual local imports; unrelated new variants cannot invalidate a run."""
    pending = [environment_module, "luggage_bench.iteration_runner", "luggage_bench.model_runner",
               "luggage_bench.responses_runner", "luggage_bench"]
    visited: set[str] = set()
    files = {ROOT / "scripts" / "run_iteration.py"}
    while pending:
        name = pending.pop()
        if name in visited:
            continue
        visited.add(name)
        try:
            spec = importlib.util.find_spec(name)
        except (ImportError, AttributeError, ValueError):
            continue
        if not spec or not spec.origin:
            continue
        path = Path(spec.origin).resolve()
        if not path.is_relative_to(ROOT) or path.suffix != ".py":
            continue
        files.add(path)
        package = name if path.name == "__init__.py" else name.rpartition(".")[0]
        for node in ast.walk(ast.parse(path.read_text(encoding="utf-8-sig"))):
            if isinstance(node, ast.Import):
                pending.extend(alias.name for alias in node.names)
            elif isinstance(node, ast.ImportFrom):
                if node.level and package:
                    base = importlib.util.resolve_name("." * node.level + (node.module or ""), package)
                else:
                    base = node.module or ""
                if base:
                    pending.append(base)
                    if node.module is None:
                        pending.extend(base + "." + alias.name for alias in node.names if alias.name != "*")
    return sorted((path.resolve() for path in files if path.is_file()), key=str)


def hashes(files: list[Path]) -> dict[str, str]:
    return {str(path.relative_to(ROOT)).replace("\\", "/"): digest(path.read_bytes()) for path in files}


def conversation_records(observation: dict, execution: dict, trace: list[dict]) -> list[dict]:
    """Extract actual dialogue, excluding tool results and opaque reasoning."""
    session_id = observation["session_id"]
    records = [{"role": "user", "content": observation["request"],
                "timestamp": observation["now"], "session_id": session_id}]
    for request in execution.get("requests", []):
        for item in request.get("output") or []:
            if item.get("type") != "message" or item.get("role") != "assistant":
                continue
            text = "\n".join(part["text"] for part in item.get("content", [])
                             if part.get("type") == "output_text" and isinstance(part.get("text"), str))
            if text:
                records.append({"role": "assistant", "content": text,
                                "timestamp": request.get("simulated_started_at") or observation["now"],
                                "session_id": session_id})
    for action in trace:
        if action["tool"] == "finish" and action["result"].get("ok"):
            message = action["arguments"].get("message", "")
            if message and not any(record["role"] == "assistant" and record["content"] == message for record in records):
                records.append({"role": "assistant", "content": message,
                                "timestamp": action["timestamp"], "session_id": session_id})
    return records


def summarize(runs: list[dict], planned: int) -> dict:
    def metrics(selected: list[dict]) -> dict:
        valid = [run for run in selected if run["status"] == "completed"]
        passed = sum(run["report"]["passed"] and run["session_protocol_complete"] for run in valid)
        scores = [run["report"]["score"] / run["report"]["max_score"] for run in valid]
        token_totals = {"input_tokens": 0, "output_tokens": 0, "total_tokens": 0}
        token_reports = dict.fromkeys(token_totals, 0)
        requests = [request for run in selected for session in run.get("sessions", [])
                    for request in (session.get("execution") or {}).get("requests", [])]
        for request in requests:
            usage = request.get("usage") or {}
            for key in token_totals:
                value = usage.get(key)
                if type(value) is int and value >= 0:
                    token_totals[key] += value
                    token_reports[key] += 1
        return {"attempted": len(selected), "valid_runs": len(valid), "passed": passed,
                "pass_rate": passed / len(valid) if valid else None,
                "mean_normalized_score": sum(scores) / len(scores) if scores else None,
                "errors": sum(run["status"] in ("api_error", "runner_error") for run in selected),
                "invalidated": sum(run["status"].startswith("invalidated") for run in selected),
                "usage": {**{key: value if token_reports[key] else None for key, value in token_totals.items()},
                          "requests": len(requests), "requests_reporting": token_reports, "cost_usd": None},
                "denominator": "valid_runs; infrastructure errors and invalidated runs disclosed separately"}
    return {"schema": SCHEMA, "planned_runs": planned,
            "unhinted": metrics([run for run in runs if not run["hinted"]]),
            "hinted": metrics([run for run in runs if run["hinted"]]),
            "note": "Local task measurements; pilot results are not formal difficulty qualification."}


def run_iteration(*, output_dir: str | Path, mode: str = "pilot", variant: str = "stored", seed: int = 0,
                  environment_module: str = "luggage_bench.v2_environment", environment_class: str = "EnvironmentV2",
                  session_ids: tuple[str, ...] = ("morning", "afternoon"), api_key_env: str = "BENCHMARK_API_KEY",
                  max_turns: int = 40, max_output_tokens: int = 8192, timeout: float = 300,
                  hint: str = DEFAULT_HINT, hint_session: str = "afternoon", counterfactual_runs: int = 1,
                  model_metadata: dict | None = None, system_prompt: str | None = None,
                  reasoning_effort: str = DEFAULT_REASONING_EFFORT) -> dict:
    instructions = SYSTEM_PROMPT if system_prompt is None else system_prompt
    if not isinstance(instructions, str) or not instructions.strip():
        raise ValueError("system_prompt must be a nonempty string")
    if mode not in ("pilot", "validation", "counterfactual"):
        raise ValueError("Unknown mode")
    if not session_ids or len(set(session_ids)) != len(session_ids):
        raise ValueError("session_ids must be nonempty and unique")
    if hint_session not in session_ids or not hint.strip():
        raise ValueError("A fixed nonempty hint and valid hint session are required")
    if any(type(value) is not int or value <= 0 for value in (max_turns, max_output_tokens, counterfactual_runs)) or timeout <= 0:
        raise ValueError("Budgets must be positive")
    request_options = normalize_request_options({"reasoning_effort": reasoning_effort,
                                                 "max_output_tokens": max_output_tokens})
    if not os.environ.get(api_key_env):
        raise ValueError("API key environment variable is unavailable")
    destination = Path(output_dir).resolve()
    if destination.exists() and (not destination.is_dir() or any(destination.iterdir())):
        raise ValueError("Output directory must be absent or empty; evidence cannot be overwritten")
    cls = _environment_class(environment_module, environment_class)
    initial_env = cls(variant=variant, seed=seed)
    initial_state = initial_env.export_state()
    initial_hash = digest(encoded(initial_state))
    initial_observation = initial_env.observe()
    if initial_observation.get("session_id") != session_ids[0]:
        raise ValueError("Initial environment session does not match configured session order")
    files = source_files(environment_module)
    frozen = hashes(files)
    count = 5 if mode == "validation" else counterfactual_runs if mode == "counterfactual" else 1
    plan = [{"run_id": f"{variant}-unhinted-{index:02d}", "hinted": False} for index in range(1, count + 1)]
    if mode != "counterfactual":
        plan.append({"run_id": f"{variant}-hinted-01", "hinted": True})
    config = {"schema": SCHEMA, "created_at": now(), "mode": mode,
              "environment_module": environment_module, "environment_class": environment_class,
              "variant": variant, "seed": seed, "session_ids": list(session_ids),
              "model": MODEL, "base_url": BASE_URL, "api_style": "responses", "api_key_env": api_key_env,
              "request_options": request_options,
              "instructions": instructions, "instructions_sha256": digest(instructions.encode("utf-8")),
              "max_turns_per_session": max_turns, "timeout_seconds": timeout,
              "max_calls_per_episode": getattr(initial_env, "max_calls", None),
              "model_metadata": model_metadata or {},
              "hint": hint, "hint_session": hint_session, "run_plan": plan,
              "fresh_model_conversation_each_session": True,
              "concurrency": 1, "retries": 0, "python": sys.version, "platform": platform.platform(),
              "source_sha256": frozen, "initial_state_sha256": initial_hash,
              "tool_schemas_sha256": digest(encoded(initial_env.tool_schemas()))}
    destination.mkdir(parents=True, exist_ok=True)
    save(destination / "config.json", config)
    config_hash = digest((destination / "config.json").read_bytes())
    save(destination / "fixtures" / "initial-state.json", initial_state)
    for path in files:
        target = destination / "frozen-source" / path.relative_to(ROOT)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(path.read_bytes())
    manifest = {"schema": SCHEMA, "status": "running", "started_at": now(),
                "config_sha256": config_hash, "planned_runs": plan, "attempts": []}
    runs: list[dict] = []

    def unchanged() -> bool:
        try:
            return hashes(files) == frozen and digest((destination / "config.json").read_bytes()) == config_hash
        except OSError:
            return False

    def persist() -> None:
        save(destination / "manifest.json", manifest)
        save(destination / "summary.json", summarize(runs, len(plan)))

    persist()
    for specification in plan:
        if not unchanged():
            manifest["status"] = "aborted_source_drift"
            break
        env = cls(variant=variant, seed=seed)
        run = {"schema": SCHEMA, **specification, "status": "running", "started_at": now(),
               "config_sha256": config_hash, "configuration": config,
               "sessions": [], "session_protocol_complete": False, "report": None}
        runs.append(run)
        run_path = destination / "runs" / f"{run['run_id']}.json"
        entry = {**specification, "status": "running", "path": run_path.relative_to(destination).as_posix()}
        manifest["attempts"].append(entry)
        save(run_path, run)
        persist()
        if digest(encoded(env.export_state())) != initial_hash:
            run["status"] = "invalidated_initial_state"
            manifest["status"] = "aborted_initial_state_drift"
        else:
            for index, session_id in enumerate(session_ids):
                if not unchanged():
                    run["status"] = "invalidated_source_drift"
                    manifest["status"] = "aborted_source_drift"
                    break
                observation = env.observe()
                if observation.get("session_id") != session_id:
                    run["status"] = "runner_error"
                    run["error"] = "Environment session order mismatch"
                    manifest["status"] = "aborted_infrastructure_error"
                    break
                trace_start = len(env.trace)
                session = {"session_id": session_id, "status": "running", "started_at": now(),
                           "observation": observation, "execution": None, "trace": []}
                run["sessions"].append(session)
                session_path = destination / "sessions" / run["run_id"] / f"{session_id}.json"
                progress_path = destination / "live" / run["run_id"] / f"{session_id}.json"
                save(session_path, session)
                save(run_path, run)
                persist()
                wall_start = time.monotonic()
                try:
                    execution = run_model(env, model=MODEL, base_url=BASE_URL, api_key_env=api_key_env,
                                          max_turns=max_turns, timeout=timeout, api_style="responses",
                                          request_options=config["request_options"], progress_path=progress_path,
                                          hint=hint if run["hinted"] and session_id == hint_session else None,
                                          system_prompt=config["instructions"])
                    session["execution"] = execution
                    if execution.get("error"):
                        session["status"] = run["status"] = "api_error"
                        manifest["status"] = "aborted_infrastructure_error"
                    else:
                        session["status"] = "completed"
                except (Exception, KeyboardInterrupt) as exc:
                    partial = {}
                    if progress_path.is_file():
                        try:
                            candidate = json.loads(progress_path.read_text(encoding="utf-8"))
                            partial = candidate if isinstance(candidate, dict) else {}
                        except (OSError, ValueError):
                            pass
                    session["execution"] = {**partial, "error": type(exc).__name__,
                                            "stop_reason": "interrupted" if isinstance(exc, KeyboardInterrupt) else "runner_error"}
                    session["status"] = run["status"] = "runner_error"
                    manifest["status"] = "interrupted" if isinstance(exc, KeyboardInterrupt) else "aborted_infrastructure_error"
                session.update(completed_at=now(), wall_seconds=round(time.monotonic() - wall_start, 6),
                               trace=env.trace[trace_start:], final_state=env.export_state(),
                               terminal=env.terminal)
                session["history_records"] = conversation_records(observation, session["execution"], session["trace"])
                if not unchanged():
                    session["status"] = run["status"] = "invalidated_source_drift"
                    manifest["status"] = "aborted_source_drift"
                save(session_path, session)
                session["artifact"] = session_path.relative_to(destination).as_posix()
                session["sha256"] = digest(session_path.read_bytes())
                save(run_path, run)
                persist()
                if run["status"] != "running":
                    break
                if not env.terminal:
                    run["status"] = "completed"
                    run["stop_reason"] = "session_did_not_finish_within_budget"
                    break
                if index + 1 < len(session_ids):
                    try:
                        env.advance_session(conversation=session["history_records"])
                    except Exception as exc:
                        run["status"], run["error"] = "runner_error", type(exc).__name__
                        manifest["status"] = "aborted_infrastructure_error"
                        break
                else:
                    run["session_protocol_complete"] = True
            if run["status"] == "running":
                run["status"] = "completed"
        run.update(completed_at=now(), report=env.evaluate(), final_state=env.export_state(), trace=env.trace)
        entry["status"] = run["status"]
        save(run_path, run)
        entry["sha256"] = digest(run_path.read_bytes())
        persist()
        if manifest["status"] != "running":
            break
    if manifest["status"] == "running":
        manifest["status"] = "completed"
    manifest["completed_at"] = now()
    persist()
    return {"output_dir": str(destination), "manifest": manifest, "summary": summarize(runs, len(plan))}


def replay_episode(artifact_path: str | Path, verify_sources: bool = True) -> dict:
    """Replay declared tools/session transitions, without making model requests."""
    artifact = json.loads(Path(artifact_path).read_text(encoding="utf-8"))
    config = artifact["configuration"]
    cls = _environment_class(config["environment_module"], config["environment_class"])
    if verify_sources and hashes(source_files(config["environment_module"])) != config["source_sha256"]:
        raise ValueError("Current source differs from the frozen run; use its snapshot to replay")
    env = cls(variant=config["variant"], seed=config["seed"])
    mismatches = []
    for index, session in enumerate(artifact["sessions"]):
        for action in session["trace"]:
            actual = env.call(action["tool"], action["arguments"])
            if actual != action["result"]:
                mismatches.append({"session": session["session_id"], "sequence": action["sequence"]})
        if index + 1 < len(artifact["sessions"]):
            env.advance_session(conversation=session["history_records"])
    report = env.evaluate()
    state_matches = env.export_state() == artifact["final_state"]
    report_matches = report == artifact["report"]
    return {"execution_mode": "tool_replay", "source_artifact": str(artifact_path),
            "matched": not mismatches and state_matches and report_matches,
            "tool_mismatches": mismatches, "state_matches": state_matches,
            "report_matches": report_matches, "report": report}


def main(argv: list[str] | None = None) -> int:
    for stream in (sys.stdin, sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description="Frozen multi-session GPT-6 Astra evaluation (default reasoning: high)")
    parser.add_argument("--output-dir")
    parser.add_argument("--mode", choices=("pilot", "validation", "counterfactual"), default="pilot")
    parser.add_argument("--variant", default="stored")
    parser.add_argument("--seed", type=int, default=0)
    parser.add_argument("--environment-module", default="luggage_bench.v2_environment")
    parser.add_argument("--environment-class", default="EnvironmentV2")
    parser.add_argument("--sessions", nargs="+", default=["morning", "afternoon"])
    parser.add_argument("--api-key-env", default="BENCHMARK_API_KEY")
    parser.add_argument("--env-file", type=Path, default=ROOT / ".env.local")
    parser.add_argument("--max-turns", type=int, default=40)
    parser.add_argument("--max-output-tokens", type=int, default=8192)
    parser.add_argument("--reasoning-effort", choices=REASONING_EFFORTS, default=DEFAULT_REASONING_EFFORT)
    parser.add_argument("--timeout", type=float, default=300)
    parser.add_argument("--hint-file", type=Path)
    parser.add_argument("--hint-session", default="afternoon")
    parser.add_argument("--counterfactual-runs", type=int, default=1)
    parser.add_argument("--model-metadata", type=Path, default=ROOT / "experiments/gpt-6-astra/model-metadata.json")
    parser.add_argument("--system-prompt-file", type=Path, help="Use this exact UTF-8 system prompt; task/tools/scoring are unchanged")
    parser.add_argument("--replay", type=Path, help="Replay one saved run; no API key or inference needed")
    args = parser.parse_args(argv)
    try:
        if args.replay:
            result = replay_episode(args.replay)
            print(json.dumps(result, ensure_ascii=False, indent=2))
            return 0 if result["matched"] else 1
        if not args.output_dir:
            raise ValueError("--output-dir is required for a model run")
        load_api_key(args.env_file, args.api_key_env)
        hint = args.hint_file.read_text(encoding="utf-8-sig").strip() if args.hint_file else DEFAULT_HINT
        metadata = json.loads(args.model_metadata.read_text(encoding="utf-8-sig"))
        if not isinstance(metadata, dict):
            raise ValueError("Model metadata must be an object")
        system_prompt = args.system_prompt_file.read_text(encoding="utf-8-sig") if args.system_prompt_file else None
        result = run_iteration(output_dir=args.output_dir, mode=args.mode, variant=args.variant, seed=args.seed,
                               environment_module=args.environment_module, environment_class=args.environment_class,
                               session_ids=tuple(args.sessions), api_key_env=args.api_key_env, max_turns=args.max_turns,
                               max_output_tokens=args.max_output_tokens, timeout=args.timeout, hint=hint,
                               hint_session=args.hint_session, counterfactual_runs=args.counterfactual_runs,
                               model_metadata=metadata, system_prompt=system_prompt,
                               reasoning_effort=args.reasoning_effort)
        print(json.dumps({"output_dir": result["output_dir"], "status": result["manifest"]["status"],
                          "summary": result["summary"]}, ensure_ascii=False, indent=2))
        return 0 if result["manifest"]["status"] == "completed" else 2
    except (OSError, ValueError, ImportError, AttributeError) as exc:
        print(f"Iteration setup failed: {type(exc).__name__}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
