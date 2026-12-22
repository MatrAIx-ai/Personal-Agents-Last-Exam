"""Stateless OpenAI Responses tool runner for reasoning models such as GPT-6 Astra.

Reference: https://developers.openai.com/api/docs/guides/reasoning and
https://developers.openai.com/api/docs/guides/function-calling (2026-12-06).
"""
from __future__ import annotations

import copy
import hashlib
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from .model_runner import SYSTEM_PROMPT


DEFAULT_REASONING_EFFORT = "high"
REASONING_EFFORTS = ("low", "medium", "high", "xhigh", "max")


def normalize_request_options(request_options: dict | None = None) -> dict:
    """Resolve and validate the exact options before freezing or sending them."""
    if request_options is not None and not isinstance(request_options, dict):
        raise ValueError("request_options must be an object")
    options = {"reasoning_effort": DEFAULT_REASONING_EFFORT, "max_output_tokens": 8192,
               **copy.deepcopy(request_options or {})}
    if set(options) - {"reasoning_effort", "max_output_tokens"}:
        raise ValueError("Responses reasoning adapter supports reasoning_effort/max_output_tokens only")
    if options["reasoning_effort"] not in REASONING_EFFORTS:
        raise ValueError("Unsupported reasoning_effort")
    if type(options["max_output_tokens"]) is not int or options["max_output_tokens"] <= 0:
        raise ValueError("max_output_tokens must be a positive integer")
    return options


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def run_model(env: Any, *, model: str, base_url: str, api_key_env: str,
              max_turns: int = 40, timeout: float = 90.0,
              hint: str | None = None, request_options: dict | None = None,
              progress_path: str | Path | None = None,
              system_prompt: str | None = None) -> dict[str, Any]:
    """One independent, non-streaming run; failed HTTP requests are never retried.

    Complete output items, including opaque reasoning, are replayed with tool
    outputs. With store=False there is no server-side conversation dependency.
    """
    instructions = SYSTEM_PROMPT if system_prompt is None else system_prompt
    if not isinstance(instructions, str) or not instructions.strip():
        raise ValueError("system_prompt must be a nonempty string")
    if type(max_turns) is not int or max_turns <= 0 or timeout <= 0:
        raise ValueError("max_turns and timeout must be positive")
    options = normalize_request_options(request_options)
    key = os.environ.get(api_key_env)
    if not key:
        raise ValueError(f"Environment variable {api_key_env} is not set")
    parsed = urllib.parse.urlsplit(base_url)
    if not parsed.hostname or parsed.username or parsed.password or parsed.query or parsed.fragment:
        raise ValueError("base_url must have no credentials, query, or fragment")
    if parsed.scheme != "https" and not (parsed.scheme == "http" and parsed.hostname in ("localhost", "127.0.0.1", "::1")):
        raise ValueError("Use HTTPS or a local HTTP inference endpoint")
    endpoint = base_url.rstrip("/")
    if not endpoint.endswith("/responses"):
        endpoint += "/responses"

    schemas = []
    tool_map = {}
    for declaration in copy.deepcopy(env.tool_schemas()):
        function = declaration["function"]
        local_name = function["name"]
        wire_name = local_name.replace(".", "__")
        if wire_name in tool_map:
            raise ValueError("API tool-name collision")
        tool_map[wire_name] = local_name
        schemas.append({"type": "function", "name": wire_name,
                        "description": function.get("description", ""),
                        "parameters": function["parameters"], "strict": False})
    messages: list[dict[str, Any]] = [
        {"role": "user", "content": json.dumps(env.observe(), ensure_ascii=False)},
    ]
    if hint:
        messages.append({"role": "user", "content": hint})
    started_at = _now()
    started = time.monotonic()
    requests: list[dict[str, Any]] = []
    stop_reason = "max_turns"
    error = None

    def checkpoint(status: str) -> None:
        if progress_path is None:
            return
        target = Path(progress_path)
        target.parent.mkdir(parents=True, exist_ok=True)
        state = {"schema": "luggage-bench-model-progress/1.0", "status": status,
                 "api_style": "responses", "model": model, "started_at": started_at,
                 "instructions": instructions, "request_options": options,
                 "wall_seconds": round(time.monotonic() - started, 6),
                 "requests": requests, "messages": messages,
                 "trace": getattr(env, "trace", [])}
        temporary = target.with_name(target.name + ".tmp")
        temporary.write_text(json.dumps(state, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        temporary.replace(target)

    for turn in range(max_turns):
        if env.terminal:
            stop_reason = "environment_terminal"
            break
        payload = {"model": model, "instructions": instructions, "input": messages,
                   "tools": schemas, "tool_choice": "auto", "store": False,
                   "include": ["reasoning.encrypted_content"],
                   "reasoning": {"effort": options["reasoning_effort"]},
                   "max_output_tokens": options["max_output_tokens"]}
        payload_bytes = json.dumps(payload).encode("utf-8")
        request = urllib.request.Request(
            endpoint, data=payload_bytes, method="POST",
            headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
        )
        request_started = time.monotonic()
        attempt = {"turn": turn + 1, "started_at": _now(),
                   "simulated_started_at": env.observe().get("now"), "status": "started",
                   "request_sha256": hashlib.sha256(payload_bytes).hexdigest(),
                   "request_bytes": len(payload_bytes)}
        requests.append(attempt)
        checkpoint("request_in_flight")
        try:
            with urllib.request.urlopen(request, timeout=timeout) as response:
                result = json.load(response)
            if not isinstance(result, dict):
                raise ValueError("Response must be an object")
            # Retain output before further validation, so malformed provider
            # responses cannot silently disappear from the audit evidence.
            attempt.update(response_id=result.get("id"), model=result.get("model", model),
                           service_tier=result.get("service_tier"),
                           usage=result.get("usage"), response_status=result.get("status"),
                           incomplete_details=result.get("incomplete_details"),
                           output=copy.deepcopy(result.get("output")),
                           reasoning=copy.deepcopy(result.get("reasoning")))
            output_items = result.get("output")
            if not isinstance(output_items, list) or any(not isinstance(item, dict) for item in output_items):
                raise ValueError("Invalid response output")
            if result.get("status") == "failed" or result.get("error"):
                error = "Inference response reported failure"
                attempt.update(status="api_error", error=error)
                stop_reason = "api_error"
                break
            if result.get("status") not in ("completed", "incomplete"):
                raise ValueError("Unexpected non-streaming response status")
            tool_calls = [item for item in output_items if item.get("type") == "function_call"]
            if any(not isinstance(item.get("call_id"), str) or not item.get("call_id") for item in tool_calls):
                raise ValueError("Function call requires call_id")
            messages.extend(copy.deepcopy(output_items))
            attempt["status"] = "success"
        except urllib.error.HTTPError as exc:
            error = f"HTTP {exc.code} from inference endpoint"
            exc.close()
            attempt.update(status="api_error", error=error)
            stop_reason = "api_error"
            break
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            error = f"Inference transport failed: {type(exc).__name__}"
            attempt.update(status="api_error", error=error)
            stop_reason = "api_error"
            break
        except (KeyError, IndexError, ValueError, TypeError) as exc:
            error = f"Invalid inference response: {type(exc).__name__}"
            attempt.update(status="api_error", error=error)
            stop_reason = "api_error"
            break
        finally:
            attempt.update(completed_at=_now(), simulated_completed_at=env.observe().get("now"),
                           wall_seconds=round(time.monotonic() - request_started, 6))
            checkpoint("response_received" if error is None else "api_error")

        # A token-limited response is a completed bounded inference attempt, not
        # an infrastructure failure. Incomplete tool calls are not executed.
        if result.get("status") == "incomplete":
            detail = result.get("incomplete_details") or {}
            stop_reason = "output_limit" if detail.get("reason") == "max_output_tokens" else "response_incomplete"
            break
        if not tool_calls:
            final_text = "\n".join(
                part.get("text", "") for item in output_items if item.get("type") == "message"
                for part in item.get("content", []) if part.get("type") == "output_text"
            )
            env.call("finish", {"message": final_text})
            stop_reason = "assistant_final"
            break
        for call in tool_calls:
            try:
                wire_name = call["name"]
                arguments = json.loads(call.get("arguments", "{}"))
                if not isinstance(arguments, dict):
                    raise ValueError("Tool arguments must be an object")
                output = env.call(tool_map.get(wire_name, wire_name), arguments)
            except (KeyError, ValueError, TypeError, AttributeError):
                output = {"ok": False, "error": {"code": "invalid_tool_call",
                          "message": "Tool call must include a name and JSON-object arguments"}}
            messages.append({"type": "function_call_output", "call_id": call["call_id"],
                             "output": json.dumps(output, ensure_ascii=False)})
        checkpoint("tools_completed")
        if env.terminal:
            stop_reason = "environment_terminal"
            break
    checkpoint("finished")
    return {"execution_mode": "model", "api_style": "responses", "model": model,
            "base_url": base_url, "api_key_env": api_key_env, "hinted": bool(hint),
            "max_turns": max_turns, "request_options": options, "instructions": instructions,
            "tool_schemas": schemas, "started_at": started_at,
            "wall_seconds": round(time.monotonic() - started, 6), "stop_reason": stop_reason,
            "error": error, "requests": requests, "messages": messages}
