"""Harbor agent for difficulty testing in a sandbox where Claude Code cannot authenticate inside a container.

It mirrors Harbor's `claude-code` agent (print mode, stream-json, bypassPermissions, default reasoning effort, a fresh
conversation per step, the task's MCP servers) with two differences, both forced by the sandbox:
- Claude Code runs on the host (it is authenticated there), not in the task container. The task's MCP servers still run
  inside Harbor's container: each one is started with `docker exec -i -u <agent user> <container> <command> <args>`, so
  App state, isolation, snapshots and the verifier are Harbor's own.
- Claude Code's built-in tools that touch the host (Bash, Read, Write, Edit, Glob, Grep, NotebookEdit, Task, WebFetch,
  WebSearch) are turned off, so the agent cannot read the task package, grader or reference on the host. In their place
  it gets one MCP tool, `bash`, that runs in a throwaway, network-less Docker container where only its own Claude config
  dir (read-only; Claude Code saves large tool results there) and an empty work dir are mounted. This keeps the ability
  that matters here: dumping every record to a file and processing it with code.

Use: PYTHONPATH=<this dir> harbor run -p <build> --agent-import-path host_claude_agent:HostClaudeCode -m claude-opus-5-5
"""
from __future__ import annotations

import asyncio
import json
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

from harbor.agents.base import BaseAgent
from harbor.agents.capabilities import AgentCapabilities
from harbor.environments.base import BaseEnvironment
from harbor.environments.docker.docker import _sanitize_docker_compose_project_name
from harbor.models.agent.context import AgentContext

HERE = Path(__file__).resolve().parent
SHELL_IMAGE = os.environ.get("HOST_CLAUDE_SHELL_IMAGE", "be979e5523c7")
AGENT_USER = os.environ.get("HOST_CLAUDE_AGENT_USER", "agent")
KEEP_ENV = ("PATH", "LANG", "HTTPS_PROXY", "HTTP_PROXY", "NO_PROXY", "https_proxy", "http_proxy", "no_proxy",
            "NODE_EXTRA_CA_CERTS", "SSL_CERT_FILE", "REQUESTS_CA_BUNDLE", "ANTHROPIC_BASE_URL",
            "CLAUDE_SESSION_INGRESS_TOKEN_FILE", "SESSION_INGRESS_URL", "IS_SANDBOX")
BUILTIN_TOOLS = "ToolSearch,TodoWrite"
DISALLOWED = "Bash,BashOutput,KillShell,Read,Write,Edit,MultiEdit,Glob,Grep,NotebookEdit,Task,WebFetch,WebSearch"
DROP_ENV = ("CLAUDE_EFFORT", "CLAUDE_CODE_ADDITIONAL_DIRECTORIES", "CLAUDE_ADDITIONAL_DIRECTORIES", "CLAUDE_CODE_EFFORT_LEVEL")


