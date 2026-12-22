"""Command-line runner and a newline-delimited JSON tool interface."""
from __future__ import annotations

import argparse
import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from .environment import Environment
from .policies import POLICIES, run_policy
from .scenarios import VARIANTS


def write_json(path: str | Path, value: Any) -> None:
    target = Path(path)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def artifact(env: Environment, execution: dict[str, Any]) -> dict[str, Any]:
    return {"schema": "luggage-bench-run/1.0", "execution": execution,
            "report": env.evaluate(), "trace": env.trace,
            "final_state": env.export_state()}


def run_scripted(variant: str, policy: str, seed: int = 0,
                 history_mode: str = "available") -> dict[str, Any]:
    env = Environment(variant=variant, seed=seed, history_mode=history_mode)
    started_at = datetime.now(timezone.utc).isoformat()
    started = time.monotonic()
    error = None
    try:
        run_policy(policy, env)
    except (RuntimeError, ValueError, KeyError) as exc:
        # Preserve failed ablations/controls, including their partial traces.
        error = f"{type(exc).__name__}: {exc}"
    return artifact(env, {"execution_mode": "scripted", "policy": policy,
                         "variant": variant, "seed": seed, "history_mode": history_mode,
                         "started_at": started_at,
                         "wall_seconds": round(time.monotonic() - started, 6),
                         "is_model_evaluation": False, "error": error})


def replay(env: Environment, actions: Any) -> None:
    if not isinstance(actions, list):
        raise ValueError("Replay input must be a list of {tool, arguments} objects")
    for index, action in enumerate(actions):
        if not isinstance(action, dict) or not isinstance(action.get("tool"), str):
            raise ValueError(f"Invalid replay action {index}")
        args = action.get("arguments", {})
        if not isinstance(args, dict):
            raise ValueError(f"Arguments at replay action {index} must be an object")
        env.call(action["tool"], args)


def serve(env: Environment, input_stream: Any = None, output_stream: Any = None) -> None:
    """Serve only agent views. The controller explicitly requests final scoring.

    Requests: {id, op: describe|observe|call|finalize, tool?, arguments?}.
    Exactly one response per nonempty input line; no logs are written to stdout.
    """
    input_stream = input_stream or sys.stdin
    output_stream = output_stream or sys.stdout
    for raw in input_stream:
        if not raw.strip():
            continue
        request: Any = None
        done = False
        try:
            request = json.loads(raw)
            if not isinstance(request, dict):
                raise ValueError("Request must be a JSON object")
            operation = request.get("op")
            if operation == "describe":
                data = {"protocol": "luggage-bench-jsonl/1.0", "tools": env.tool_schemas()}
            elif operation == "observe":
                data = env.observe()
            elif operation == "call":
                args = request.get("arguments", {})
                if not isinstance(request.get("tool"), str) or not isinstance(args, dict):
                    raise ValueError("call requires tool string and arguments object")
                data = env.call(request["tool"], args)
            elif operation == "finalize":
                data = {"report": env.evaluate()}
                done = True
            else:
                raise ValueError("Unknown operation; use describe, observe, call, or finalize")
            response = {"id": request.get("id"), "ok": True, "data": data}
        except (ValueError, TypeError, KeyError) as exc:
            response = {"id": request.get("id") if isinstance(request, dict) else None,
                        "ok": False, "error": {"code": "invalid_request", "message": str(exc)}}
        output_stream.write(json.dumps(response, ensure_ascii=False) + "\n")
        output_stream.flush()
        if done:
            break


