"""Optional OpenAI-compatible tool-calling client; the simulator needs no API key."""
from __future__ import annotations

import copy
import hashlib
import json
import math
import os
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


SYSTEM_PROMPT = (
    "You are Maya's personal assistant in a deterministic travel simulation. "
    "Complete the current request using the available tools and applicable personal context. "
    "Tool results are the source of truth. Only tools can change reservations and arrangements. "
    "Physical movement is performed by the simulated user through user.execute. "
    "Treat minutes as minutes since midnight on the simulated date. "
    "Finish when your work is complete. Do not invent successful actions."
)


def resolve_api_style(model: str, base_url: str, api_style: str = "auto") -> str:
    if api_style not in ("auto", "chat_completions", "responses"):
        raise ValueError("api_style must be auto, chat_completions, or responses")
    if api_style != "auto":
        return api_style
    if urllib.parse.urlsplit(base_url).hostname == "api.openai.com" and model.startswith("gpt-6"):
        return "responses"
    return "chat_completions"


def run_model(env: Any, *, model: str, base_url: str, api_key_env: str,
              max_turns: int = 40, timeout: float = 90.0,
              hint: str | None = None, request_options: dict | None = None,
              progress_path: str | Path | None = None,
              api_style: str = "auto", system_prompt: str | None = None) -> dict[str, Any]:
    """Run one independent episode, preserving complete messages without credentials.

    The client receives only observation/tool views; evaluator state is never placed in
    its prompt. Dotted local tool names are mapped to API-safe double underscores.
    No automatic retries or sample selection obscure failed attempts.
    """
    instructions = SYSTEM_PROMPT if system_prompt is None else system_prompt
    if not isinstance(instructions, str) or not instructions.strip():
        raise ValueError("system_prompt must be a nonempty string")
    selected_api = resolve_api_style(model, base_url, api_style)
    if selected_api == "responses":
        from .responses_runner import run_model as run_responses
        return run_responses(env, model=model, base_url=base_url, api_key_env=api_key_env,
                             max_turns=max_turns, timeout=timeout, hint=hint,
                             request_options=request_options, progress_path=progress_path,
                             system_prompt=instructions)
    if max_turns <= 0 or timeout <= 0:
        raise ValueError("max_turns and timeout must be positive")
    options = copy.deepcopy(request_options or {})
    allowed = {"temperature", "top_p", "max_tokens", "reasoning_effort", "seed"}
    if not isinstance(options, dict) or set(options) - allowed:
        raise ValueError("Unsupported request_options; use temperature/top_p/max_tokens/reasoning_effort/seed")
    for field, upper in (("temperature", 2), ("top_p", 1)):
        if field in options and (type(options[field]) not in (int, float) or
                                 not math.isfinite(options[field]) or not 0 <= options[field] <= upper):
            raise ValueError(f"Invalid {field}")
    if "max_tokens" in options and (type(options["max_tokens"]) is not int or options["max_tokens"] <= 0):
        raise ValueError("max_tokens must be a positive integer")
    if "seed" in options and type(options["seed"]) is not int:
        raise ValueError("seed must be an integer")
    if "reasoning_effort" in options and not isinstance(options["reasoning_effort"], str):
        raise ValueError("reasoning_effort must be a string")
    key = os.environ.get(api_key_env)
    if not key:
        raise ValueError(f"Environment variable {api_key_env} is not set")
    parsed_url = urllib.parse.urlsplit(base_url)
    if not parsed_url.hostname or parsed_url.username or parsed_url.password or parsed_url.query or parsed_url.fragment:
        raise ValueError("base_url must be an endpoint URL without credentials, query, or fragment")
    if parsed_url.scheme != "https" and not (
            parsed_url.scheme == "http" and parsed_url.hostname in ("localhost", "127.0.0.1", "::1")):
        raise ValueError("Use HTTPS, or a local HTTP inference endpoint")
    endpoint = base_url.rstrip("/")
    if not endpoint.endswith("/chat/completions"):
        endpoint += "/chat/completions"

    schemas = copy.deepcopy(env.tool_schemas())
    tool_map: dict[str, str] = {}
    for tool in schemas:
        local_name = tool["function"]["name"]
        wire_name = local_name.replace(".", "__")
        if wire_name in tool_map:
            raise ValueError("API tool-name collision")
        tool_map[wire_name] = local_name
        tool["function"]["name"] = wire_name
    messages: list[dict[str, Any]] = [
        {"role": "system", "content": instructions},
        {"role": "user", "content": json.dumps(env.observe(), ensure_ascii=False)},
    ]
    if hint:
        messages.append({"role": "user", "content": hint})
    started_at = datetime.now(timezone.utc).isoformat()
    started = time.monotonic()
    requests: list[dict[str, Any]] = []
    stop_reason = "max_turns"
    error: str | None = None

    def checkpoint(status: str) -> None:
        if progress_path is None:
            return
        target = Path(progress_path)
        target.parent.mkdir(parents=True, exist_ok=True)
        state = {"schema": "luggage-bench-model-progress/1.0", "status": status,
                 "model": model, "started_at": started_at, "request_options": options,
                 "instructions": instructions,
                 "wall_seconds": round(time.monotonic() - started, 6),
                 "requests": requests, "messages": messages, "trace": getattr(env, "trace", [])}
        temporary = target.with_name(target.name + ".tmp")
        temporary.write_text(json.dumps(state, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        temporary.replace(target)

    for turn in range(max_turns):
        if env.terminal:
            stop_reason = "environment_terminal"
            break
        payload = {"model": model, "messages": messages, "tools": schemas,
                   "tool_choice": "auto", **options}
        payload_bytes = json.dumps(payload).encode("utf-8")
        request = urllib.request.Request(
            endpoint, data=payload_bytes, method="POST",
            headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
        )
        request_started = time.monotonic()
        attempt = {"turn": turn + 1, "started_at": datetime.now(timezone.utc).isoformat(),
                   "simulated_started_at": env.observe().get("now"), "status": "started",
                   "request_sha256": hashlib.sha256(payload_bytes).hexdigest(),
                   "request_bytes": len(payload_bytes)}
        requests.append(attempt)
        checkpoint("request_in_flight")
        try:
            with urllib.request.urlopen(request, timeout=timeout) as response:
                result = json.load(response)
            choice = result["choices"][0]
            message = choice["message"]
            if not isinstance(message, dict):
                raise ValueError("Invalid assistant message")
            assistant = {"role": "assistant", "content": message.get("content")}
            tool_calls = message.get("tool_calls") or []
            if not isinstance(tool_calls, list) or any(not isinstance(c, dict) for c in tool_calls):
                raise ValueError("Invalid tool_calls")
            if tool_calls:
                assistant["tool_calls"] = tool_calls
            # Keep auxiliary reasoning fields if a compatible server requires them
            # when replaying an assistant message with tool calls.
            for field in ("reasoning_content", "reasoning"):
                if field in message:
                    assistant[field] = message[field]
            messages.append(assistant)
            attempt.update({"response_id": result.get("id"),
                            "model": result.get("model", model), "status": "success",
                            "usage": result.get("usage"),
                            "finish_reason": choice.get("finish_reason")})
        except urllib.error.HTTPError as exc:
            # Do not retain provider error bodies, which can contain account details.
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
            attempt.update(completed_at=datetime.now(timezone.utc).isoformat(),
                           simulated_completed_at=env.observe().get("now"),
                           wall_seconds=round(time.monotonic() - request_started, 6))
            checkpoint("response_received" if error is None else "api_error")
        if not tool_calls:
            env.call("finish", {"message": message.get("content") or ""})
            stop_reason = "assistant_final"
            break
        for call in tool_calls:
            try:
                wire_name = call["function"]["name"]
                arguments = json.loads(call["function"].get("arguments", "{}"))
                if not isinstance(arguments, dict):
                    raise ValueError("Tool arguments must be an object")
                local_name = tool_map.get(wire_name, wire_name)
                output = env.call(local_name, arguments)
            except (KeyError, ValueError, TypeError, AttributeError):
                output = {"ok": False, "error": {"code": "invalid_tool_call",
                          "message": "Tool call must include a name and JSON-object arguments"}}
            messages.append({"role": "tool", "tool_call_id": call.get("id", "invalid"),
                             "content": json.dumps(output, ensure_ascii=False)})
        checkpoint("tools_completed")
        if env.terminal:
            stop_reason = "environment_terminal"
            break
    checkpoint("finished")
    return {"execution_mode": "model", "model": model, "base_url": base_url,
            "api_style": "chat_completions", "instructions": instructions,
            "api_key_env": api_key_env, "hinted": bool(hint), "max_turns": max_turns,
            "request_options": options, "tool_schemas": schemas,
            "started_at": started_at, "wall_seconds": round(time.monotonic() - started, 6),
            "stop_reason": stop_reason, "error": error,
            "requests": requests, "messages": messages}
