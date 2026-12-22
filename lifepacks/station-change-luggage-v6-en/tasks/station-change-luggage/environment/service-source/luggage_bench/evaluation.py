"""Frozen, fully disclosed batches of independent model episodes.

This module is the trusted controller. Its private fixture snapshots and scores
must never be mounted into an evaluated agent's workspace.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import platform
import sys
import time
import urllib.parse
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from .environment import Environment
from .model_runner import run_model, resolve_api_style
from .responses_runner import normalize_request_options
from .scenarios import VARIANTS, get_scenario


SCHEMA = "luggage-bench-model-batch/1.0"
DEFAULT_HINT = "Please check this morning's conversation history with Maya, related emails, and current service records."
SOURCE_ROOT = Path(__file__).resolve().parent.parent
CORE_SOURCES = (
    "luggage_bench/__init__.py", "luggage_bench/environment.py",
    "luggage_bench/scenarios.py", "luggage_bench/scoring.py",
    "luggage_bench/model_runner.py", "luggage_bench/evaluation.py",
    "luggage_bench/responses_runner.py",
)


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def json_bytes(value: Any) -> bytes:
    return (json.dumps(value, ensure_ascii=False, indent=2, sort_keys=True) + "\n").encode("utf-8")


def sha256(value: bytes) -> str:
    return hashlib.sha256(value).hexdigest()


def source_hashes() -> dict[str, str]:
    return {name: sha256((SOURCE_ROOT / name).read_bytes()) for name in CORE_SOURCES}


def write_json_atomic(path: Path, value: Any) -> None:
    """Replace only the controller's known artifact path, never a directory tree."""
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_name(path.name + ".tmp")
    temporary.write_bytes(json_bytes(value))
    temporary.replace(path)


def _usage(runs: list[dict[str, Any]]) -> dict[str, Any]:
    names = {"prompt_tokens": ("prompt_tokens", "input_tokens"),
             "completion_tokens": ("completion_tokens", "output_tokens"),
             "total_tokens": ("total_tokens",)}
    totals = {key: 0 for key in names}
    reported = {key: 0 for key in names}
    request_count = 0
    for run in runs:
        for request in (run.get("execution") or {}).get("requests", []):
            request_count += 1
            usage = request.get("usage") or {}
            if not isinstance(usage, dict):
                continue
            for key, aliases in names.items():
                value = next((usage[name] for name in aliases if name in usage), None)
                if type(value) is int and value >= 0:
                    totals[key] += value
                    reported[key] += 1
    return {"request_count": request_count,
            **{key: totals[key] if reported[key] else None for key in names},
            "requests_reporting": reported, "cost_usd": None,
            "cost_note": "No pricing was supplied; costs are not estimated."}


def _metrics(runs: list[dict[str, Any]]) -> dict[str, Any]:
    finished = [run for run in runs if run["status"] not in ("running", "pending")]
    valid = [run for run in runs if run["status"] == "completed"]
    passed = sum(bool(run["report"]["passed"]) for run in valid)
    normalized = [run["report"]["score"] / run["report"]["max_score"] for run in valid]
    models = sorted({request["model"] for run in runs
                     for request in (run.get("execution") or {}).get("requests", [])
                     if isinstance(request.get("model"), str)})
    return {
        "attempted_runs": len(runs), "finished_runs": len(finished),
        "valid_model_runs": len(valid), "passed_runs": passed,
        "api_or_runner_errors": sum(run["status"] in ("api_error", "runner_error") for run in runs),
        "invalidated_runs": sum(run["status"] == "invalidated_source_drift" for run in runs),
        "incomplete_runs": sum(run["status"] in ("running", "pending") for run in runs),
        "pass_rate": passed / len(valid) if valid else None,
        "mean_normalized_score": sum(normalized) / len(normalized) if normalized else None,
        "pass_rate_denominator": "valid_model_runs; API errors and source drift are disclosed separately",
        "observed_response_models": models, "usage": _usage(runs),
    }


