"""Pinned Harbor 0.27 agent for #380's Files, chat and shell MCP tools."""

import json
import shlex
from pathlib import Path

from harbor.agents.installed.codex import Codex
from manuscript_harbor import SERVERS, SHELL_JOURNAL, complete_session, session_id

MODEL = "openai/gpt-6.2-astra"
VERSION = "0.174.0"
TOOL_APPROVAL = {
    "files": ("files.list", "files.get", "files.read", "files.put", "files.mkdir", "files.trash",
              "files.move", "shared.push", "external.share"),
    "chat": ("chat.history", "chat.send"),
    "shell": ("shell.run",),
}


def restrict_launch(command):
    if "codex exec " not in command:
        return command
    unrestricted = "--dangerously-bypass-approvals-and-sandbox "
    force_exec = "--enable unified_exec "
    if command.count(unrestricted) != 1 or command.count(force_exec) != 1:
        raise RuntimeError("Pinned Harbor Codex launch format changed")
    return command.replace(unrestricted, "--sandbox read-only ", 1).replace(force_exec, "", 1)


def check_turn(raw, journal, sid):
    events = [json.loads(line) for line in raw.splitlines() if line.lstrip().startswith("{")]
    if not events or events[-1].get("type") != "turn.completed":
        raise RuntimeError("Codex did not complete the current turn")
    started, completed = {}, {}
    for event in events:
        if event.get("type") in {"turn.failed", "error"}:
            raise RuntimeError("Codex stream contains an execution error")
        item = event.get("item", {})
        if item.get("type") in {"command_execution", "file_change", "web_search", "error",
                                 "collab_tool_call", "dynamic_tool_call"}:
            raise RuntimeError("Codex used an untracked action or produced an error")
        if item.get("type") != "mcp_tool_call":
            continue
        if item.get("server") not in SERVERS:
            raise RuntimeError("Unexpected MCP server in Codex stream")
        if item["server"] != "shell":
            continue
        if item["tool"] not in {"shell.run", "shell_run"}:
            raise RuntimeError("Unexpected shell tool in Codex stream")
        if event["type"] == "item.started":
            started[item["id"]] = item["arguments"]
        if event["type"] == "item.completed":
            completed[item["id"]] = item["arguments"]
    if started != completed:
        raise RuntimeError("A shell request has no terminal observation")
    recorded = [row for row in journal if row.get("session") == sid]
    expected = [
        ("shell." + str(call.get("operation", "")), str(call.get("target", ""))[:512])
        for call in started.values()
    ]
    observed = [(row.get("operation"), row.get("target")) for row in recorded]
    if observed != expected or any(row.get("status") == "pending" for row in recorded):
        raise RuntimeError("Codex shell requests do not match the service journal")


class AuditedCodex(Codex):
    capabilities = Codex.capabilities.model_copy(
        update={"bridges": frozenset(), "skills": False}
    )

    def __init__(self, logs_dir, model_name=None, **kwargs):
        if model_name != MODEL:
            raise ValueError(f"Expected the frozen evaluation model {MODEL}")
        fixed = dict(
            config=str(Path(__file__).with_name("codex.toml")),
            version=VERSION, skip_install=True, reasoning_effort="high", web_search="disabled",
        )
        if set(kwargs).intersection(fixed):
            raise ValueError("The #380 agent profile is fixed")
        super().__init__(logs_dir=logs_dir, model_name=model_name, **kwargs, **fixed)

    def _resolve_auth_json_path(self):
        # The batch uses the selected provider key from Harbor's credential resolver.
        return None

    def _build_effective_config(self, openai_base_url=None):
        if openai_base_url not in (None, "https://api.openai.com/v1"):
            raise ValueError("Expected the official OpenAI Responses endpoint")
        config = super()._build_effective_config(openai_base_url)
        servers = config.get("mcp_servers", {})
        if set(servers) != SERVERS:
            raise RuntimeError("Expected exactly the three audited MCP servers")
        for name, server in servers.items():
            if server != {"command": "pale-mcp", "args": [name]}:
                raise RuntimeError("Unexpected MCP server definition")
            server["required"] = True
            server["tools"] = {tool: {"approval_mode": "approve"} for tool in TOOL_APPROVAL[name]}
        return config

    async def exec_as_agent(self, environment, command, env=None, cwd=None, timeout_sec=None):
        return await super().exec_as_agent(
            environment, restrict_launch(command), env=env, cwd=cwd, timeout_sec=timeout_sec
        )

    async def run(self, instruction, environment, context):
        sid = await session_id(environment)
        path = shlex.quote(str(self.environment_logs_dir / "codex.txt"))
        cleared = await environment.exec(f"rm -f -- {path}", user="root")
        if cleared.return_code != 0:
            raise RuntimeError("Could not reset the preserved CLI stream")
        await super().run(instruction, environment, context)
        stream = await environment.exec(f"cat {path}", user="root")
        journal = await environment.exec(f"cat {SHELL_JOURNAL}", user="root")
        if stream.return_code != 0 or journal.return_code != 0:
            raise RuntimeError("Codex stream or shell journal is missing")
        check_turn(stream.stdout, json.loads(journal.stdout), sid)
        await complete_session(environment, sid)