class HostClaudeCode(BaseAgent):
    capabilities = AgentCapabilities(mcp_servers=True)

    @staticmethod
    def name() -> str:
        return "host-claude-code"

    def version(self) -> str | None:
        try:
            return subprocess.run(["claude", "--version"], capture_output=True, text=True, timeout=60).stdout.strip().split()[0]
        except Exception:  # noqa: BLE001
            return None

    async def setup(self, environment: BaseEnvironment) -> None:
        return None

    def _container(self, environment: BaseEnvironment) -> str:
        project = _sanitize_docker_compose_project_name(environment.session_id)
        out = subprocess.run(["docker", "ps", "-q", "--filter", f"label=com.docker.compose.project={project}",
                              "--filter", "label=com.docker.compose.service=main"], capture_output=True, text=True, check=True).stdout.split()
        if len(out) != 1:
            raise RuntimeError(f"expected one main container for project {project}, found {out}")
        return out[0]

    async def run(self, instruction: str, environment: BaseEnvironment, context: AgentContext) -> None:
        container = self._container(environment)
        self.logs_dir.mkdir(parents=True, exist_ok=True)
        run_dir = Path(tempfile.mkdtemp(prefix="hcc-", dir="/var/tmp"))
        config_dir, work_dir = run_dir / "claude-config", run_dir / "workspace"
        config_dir.mkdir()
        work_dir.mkdir()
        servers = {
            s.name: {"command": "docker", "args": ["exec", "-i", "-u", AGENT_USER, container, s.command, *s.args]}
            for s in self.mcp_servers if s.transport == "stdio"
        }
        servers["shell"] = {"command": "node", "args": [str(HERE / "shell-mcp.cjs"), SHELL_IMAGE, str(config_dir), str(work_dir)]}
        mcp_cfg = run_dir / "mcp.json"
        mcp_cfg.write_text(json.dumps({"mcpServers": servers}))
        # Only what the CLI needs to reach the model. Everything else this sandbox's own session sets (remote-session
        # context, the account's email, progress nudges, synced skills, ...) stays out of the evaluated agent.
        env = {k: os.environ[k] for k in KEEP_ENV if k in os.environ}
        env.update({"CLAUDE_CONFIG_DIR": str(config_dir), "HOME": str(run_dir / "home")})
        (run_dir / "home").mkdir()
        cmd = ["claude", "--verbose", "--output-format=stream-json", "--permission-mode=bypassPermissions",
               "--mcp-config", str(mcp_cfg), "--strict-mcp-config",
               # Built-in tools: only those Harbor's claude-code agent also has and that do not touch the host. This also
               # drops tools that the host session's environment would otherwise enable (notifications, artifacts, ...).
               "--tools", BUILTIN_TOOLS, "--disallowedTools", DISALLOWED]
        if self.model_name:
            cmd += ["--model", self.model_name.split("/")[-1]]
        cmd += ["--print", "--", instruction]
        (self.logs_dir / "command.json").write_text(json.dumps({"cmd": cmd[:-1] + ["<instruction>"], "mcp": servers}, indent=1))
        proc = await asyncio.create_subprocess_exec(*cmd, cwd=str(work_dir), env=env, stdin=asyncio.subprocess.DEVNULL,
                                                    stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE)
        stdout, stderr = await proc.communicate()
        (self.logs_dir / "claude-code.txt").write_bytes(stdout or b"")
        if stderr:
            (self.logs_dir / "claude-stderr.txt").write_bytes(stderr)
        # Keep the session transcript and saved tool results (projects/ only, not account files).
        if (config_dir / "projects").exists():
            shutil.copytree(config_dir / "projects", self.logs_dir / "claude-config" / "projects", dirs_exist_ok=True,
                            ignore=shutil.ignore_patterns("*.lock"))
        # The agent must not see this sandbox's own session context.
        for jl in (config_dir / "projects").rglob("*.jsonl") if (config_dir / "projects").exists() else []:
            for line in jl.read_text(errors="replace").splitlines():
                try:
                    a = (json.loads(line).get("attachment") or {})
                except json.JSONDecodeError:
                    continue
                if a.get("type") in ("remote_session_change", "silent_turn_reminder", "credential_org") or \
                        (a.get("type") == "session_context" and a.get("context")):
                    raise RuntimeError(f"host session context leaked into the agent: {a.get('type')}")
        result = {}
        for line in (stdout or b"").decode("utf8", "replace").splitlines():
            try:
                ev = json.loads(line)
            except json.JSONDecodeError:
                continue
            if ev.get("type") == "result":
                result = ev
            if ev.get("type") == "system" and ev.get("subtype") == "init":
                extra = [t for t in ev.get("tools", []) if not t.startswith("mcp__") and t not in BUILTIN_TOOLS.split(",")]
                if extra:
                    raise RuntimeError(f"host-session tools leaked into the agent: {extra}")
        usage = result.get("usage") or {}
        context.cost_usd = result.get("total_cost_usd")
        context.n_input_tokens = (usage.get("input_tokens") or 0) + (usage.get("cache_read_input_tokens") or 0) + (usage.get("cache_creation_input_tokens") or 0)
        context.n_cache_tokens = usage.get("cache_read_input_tokens")
        context.n_output_tokens = usage.get("output_tokens")
        if proc.returncode != 0 or result.get("is_error"):
            raise RuntimeError(f"claude exited {proc.returncode}: {(stderr or b'').decode()[-500:]} {str(result)[:500]}")