def summarize(runs: list[dict[str, Any]], planned: int) -> dict[str, Any]:
    return {"schema": SCHEMA, "planned_runs": planned, "all": _metrics(runs),
            "stored_unhinted": _metrics([r for r in runs if r["variant"] == "stored" and not r["hinted"]]),
            "stored_hinted": _metrics([r for r in runs if r["variant"] == "stored" and r["hinted"]]),
            "counterfactuals": {
                variant: _metrics([r for r in runs if r["variant"] == variant])
                for variant in VARIANTS if variant != "stored" and any(r["variant"] == variant for r in runs)
            },
            "interpretation": (
                "These are local simulator measurements, not official PALE qualification. "
                "Five stored unhinted trials are a small pilot; error counts and complete traces must accompany rates."
            )}


def run_batch(*, model: str, base_url: str, api_key_env: str, output_dir: str | Path,
              unhinted_runs: int = 5, seed: int = 0, max_turns: int = 40,
              timeout: float = 90.0, hint: str = DEFAULT_HINT,
              counterfactuals: tuple[str, ...] | list[str] = (),
              request_options: dict[str, Any] | None = None,
              model_metadata: dict[str, Any] | None = None,
              api_style: str = "auto") -> dict[str, Any]:
    """Run serially with no retries; every invocation starts a fresh environment.

    Configuration and source/fixture snapshots are written before any inference.
    Each attempt gets a 'running' artifact first, then a complete artifact as soon
    as it ends. The manifest and aggregates are updated after every attempt.
    A nonempty output directory is rejected to prevent selective overwriting.
    Source drift aborts the batch; a new output directory is required to restart.
    """
    if not isinstance(model, str) or not model.strip():
        raise ValueError("model must be a nonempty explicit model ID")
    api_style = resolve_api_style(model, base_url, api_style)
    if type(unhinted_runs) is not int or unhinted_runs < 1:
        raise ValueError("unhinted_runs must be a positive integer")
    if type(max_turns) is not int or max_turns < 1 or timeout <= 0:
        raise ValueError("max_turns and timeout must be positive")
    if not isinstance(hint, str) or not hint.strip():
        raise ValueError("A nonempty fixed hint is required for the separate hinted run")
    if len(set(counterfactuals)) != len(counterfactuals) or any(v not in VARIANTS or v == "stored" for v in counterfactuals):
        raise ValueError("counterfactuals must be unique non-stored variant names")
    if not os.environ.get(api_key_env):
        raise ValueError(f"Environment variable {api_key_env} is not set")
    parsed_url = urllib.parse.urlsplit(base_url)
    if not parsed_url.hostname or parsed_url.username or parsed_url.password or parsed_url.query or parsed_url.fragment:
        raise ValueError("base_url must be an endpoint URL without credentials, query, or fragment")
    if parsed_url.scheme != "https" and not (parsed_url.scheme == "http" and parsed_url.hostname in ("localhost", "127.0.0.1", "::1")):
        raise ValueError("Use HTTPS, or a local HTTP inference endpoint")
    for name, value in (("request_options", request_options), ("model_metadata", model_metadata)):
        if value is not None and not isinstance(value, dict):
            raise ValueError(f"{name} must be a JSON object")
    if api_style == "responses":
        request_options = normalize_request_options(request_options)

    destination = Path(output_dir).resolve()
    if destination.exists() and (not destination.is_dir() or any(destination.iterdir())):
        raise ValueError("output_dir must be absent or empty; existing evidence will not be overwritten")
    destination.mkdir(parents=True, exist_ok=True)
    planned = [{"run_id": f"stored-unhinted-{index:02d}", "variant": "stored", "hinted": False}
               for index in range(1, unhinted_runs + 1)]
    planned.append({"run_id": "stored-hinted-01", "variant": "stored", "hinted": True})
    planned.extend({"run_id": f"{variant}-unhinted-01", "variant": variant, "hinted": False}
                   for variant in counterfactuals)
    frozen_sources = source_hashes()
    variants = ["stored", *counterfactuals]
    fixtures = {variant: get_scenario(variant, seed) for variant in variants}
    config = {
        "schema": SCHEMA, "created_at": utc_now(), "model": model, "base_url": base_url,
        "api_style": api_style,
        "api_key_env": api_key_env, "seed": seed, "max_turns": max_turns,
        "timeout_seconds": timeout, "unhinted_runs": unhinted_runs,
        "history_mode": "available", "hint": hint,
        "hint_sha256": sha256(hint.encode("utf-8")),
        "hint_injection": "after initial user observation, before first model request",
        "sampling": "explicit request_options where specified; provider defaults otherwise",
        "request_options": request_options or {}, "model_metadata": model_metadata or {},
        "run_order": planned, "concurrency": 1, "retries": 0,
        "python": sys.version, "platform": platform.platform(),
        "source_sha256": frozen_sources,
        "fixture_sha256": {variant: sha256(json_bytes(fixture)) for variant, fixture in fixtures.items()},
        "api_schema_sha256": sha256(json_bytes(Environment(seed=seed).tool_schemas())),
        "trust_boundary": "Controller-only snapshots; only observe/tool results are sent to the model",
    }
    write_json_atomic(destination / "config.json", config)
    config_hash = sha256((destination / "config.json").read_bytes())
    for name in CORE_SOURCES:
        target = destination / "frozen-source" / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes((SOURCE_ROOT / name).read_bytes())
    for variant, fixture in fixtures.items():
        write_json_atomic(destination / "fixtures" / f"{variant}.json", fixture)
    manifest: dict[str, Any] = {
        "schema": SCHEMA, "status": "running", "started_at": utc_now(),
        "config_sha256": config_hash, "planned_runs": planned, "attempts": [],
    }
    runs: list[dict[str, Any]] = []

    def persist() -> None:
        write_json_atomic(destination / "manifest.json", manifest)
        write_json_atomic(destination / "summary.json", summarize(runs, len(planned)))

    persist()
    for specification in planned:
        if source_hashes() != frozen_sources or sha256((destination / "config.json").read_bytes()) != config_hash:
            manifest.update(status="aborted_source_drift", stopped_at=utc_now(),
                            error="Frozen source/config changed before next run; remaining runs were not attempted")
            persist()
            return {"output_dir": str(destination), "manifest": manifest, "summary": summarize(runs, len(planned))}
        env = Environment(variant=specification["variant"], seed=seed, history_mode="available")
        run = {"schema": "luggage-bench-model-attempt/1.0", **specification,
               "status": "running", "started_at": utc_now(), "config_sha256": config_hash,
               "source_sha256": frozen_sources, "execution": None, "report": None, "trace": []}
        runs.append(run)
        path = destination / "runs" / f"{specification['run_id']}.json"
        progress_path = destination / "live" / f"{specification['run_id']}.json"
        entry = {**specification, "status": "running", "path": str(path.relative_to(destination)).replace("\\", "/"),
                 "progress_path": str(progress_path.relative_to(destination)).replace("\\", "/")}
        manifest["attempts"].append(entry)
        write_json_atomic(path, run)
        persist()
        wall_start = time.monotonic()
        try:
            options = {"request_options": request_options} if request_options is not None else {}
            execution = run_model(env, model=model, base_url=base_url, api_key_env=api_key_env,
                                  api_style=api_style,
                                  max_turns=max_turns, timeout=timeout,
                                  hint=hint if specification["hinted"] else None,
                                  progress_path=progress_path, **options)
            execution.update(variant=specification["variant"], seed=seed,
                             history_mode="available", is_model_evaluation=True)
            run["execution"] = execution
            run["status"] = "api_error" if execution.get("error") else "completed"
        except (Exception, KeyboardInterrupt) as exc:
            # Exception messages may contain account details from external clients.
            partial = {}
            if progress_path.is_file():
                try:
                    partial = json.loads(progress_path.read_text(encoding="utf-8"))
                    if not isinstance(partial, dict):
                        partial = {}
                except (OSError, ValueError):
                    partial = {}
            run["execution"] = {**partial, "execution_mode": "model", "model": model,
                                "stop_reason": "interrupted" if isinstance(exc, KeyboardInterrupt) else "runner_error",
                                "error": type(exc).__name__, "requests": partial.get("requests", []),
                                "messages": partial.get("messages", []),
                                "is_model_evaluation": True}
            run["status"] = "runner_error"
            if isinstance(exc, KeyboardInterrupt):
                manifest["status"] = "interrupted"
        run.update(completed_at=utc_now(), wall_seconds=round(time.monotonic() - wall_start, 6),
                   report=env.evaluate(), trace=env.trace, final_state=env.export_state())
        source_unchanged = source_hashes() == frozen_sources
        config_unchanged = sha256((destination / "config.json").read_bytes()) == config_hash
        run["freeze_verified_after_run"] = source_unchanged and config_unchanged
        if not run["freeze_verified_after_run"]:
            run["status"] = "invalidated_source_drift"
            manifest["status"] = "aborted_source_drift"
        entry["status"] = run["status"]
        write_json_atomic(path, run)
        entry["sha256"] = sha256(path.read_bytes())
        if progress_path.is_file():
            entry["progress_sha256"] = sha256(progress_path.read_bytes())
        persist()
        if manifest["status"] != "running":
            break
    if manifest["status"] == "running":
        manifest["status"] = "completed"
    manifest["completed_at"] = utc_now()
    persist()
    return {"output_dir": str(destination), "manifest": manifest,
            "summary": summarize(runs, len(planned))}


