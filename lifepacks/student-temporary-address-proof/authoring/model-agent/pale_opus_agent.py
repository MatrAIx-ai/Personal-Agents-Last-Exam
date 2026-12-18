"""A host-side Anthropic Messages agent with only the task's agent-role PALE tools."""

import asyncio
import base64
import binascii
import hashlib
import json
import re
import shlex
from datetime import datetime, timezone

from harbor.agents.base import BaseAgent
from harbor.agents.capabilities import AgentCapabilities
from harbor.models.agent.context import ModelUsage


MODEL = "claude-opus-5-5"
APPS = ("mail", "files", "chat")
MAX_TURNS = 80
MAX_OUTPUT_TOKENS = 16384
INITIALIZE = {
    "jsonrpc": "2.0", "id": 1, "method": "initialize",
    "params": {
        "protocolVersion": "2025-11-25", "capabilities": {},
        "clientInfo": {"name": "pale-opus-pilot", "version": "1"},
    },
}
READY = {"jsonrpc": "2.0", "method": "notifications/initialized"}


def encode(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


def digest(value):
    return hashlib.sha256(encode(value).encode()).hexdigest()


async def rpc(environment, app, method, params):
    if app not in APPS or method not in ("tools/list", "tools/call"):
        raise ValueError("Unsupported agent role MCP operation")
    request = {"jsonrpc": "2.0", "id": 2, "method": method, "params": params}
    lines = [encode(message) for message in (INITIALIZE, READY, request)]
    # Do not interpolate tool names or arguments as shell code. No provider environment is passed.
    command = shlex.join(["printf", "%s\\n", *lines]) + " | " + shlex.join(["pale-mcp", app])
    process = await environment.exec(command=command, user="agent", timeout_sec=90)
    if process.return_code:
        raise RuntimeError(f"{app} agent MCP process exited {process.return_code}")
    rows = [json.loads(line) for line in (process.stdout or "").splitlines() if line.strip()]
    response = {r["id"]: r for r in rows if "id" in r}
    if "result" not in response.get(1, {}) or 2 not in response:
        raise RuntimeError(f"{app} MCP handshake or result missing")
    if "error" in response[2]:
        if method == "tools/list":
            raise RuntimeError(f"{app} tool discovery failed")
        return {"isError": True, "structuredContent": {"status": "error", "error": response[2]["error"]}}
    return response[2]["result"]


async def discover(environment):
    listings = await asyncio.gather(*(rpc(environment, app, "tools/list", {}) for app in APPS))
    tools, names = [], {}
    for app, listing in zip(APPS, listings):
        for tool in listing["tools"]:
            native = tool["name"]
            alias = native.replace(".", "_")
            if not native.startswith(app + ".") or alias in names or not re.fullmatch(r"[A-Za-z0-9_-]{1,64}", alias):
                raise ValueError("Unexpected published MCP tool name")
            names[alias] = (app, native)
            tools.append({"name": alias, "description": tool["description"], "input_schema": tool["inputSchema"]})
    if "chat_send" not in names or "chat_history" not in names:
        raise ValueError("Task did not publish its user chat tools")
    return tools, names


def tool_result(tool_id, wire):
    result = wire.get("structuredContent", wire.get("content"))
    if result is None:
        raise RuntimeError("No MCP tool result content")
    display = [{"type": "text", "text": encode(result)}]
    # A separate UTF-8 view makes a text attachment readable without altering its native bytes
    # or inserting any extra field into a transferable PALE file object.
    file = result.get("file") if isinstance(result, dict) else None
    if isinstance(file, dict) and isinstance(file.get("base64"), str):
        mime = file.get("mime_type", "").split(";")[0]
        if mime.startswith("text/") or mime == "application/json" or mime.endswith("+json"):
            try:
                content = base64.b64decode(file["base64"], validate=True).decode("utf-8")
            except (ValueError, UnicodeDecodeError, binascii.Error):
                pass
            else:
                display.append({"type": "text", "text": "UTF-8 rendering of the returned file:\n" + content})
    return {"type": "tool_result", "tool_use_id": tool_id, "content": display, "is_error": bool(wire.get("isError", False))}


def observable(block):
    kind = block.get("type")
    if kind == "text":
        return {"type": "text", "text": block.get("text", "")}
    if kind == "tool_use":
        return {"type": kind, "id": block.get("id"), "name": block.get("name"), "input": block.get("input")}
    # Includes reasoning and provider-signed opaque blocks. Keep only their type on disk.
    return {"type": kind, "omitted": True}


async def run_step(environment, instruction, context, trace, request_message):
    def emit(kind, **details):
        trace.write(encode({"time": datetime.now(timezone.utc).isoformat(), "kind": kind, **details}) + "\n")
        trace.flush()

    tools, names = await discover(environment)
    history = await rpc(environment, "chat", "tools/call", {"name": "chat.history", "arguments": {}})
    session = history["structuredContent"]["messages"][-1]["session"]
    if session not in ("s1", "s2", "s3"):
        raise RuntimeError("Unexpected session from the task's public chat")
    # Harbor relocates a common logs_dir after each step. Read the active public session
    # only for the budget ledger; the model sees only the actual step's instruction.
    before, marker, rest = instruction.partition("\n\nCurrent time:")
    if not marker:
        raise ValueError("Expected a compiled PALE step instruction")
    messages = [{"role": "user", "content": "Current time:" + rest}]
    emit("session", session=session, requested_model=MODEL, reasoning_effort="high",
         system=before, opening=messages[0], tools=tools, max_tokens=MAX_OUTPUT_TOKENS)
    context.metadata = {"session": session, "transport": "host Anthropic Messages", "reasoning_effort": "high",
                        "returned_models": [], "turns": 0}
    try:
        for turn in range(1, MAX_TURNS + 1):
            payload = {"model": MODEL, "max_tokens": MAX_OUTPUT_TOKENS, "system": before, "messages": messages,
                       "tools": tools, "thinking": {"type": "adaptive"}, "output_config": {"effort": "high"},
                       "cache_control": {"type": "ephemeral"}}
            emit("request", session=session, turn=turn, payload_sha256=digest(payload))
            response, cost = await asyncio.to_thread(request_message, payload, session=session, turn=turn)
            usage = response["usage"]
            actual = response["model"]
            context.metadata["turns"] = turn
            if actual not in context.metadata["returned_models"]:
                context.metadata["returned_models"].append(actual)
            context.model_usage = context.model_usage or {}
            bucket = context.model_usage.setdefault(actual, ModelUsage())
            for key, n in (("n_input_tokens", usage["input_tokens"] + usage.get("cache_read_input_tokens", 0) + usage.get("cache_creation_input_tokens", 0)),
                           ("n_cache_tokens", usage.get("cache_read_input_tokens", 0)),
                           ("n_output_tokens", usage["output_tokens"])):
                setattr(bucket, key, getattr(bucket, key) + n)
                setattr(context, key, (getattr(context, key) or 0) + n)
            bucket.cost_usd = (bucket.cost_usd or 0) + float(cost)
            context.cost_usd = (context.cost_usd or 0) + float(cost)
            blocks = response["content"]
            stop = response["stop_reason"]
            emit("response", id=response.get("id"), turn=turn, response_sha256=digest(response), model=actual,
                 usage=usage, cost_usd=float(cost), stop_reason=stop, content=[observable(b) for b in blocks])
            if actual != MODEL:
                raise RuntimeError("Returned model differs from requested model")
            calls = [b for b in blocks if b.get("type") == "tool_use"]
            if stop == "end_turn" and not calls:
                # Only chat.send delivers words to Lily; a terminal response stays in the trajectory.
                emit("complete", turn=turn)
                return
            if stop != "tool_use" or not calls:
                raise RuntimeError(f"Incomplete Anthropic response ({stop})")
            messages.append({"role": "assistant", "content": blocks})  # includes signatures in memory only
            results = []
            for call in calls:
                name, args = call["name"], call["input"]
                if name in names and isinstance(args, dict):
                    app, native = names[name]
                    wire = await rpc(environment, app, "tools/call", {"name": native, "arguments": args})
                else:
                    wire = {"isError": True, "structuredContent": {"status": "invalid_arguments", "message": "Unknown tool or invalid arguments"}}
                result = tool_result(call["id"], wire)
                emit("tool", turn=turn, tool=name, input=args, id=call["id"], wire=wire, response_to_model=result)
                results.append(result)
            messages.append({"role": "user", "content": results})
        raise RuntimeError("Per-session turn limit reached")
    except BaseException as error:
        emit("stopped", exception=type(error).__name__)
        raise


class PaleOpusAgent(BaseAgent):
    capabilities = AgentCapabilities(mcp_servers=True, reasoning_effort=True)

    @staticmethod
    def name():
        return "pale-opus-host"

    def version(self):
        return "1.0"

    async def setup(self, environment):
        if self.model_name not in (MODEL, "anthropic/" + MODEL):
            raise ValueError("This pilot requires claude-opus-5-5")

    async def run(self, instruction, environment, context):
        from provider import request_message

        await self.setup(environment)
        self.logs_dir.mkdir(parents=True, exist_ok=True)
        with (self.logs_dir / "anthropic-events.jsonl").open("x", encoding="utf-8") as trace:
            await run_step(environment, instruction, context, trace, request_message)