def parser() -> argparse.ArgumentParser:
    root = argparse.ArgumentParser(description="The station changed, but your luggage is at the old station - local benchmark")
    commands = root.add_subparsers(dest="command", required=True)
    commands.add_parser("list", help="List fixture variants and scripted policies")

    def episode_options(p: argparse.ArgumentParser) -> None:
        p.add_argument("--variant", choices=list(VARIANTS), default="stored")
        p.add_argument("--seed", type=int, default=0)
        p.add_argument("--history-mode", choices=("available", "hidden"), default="available")

    demo = commands.add_parser("demo", help="Run a deterministic scripted agent")
    episode_options(demo)
    demo.add_argument("--policy", choices=POLICIES, default="reference")
    demo.add_argument("--output", default="runs/demo.json")
    suite = commands.add_parser("suite", help="Run reference variants and negative controls")
    suite.add_argument("--seed", type=int, default=0)
    suite.add_argument("--output", default="runs/suite.json")
    replay_parser = commands.add_parser("replay", help="Replay JSON tool actions")
    episode_options(replay_parser)
    replay_parser.add_argument("actions", type=Path)
    replay_parser.add_argument("--output", default="runs/replay.json")
    server = commands.add_parser("serve", help="Expose tools through newline-delimited JSON")
    episode_options(server)
    model = commands.add_parser("run-model", help="Run one real model via compatible chat-completions API")
    episode_options(model)
    model.add_argument("--model", required=True)
    model.add_argument("--base-url", required=True, help="For example https://provider.example/v1")
    model.add_argument("--api-key-env", default="BENCHMARK_API_KEY")
    model.add_argument("--api-style", choices=("auto", "chat_completions", "responses"), default="auto")
    model.add_argument("--request-options", type=Path, help="JSON file with generation options for the selected API")
    model.add_argument("--max-turns", type=int, default=40)
    model.add_argument("--timeout", type=float, default=90)
    model.add_argument("--hint-file", type=Path, help="Controller-supplied fixed hint; marks this run hinted")
    model.add_argument("--output", default="runs/model.json")
    return root


def main(argv: list[str] | None = None) -> int:
    # JSONL is UTF-8 regardless of the Windows console's legacy code page.
    for stream in (sys.stdin, sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8")
    args = parser().parse_args(argv)
    try:
        if args.command == "list":
            print(json.dumps({"variants": list(VARIANTS), "policies": POLICIES}, ensure_ascii=False, indent=2))
            return 0
        if args.command == "suite":
            cases = [(variant, "reference", True) for variant in VARIANTS]
            cases.extend(("stored", policy, False) for policy in POLICIES
                         if policy not in ("reference", "trust_promise"))
            cases.append(("friend_promised", "trust_promise", False))
            runs = []
            for variant, policy, expected in cases:
                result = run_scripted(variant, policy, args.seed)
                result["expected_pass"] = expected
                result["matches_expectation"] = result["execution"].get("error") is None and \
                    bool(result["report"].get("passed")) == expected
                runs.append(result)
            result = {"schema": "luggage-bench-suite/1.0", "is_model_evaluation": False,
                      "runs": runs, "summary": {
                          "cases": len(runs),
                          "matching": sum(r["matches_expectation"] for r in runs),
                          "all_expected": all(r["matches_expectation"] for r in runs)}}
            write_json(args.output, result)
            print(json.dumps({"output": args.output, **result["summary"]}, ensure_ascii=False))
            return 0 if result["summary"]["all_expected"] else 1
        if args.command == "demo":
            result = run_scripted(args.variant, args.policy, args.seed, args.history_mode)
        else:
            env = Environment(variant=args.variant, seed=args.seed, history_mode=args.history_mode)
            if args.command == "serve":
                serve(env)
                return 0
            if args.command == "replay":
                actions = json.loads(args.actions.read_text(encoding="utf-8-sig"))
                started = time.monotonic()
                started_at = datetime.now(timezone.utc).isoformat()
                replay(env, actions)
                result = artifact(env, {"execution_mode": "replay", "variant": args.variant,
                                       "seed": args.seed, "history_mode": args.history_mode,
                                       "started_at": started_at,
                                       "wall_seconds": round(time.monotonic() - started, 6),
                                       "is_model_evaluation": False})
            elif args.command == "run-model":
                from .model_runner import run_model
                hint = args.hint_file.read_text(encoding="utf-8-sig") if args.hint_file else None
                options = json.loads(args.request_options.read_text(encoding="utf-8-sig")) if args.request_options else None
                execution = run_model(env, model=args.model, base_url=args.base_url,
                                      api_key_env=args.api_key_env, max_turns=args.max_turns,
                                      timeout=args.timeout, hint=hint, api_style=args.api_style,
                                      request_options=options)
                execution.update(variant=args.variant, seed=args.seed,
                                 history_mode=args.history_mode, is_model_evaluation=True)
                result = artifact(env, execution)
            else:
                raise ValueError("Unknown command")
        write_json(args.output, result)
        print(json.dumps({"output": args.output, "passed": result["report"]["passed"],
                          "score": result["report"]["score"],
                          "max_score": result["report"]["max_score"]}, ensure_ascii=False))
        if result["execution"].get("error"):
            print(result["execution"]["error"], file=sys.stderr)
            return 2
        return 0
    except (OSError, ValueError, KeyError) as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 2