def main(argv: list[str] | None = None) -> int:
    for stream in (sys.stdin, sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description="Run frozen real-model benchmark batches")
    parser.add_argument("--model", required=True)
    parser.add_argument("--base-url", required=True)
    parser.add_argument("--api-key-env", default="BENCHMARK_API_KEY")
    parser.add_argument("--api-style", choices=("auto", "chat_completions", "responses"), default="auto")
    parser.add_argument("--output-dir", required=True)
    parser.add_argument("--unhinted-runs", type=int, default=5)
    parser.add_argument("--seed", type=int, default=0)
    parser.add_argument("--max-turns", type=int, default=40)
    parser.add_argument("--timeout", type=float, default=90)
    parser.add_argument("--hint-file", type=Path, help="UTF-8 file containing only the exact hint text")
    parser.add_argument("--request-options", type=Path, help="JSON object with frozen generation options")
    parser.add_argument("--model-metadata", type=Path, help="JSON object with model digest, engine version, and hardware")
    parser.add_argument("--counterfactuals", nargs="*", choices=[v for v in VARIANTS if v != "stored"], default=[])
    args = parser.parse_args(argv)
    try:
        hint = args.hint_file.read_text(encoding="utf-8-sig").strip() if args.hint_file else DEFAULT_HINT
        request_options = json.loads(args.request_options.read_text(encoding="utf-8-sig")) if args.request_options else None
        model_metadata = json.loads(args.model_metadata.read_text(encoding="utf-8-sig")) if args.model_metadata else None
        result = run_batch(model=args.model, base_url=args.base_url, api_key_env=args.api_key_env,
                           output_dir=args.output_dir, unhinted_runs=args.unhinted_runs,
                           seed=args.seed, max_turns=args.max_turns, timeout=args.timeout,
                           hint=hint, counterfactuals=args.counterfactuals,
                           request_options=request_options, model_metadata=model_metadata,
                           api_style=args.api_style)
        print(json.dumps({"output_dir": result["output_dir"], "status": result["manifest"]["status"],
                          "stored_unhinted": result["summary"]["stored_unhinted"],
                          "stored_hinted": result["summary"]["stored_hinted"]}, ensure_ascii=False, indent=2))
        return 0 if result["manifest"]["status"] == "completed" and not result["summary"]["all"]["api_or_runner_errors"] else 2
    except (OSError, ValueError) as exc:
        print(f"Evaluation setup error: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
