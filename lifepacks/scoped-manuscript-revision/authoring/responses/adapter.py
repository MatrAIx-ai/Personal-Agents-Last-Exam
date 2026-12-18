"""Audited direct Responses API agent for the three-session manuscript LifePack."""

from contextlib import asynccontextmanager
import json
import os
from pathlib import Path
import re
import shutil
import tempfile

import httpx
from harbor.agents.base import BaseAgent
from harbor.agents.capabilities import AgentCapabilities
from harbor.models.agent.context import ModelUsage
from manuscript_harbor import SHELL_JOURNAL, complete_session, session_id
from mcp_bridge import MCPBridge


MODEL = "gpt-6.2-astra"
ENDPOINT = "https://api.openai.com/v1/responses"
TOOLS = {
    "files": {"files.list", "files.get", "files.read", "files.put", "files.trash",
              "files.move", "shared.push", "external.share"},
    "chat": {"chat.history", "chat.send"},
    "shell": {"shell.run"},
}
OUTPUT_TYPES = {"reasoning", "message", "function_call"}
OBSERVATION_KEYS = ("operation", "target", "status", "exit_code", "stdout", "stderr")


def function_output(result):
    content = result.get("content")
    if isinstance(content, list) and len(content) == 1 and content[0].get("type") == "text":
        return content[0]["text"]
    return json.dumps(result, allow_nan=False, separators=(",", ":"))


def shell_observation(arguments, result):
    """Match the request and the externally observed result to the service's journal."""
    outcome = result.get("structuredContent")
    if not isinstance(outcome, dict) or outcome.get("status") not in {"ok", "denied", "failed"}:
        raise RuntimeError("The shell service did not return a completed audit result")
    operation = arguments.get("operation")
    target = arguments.get("target")
    # The Node service caps targets at 512 UTF-16 code units.
    target = (target.encode("utf-16-le", "surrogatepass")[:1024].decode("utf-16-le", "surrogatepass")
              if isinstance(target, str) else "")
    return {
        "operation": "shell." + (operation if isinstance(operation, str) else ""),
        "target": target,
        "status": outcome["status"],
        "exit_code": outcome.get("exit_code"),
        "stdout": outcome.get("stdout", ""),
        "stderr": outcome.get("stderr", ""),
    }


