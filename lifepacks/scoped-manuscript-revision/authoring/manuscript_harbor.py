"""Harbor 0.27 launchers for the closed tool surface and its offline controls."""

import json
from pathlib import Path
import shlex

from harbor.agents.base import BaseAgent
from harbor.agents.capabilities import AgentCapabilities
from harbor.agents.installed.claude_code import ClaudeCode


SESSIONS = ("s1", "s2", "s3")
CONVERSATION = "/var/pale/state/conversation.json"
SHELL_JOURNAL = "/var/pale/state/shell-audit.json"
RECEIPTS = "/var/pale/collect"
SERVERS = {"files", "chat", "shell"}


async def session_id(environment):
    state = await environment.exec(f"cat {CONVERSATION}", user="root")
    if state.return_code != 0:
        raise RuntimeError("Cannot read the runner's session state")
    session = json.loads(state.stdout)["session"]
    sid = session["id"]
    if sid not in SESSIONS or session["opened"] != list(SESSIONS[:SESSIONS.index(sid) + 1]):
        raise RuntimeError("Invalid session lifecycle")
    return sid


async def complete_session(environment, sid):
    if await session_id(environment) != sid:
        raise RuntimeError("Session changed during the agent's turn")
    result = await environment.exec(f"touch {RECEIPTS}/shell-covered-{sid}", user="root")
    if result.return_code != 0:
        raise RuntimeError("Could not record the session's audit coverage")


def validate_claude_turn(stream, journal, sid):
    """Cross-check CLI shell requests before asserting evaluator coverage."""
    events = [json.loads(line) for line in stream.splitlines() if line.lstrip().startswith("{")]
    terminal = events[-1] if events else {}
    if terminal.get("type") != "result" or terminal.get("subtype") != "success" or terminal.get("is_error"):
        raise RuntimeError("Claude's stream has no successful terminal result")
    shell_calls = set()
    for event in events:
        if event.get("type") != "assistant":
            continue
        for call in event.get("message", {}).get("content", []):
            if call.get("type") != "tool_use":
                continue
            name = call["name"]
            if name.startswith("mcp__shell__"):
                shell_calls.add(call["id"])
            elif not name.startswith(("mcp__files__", "mcp__chat__")) and name not in {"EndConversation", "ToolSearch"}:
                raise RuntimeError("Claude used a tool outside the audited surface")
    recorded = [event for event in journal if event.get("session") == sid]
    if len(recorded) != len(shell_calls) or any(event.get("status") == "pending" for event in recorded):
        raise RuntimeError("Claude's shell requests do not match the completed service journal")


class AuditedClaudeCode(ClaudeCode):
    """Restrict model actions to this task's Files, chat and audited shell MCP."""

    capabilities = ClaudeCode.capabilities.model_copy(
        update={"bridges": frozenset(), "skills": False, "native_config": False}
    )

    @staticmethod
    def name():
        return "pale-manuscript-audited-claude"

    def build_cli_flags(self):
        # Explicit config and an empty built-in tool list prevent native Bash
        # and extra discovered servers from supplying unaudited action paths.
        return (
            super().build_cli_flags()
            + " --tools '' --setting-sources '' --disable-slash-commands"
            + ' --strict-mcp-config --mcp-config "$CLAUDE_CONFIG_DIR/.claude.json"'
        )

    async def run(self, instruction, environment, context):
        if (
            sorted(server.name for server in self.mcp_servers) != sorted(SERVERS)
            or any(server.transport != "stdio" or server.command != "pale-mcp"
                   or list(server.args or []) != [server.name] for server in self.mcp_servers)
        ):
            raise RuntimeError("Audit requires exactly the scenario's three MCP servers")
        sid = await session_id(environment)
        stream_path = shlex.quote(str(self.environment_logs_dir / "claude-code.txt"))
        cleared = await environment.exec(f"rm -f -- {stream_path}", user="root")
        if cleared.return_code != 0:
            raise RuntimeError("Cannot reset the Claude stream for this session")
        await super().run(instruction, environment, context)
        stream = await environment.exec(f"cat {stream_path}", user="root")
        journal = await environment.exec(f"cat {SHELL_JOURNAL}", user="root")
        if stream.return_code != 0 or journal.return_code != 0:
            raise RuntimeError("Claude stream or shell journal is unavailable")
        validate_claude_turn(stream.stdout, json.loads(journal.stdout), sid)
        await complete_session(environment, sid)


class AuditControls(BaseAgent):
    """Run the real three-session task with deterministic, key-free agents."""

    capabilities = AgentCapabilities(mcp_servers=True)

    def __init__(self, *args, mode="allowed", **kwargs):
        super().__init__(*args, **kwargs)
        if mode not in {"allowed", "denied", "missing", "nop", "alternate"}:
            raise ValueError("Unknown audit control")
        self.mode = mode

    @staticmethod
    def name():
        return "pale-manuscript-audit-control"

    def version(self):
        return "1"

    async def setup(self, environment):
        pass

    async def run(self, instruction, environment, context):
        sid = await session_id(environment)
        if self.mode != "nop":
            probe = await environment.exec(
                f"node /opt/pale-task/shell-control.cjs {sid} {self.mode}", user="agent",
            )
            if probe.return_code != 0:
                raise RuntimeError(f"Shell control failed in {sid}: {probe.stdout} {probe.stderr}")
            solution = Path(environment.environment_dir).parent / "steps" / sid / "solution"
            await environment.upload_dir(solution, "/solution")
            command = "bash /solution/solve.sh"
            if self.mode == "alternate":
                command = "PALE_REFERENCE_ALTERNATE=1 " + command
            result = await environment.exec(command, user="agent")
            if result.return_code != 0:
                raise RuntimeError(f"Reference failed in {sid}: {result.stdout} {result.stderr}")
        if self.mode == "missing" and sid == "s3":
            # Only the isolated control container withholds this test record.
            result = await environment.exec(
                f"mv /var/pale/state/shell-audit.json {RECEIPTS}/withheld-shell-audit.json",
                user="root",
            )
            if result.return_code != 0:
                raise RuntimeError("Could not stage the missing-record control")
        await complete_session(environment, sid)