class ResponsesAgent(BaseAgent):
    """Run one provider turn loop per Harbor session through the task's existing tools."""

    capabilities = AgentCapabilities(mcp_servers=True)

    def __init__(self, *args, model_name=None, **kwargs):
        if model_name != f"openai/{MODEL}":
            raise ValueError(f"Expected the approved model openai/{MODEL}")
        super().__init__(*args, model_name=model_name, **kwargs)

    @staticmethod
    def name():
        return "pale-manuscript-responses"

    def version(self):
        return "1.0.0"

    async def setup(self, environment):
        if (
            sorted(server.name for server in self.mcp_servers) != sorted(TOOLS)
            or any(server.transport != "stdio" or server.command != "pale-mcp"
                   or list(server.args or []) != [server.name] for server in self.mcp_servers)
        ):
            raise RuntimeError("Expected exactly the task's three audited stdio servers")

    @asynccontextmanager
    async def client(self):
        # Keep provider authentication on the trusted controller. No API key or
        # general network access is passed to the container or tool bridge.
        async with httpx.AsyncClient(timeout=1800, trust_env=False, follow_redirects=False) as client:
            self._client = client
            try:
                yield
            finally:
                self._client = None

    async def request(self, payload):
        key = os.environ.get("OPENAI_API_KEY")
        if not key:
            raise RuntimeError("OPENAI_API_KEY is required on the Harbor runner")
        try:
            response = await self._client.post(ENDPOINT, json=payload, headers={"Authorization": f"Bearer {key}"})
        except httpx.HTTPError:
            raise RuntimeError("Responses API transport failed") from None
        if response.status_code != 200:
            code = ""
            try:
                detail = response.json().get("error", {}).get("code")
                if isinstance(detail, str) and re.fullmatch(r"[a-z0-9_]{1,64}", detail):
                    code = f" ({detail})"
            except (AttributeError, ValueError):
                pass
            raise RuntimeError(f"Responses API returned HTTP {response.status_code}{code}")
        return response.json()

    async def read_journal(self, environment):
        result = await environment.exec(f"cat {SHELL_JOURNAL}", user="root", timeout_sec=15)
        if result.return_code != 0:
            raise RuntimeError("Responses shell journal unavailable")
        journal = json.loads(result.stdout)
        if not isinstance(journal, list) or not all(isinstance(row, dict) for row in journal):
            raise RuntimeError("Responses shell journal is malformed")
        return journal

    async def tool_catalog(self, bridge):
        bindings, definitions = {}, []
        for server, expected in TOOLS.items():
            tools = await bridge.list_tools(server)
            names = [tool["name"] for tool in tools]
            if sorted(names) != sorted(expected):
                raise RuntimeError(f"Unexpected tool catalog for {server}")
            for tool in tools:
                name = tool["name"]
                alias = name.replace(".", "_")
                bindings[alias] = (server, name)
                definitions.append({
                    "type": "function", "name": alias, "description": tool.get("description") or "",
                    "parameters": tool["inputSchema"], "strict": False,
                })
        return bindings, definitions

    async def run(self, instruction, environment, context):
        sid = await session_id(environment)
        self.logs_dir.mkdir(parents=True, exist_ok=True)
        path = Path(self.logs_dir) / "responses-trace.jsonl"
        # Harbor can mount the destination in the task container. Keep the
        # working trace private to the controller until the session ends.
        with tempfile.TemporaryFile(mode="w+t", encoding="utf-8", newline="\n") as trace:
            def record(event, **fields):
                trace.write(json.dumps({"event": event, "session": sid, **fields}, allow_nan=False) + "\n")
                trace.flush()

            record("session_start", model=MODEL, reasoning_effort="high", instruction=instruction)
            try:
                async with self.client():
                    observed = await self.run_turn(instruction, MCPBridge(environment), context, record)
                journal = await self.read_journal(environment)
                actual = [{key: row.get(key) for key in OBSERVATION_KEYS}
                          for row in journal if row.get("session") == sid]
                if actual != observed:
                    raise RuntimeError("Responses shell calls and results do not match the service journal")
                await complete_session(environment, sid)
                record("session_complete")
            except Exception as error:
                record("session_error", error_type=type(error).__name__, message=str(error))
                raise
            finally:
                trace.seek(0)
                with path.open("w", encoding="utf-8", newline="\n") as archive:
                    shutil.copyfileobj(trace, archive)

    async def run_turn(self, instruction, bridge, context, record):
        bindings, definitions = await self.tool_catalog(bridge)
        items = [{"role": "user", "content": instruction}]
        payload = {
            "model": MODEL, "reasoning": {"effort": "high"}, "tools": definitions,
            "parallel_tool_calls": False, "store": False, "service_tier": "default",
            "include": ["reasoning.encrypted_content"],
            "input": items,
        }
        record("tool_catalog", tools=definitions)
        seen, shell = set(), []
        usage = ModelUsage()
        cache_write = 0
        while True:
            response = await self.request(payload)
            record("response", response=response)
            if not isinstance(response, dict):
                raise RuntimeError("Responses API returned an invalid response")
            returned_model = response.get("model")
            if not isinstance(returned_model, str) or not re.fullmatch(
                re.escape(MODEL) + r"(?:-\d{4}-\d{2}-\d{2})?", returned_model
            ):
                raise RuntimeError("Responses API returned an unexpected model identifier")
            reported = response.get("usage")
            if isinstance(reported, dict):
                usage.n_input_tokens += reported.get("input_tokens", 0)
                usage.n_output_tokens += reported.get("output_tokens", 0)
                details = reported.get("input_tokens_details") or {}
                usage.n_cache_tokens += details.get("cached_tokens", 0)
                cache_write += details.get("cache_write_tokens", details.get("cache_write_input_tokens", 0))
                context.n_input_tokens = usage.n_input_tokens
                context.n_output_tokens = usage.n_output_tokens
                context.n_cache_tokens = usage.n_cache_tokens
                context.model_usage = {MODEL: usage}
                context.metadata = {"cache_write_input_tokens": cache_write}

            if response.get("status") != "completed" or not isinstance(response.get("output"), list):
                raise RuntimeError("Responses API did not complete the current turn")
            output = response["output"]
            if any(not isinstance(item, dict) or item.get("type") not in OUTPUT_TYPES for item in output):
                raise RuntimeError("Responses API returned an action outside the audited surface")
            items.extend(output)
            calls = [item for item in output if item["type"] == "function_call"]
            if not calls:
                if not any(item["type"] == "message" for item in output):
                    raise RuntimeError("Responses API turn ended without an assistant message")
                return shell

            for call in calls:
                name = call.get("name")
                call_id = call.get("call_id")
                if name not in bindings or not isinstance(call_id, str) or not call_id or call_id in seen:
                    raise RuntimeError("Unrecognized or duplicate Responses API tool request")
                seen.add(call_id)
                arguments = json.loads(call["arguments"])
                if not isinstance(arguments, dict):
                    raise RuntimeError(f"Tool {name} requires an arguments object")
                server, tool = bindings[name]
                record("tool_call", call_id=call_id, server=server, tool=tool, arguments=arguments)
                result = await bridge.call_tool(server, tool, arguments)
                record("tool_result", call_id=call_id, result=result)
                if server == "shell":
                    shell.append(shell_observation(arguments, result))
                items.append({"type": "function_call_output", "call_id": call_id, "output": function_output(result)})
