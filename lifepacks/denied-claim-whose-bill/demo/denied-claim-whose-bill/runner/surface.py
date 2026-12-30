"""Restricted tool surface for the frozen PR #330 qualification agent.

The controller owns four persistent MCP stdio processes in the Harbor task
container and one networkless, mountless helper container. Candidate shell and
file operations run only in the helper's tmpfs workspace. No host path is ever
accepted as a model argument.
"""

from __future__ import annotations

import asyncio
import base64
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import secrets
from typing import Any


# Run root that holds tasks/, jobs/ and console/; job logs must stay under it (and the client is denied it).
ROOT = Path(os.environ.get("PALE_RUNNER_ROOT", str(Path(__file__).resolve().parent.parent))).resolve()
HELPER_IMAGE = (
    "mcr.microsoft.com/playwright:v1.56.1-noble@"
    "sha256:f1e7e01021efd65dd1a2c56064be399f3e4de00fd021ac561325f2bfbb2b837a"
)
MCP_PROTOCOL = "2025-06-18"
MCP_STREAM_LIMIT = 64 * 1024 * 1024
PREVIEW_LIMIT = 12_000
MAX_TOOL_ARGUMENT_BYTES = 2 * 1024 * 1024
MAX_WORKSPACE_FILE_BYTES = 8 * 1024 * 1024

# The generated Codex app-server schema calls this shape DynamicToolSpec. The
# Python runtime does not publish a corresponding class, so specs remain exact
# schema-shaped dictionaries.
DynamicToolSpec = dict[str, Any]


def _append_text(path: Path, text: str) -> None:
    with path.open("a", encoding="utf-8") as stream:
        stream.write(text)


def _function(name: str, description: str, properties: dict[str, Any], required: list[str]) -> DynamicToolSpec:
    return {
        "type": "function",
        "name": name,
        "description": description,
        "inputSchema": {
            "type": "object",
            "properties": properties,
            "required": required,
            "additionalProperties": False,
        },
    }


class _McpProcess:
    def __init__(self, app: str, command: list[str], trace: Any) -> None:
        self.app = app
        self.command = command
        self.trace = trace
        self.process: asyncio.subprocess.Process | None = None
        self.tools: dict[str, dict[str, Any]] = {}
        self._next_id = 1
        self._lock = asyncio.Lock()
        self._stderr_task: asyncio.Task[None] | None = None

    async def start(self) -> None:
        self.process = await asyncio.create_subprocess_exec(
            *self.command,
            stdin=asyncio.subprocess.PIPE,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
            # Browser screenshots and Files payloads are encoded inside one
            # newline-delimited JSON-RPC message. asyncio's 64 KiB default
            # would raise LimitOverrunError and leave the stream unusable.
            limit=MCP_STREAM_LIMIT,
        )
        self._stderr_task = asyncio.create_task(self._drain_stderr())
        initialized = await self.request(
            "initialize",
            {
                "protocolVersion": MCP_PROTOCOL,
                "capabilities": {},
                "clientInfo": {"name": "pale330-qualification-surface", "version": "1"},
            },
        )
        if not isinstance(initialized, dict) or "protocolVersion" not in initialized:
            raise RuntimeError(f"{self.app}: invalid MCP initialize response")
        await self.notify("notifications/initialized", {})
        listed = await self.request("tools/list", {})
        tools = listed.get("tools") if isinstance(listed, dict) else None
        if not isinstance(tools, list):
            raise RuntimeError(f"{self.app}: invalid MCP tools/list response")
        for tool in tools:
            if not isinstance(tool, dict) or not isinstance(tool.get("name"), str):
                raise RuntimeError(f"{self.app}: malformed MCP tool descriptor")
            self.tools[tool["name"]] = tool

    async def _drain_stderr(self) -> None:
        assert self.process and self.process.stderr
        while chunk := await self.process.stderr.readline():
            await self.trace("mcp_stderr", {"app": self.app, "text": chunk.decode(errors="replace")})

    async def _send(self, message: dict[str, Any]) -> None:
        if not self.process or self.process.returncode is not None or not self.process.stdin:
            raise RuntimeError(f"{self.app}: MCP process is not running")
        self.process.stdin.write(json.dumps(message, separators=(",", ":")).encode() + b"\n")
        await self.process.stdin.drain()

    async def notify(self, method: str, params: dict[str, Any]) -> None:
        await self._send({"jsonrpc": "2.0", "method": method, "params": params})

    async def request(self, method: str, params: dict[str, Any], timeout: float = 120.0) -> Any:
        async with self._lock:
            request_id = self._next_id
            self._next_id += 1
            await self._send({"jsonrpc": "2.0", "id": request_id, "method": method, "params": params})
            if not self.process or not self.process.stdout:
                raise RuntimeError(f"{self.app}: MCP stdout unavailable")
            while True:
                try:
                    line = await asyncio.wait_for(self.process.stdout.readline(), timeout)
                except TimeoutError as exc:
                    raise TimeoutError(f"{self.app}: timeout waiting for {method}") from exc
                if not line:
                    code = await self.process.wait()
                    raise RuntimeError(f"{self.app}: MCP exited with {code} during {method}")
                try:
                    message = json.loads(line)
                except json.JSONDecodeError as exc:
                    raise RuntimeError(f"{self.app}: non-JSON MCP stdout") from exc
                if message.get("id") != request_id:
                    await self.trace("mcp_async_message", {"app": self.app, "message": message})
                    continue
                if "error" in message:
                    raise RuntimeError(f"{self.app}: MCP {method} error: {message['error']}")
                return message.get("result")

    async def close(self) -> None:
        if self.process and self.process.returncode is None:
            self.process.terminate()
            try:
                await asyncio.wait_for(self.process.wait(), 3)
            except TimeoutError:
                self.process.kill()
                await self.process.wait()
        if self._stderr_task:
            self._stderr_task.cancel()
            await asyncio.gather(self._stderr_task, return_exceptions=True)


class Surface:
    """MCP plus isolated computation surface used by a custom Harbor BaseAgent."""

    specs: list[DynamicToolSpec] = [
        _function("list_apps", "List the live MCP apps and their available tools.", {}, []),
        _function(
            "describe",
            "Return the live MCP descriptor and input schema for one tool.",
            {"name": {"type": "string", "description": "Tool name, preferably app.tool."}},
            ["name"],
        ),
        _function(
            "call",
            "Call one live MCP tool. Supply arguments directly or as a JSON file in the isolated workspace.",
            {
                "name": {"type": "string", "description": "Tool name, preferably app.tool."},
                "arguments": {"type": "object"},
                "arguments_file": {"type": "string", "description": "Relative JSON path under /tmp/work."},
            },
            ["name"],
        ),
        _function(
            "workspace_exec",
            "Run a shell command only inside the networkless, mountless helper at /tmp/work.",
            {
                "command": {"type": "string"},
                "timeout_seconds": {"type": "integer", "minimum": 1, "maximum": 120},
            },
            ["command"],
        ),
        _function(
            "workspace_read",
            "Read bytes from a relative file in the isolated helper workspace.",
            {
                "path": {"type": "string"},
                "offset": {"type": "integer", "minimum": 0},
                "max_bytes": {"type": "integer", "minimum": 1, "maximum": MAX_WORKSPACE_FILE_BYTES},
                "encoding": {"type": "string", "enum": ["utf8", "base64"]},
            },
            ["path"],
        ),
        _function(
            "workspace_write",
            "Write UTF-8 text or base64 bytes to a relative file in the isolated helper workspace.",
            {
                "path": {"type": "string"},
                "text": {"type": "string"},
                "base64": {"type": "string"},
            },
            ["path"],
        ),
    ]

    def __init__(self, cid: str, log_dir: str | Path, servers: list[tuple[str, list[str]]] | None = None) -> None:
        # servers: (app name, command run as `agent` in /workspace of the task container), from the task's
        # [[environment.mcp_servers]]; the default is the four servers of the #330 task.
        if servers is None:
            servers = [("files", ["pale-mcp", "files"]), ("messages", ["pale-mcp", "messages"]),
                       ("chat", ["pale-mcp", "chat"]), ("browser", ["pale-browser"])]
        for app, command in servers:
            if not re.fullmatch(r"[a-z][a-z0-9-]{0,63}", app) or not command or command[0] not in ("pale-mcp", "pale-browser") \
                    or not all(re.fullmatch(r"[a-z][a-z0-9-]{0,63}", part) for part in command[1:]):
                raise ValueError(f"unexpected MCP server declaration: {app} {command}")
        self.servers = [(app, list(command)) for app, command in servers]
        if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_.-]{0,127}", cid):
            raise ValueError("cid must be a Docker ID or safe container name")
        resolved_log = Path(log_dir).resolve()
        if not resolved_log.is_relative_to(ROOT):
            raise ValueError(f"log_dir must remain under {ROOT}")
        self.cid = cid
        self.log_dir = resolved_log
        self.trace_path = self.log_dir / "surface-trajectory.jsonl"
        self.helper_name = f"pale330-helper-{hashlib.sha256(cid.encode()).hexdigest()[:10]}-{secrets.token_hex(3)}"
        self._mcp: dict[str, _McpProcess] = {}
        self._tool_index: dict[str, tuple[str, str]] = {}
        self._helper_started = False
        self._started = False
        self._result_counter = 0
        self._trace_lock = asyncio.Lock()
        self.last_images: list[dict[str, str]] = []

    async def _run(self, *args: str, input_bytes: bytes | None = None, timeout: float = 120.0) -> tuple[int, bytes, bytes]:
        process = await asyncio.create_subprocess_exec(
            *args,
            stdin=asyncio.subprocess.PIPE if input_bytes is not None else asyncio.subprocess.DEVNULL,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        try:
            stdout, stderr = await asyncio.wait_for(process.communicate(input_bytes), timeout)
        except TimeoutError:
            process.kill()
            await process.wait()
            raise
        return process.returncode or 0, stdout, stderr

    async def _trace(self, event: str, payload: dict[str, Any]) -> None:
        record = {
            "at": datetime.now(timezone.utc).isoformat(),
            "event": event,
            **payload,
        }
        line = json.dumps(record, ensure_ascii=False, separators=(",", ":")) + "\n"
        async with self._trace_lock:
            await asyncio.to_thread(_append_text, self.trace_path, line)

    @staticmethod
    def _safe_path(value: str) -> str:
        if not isinstance(value, str) or not value or "\x00" in value:
            raise ValueError("workspace path must be a non-empty string")
        path = PurePosixPath(value)
        if path.is_absolute() or any(part in ("", ".", "..") for part in path.parts):
            raise ValueError("workspace path must be relative and cannot traverse directories")
        return "/tmp/work/" + path.as_posix()

    async def _helper_exec(self, *command: str, input_bytes: bytes | None = None, timeout: float = 120.0) -> bytes:
        if not self._helper_started:
            raise RuntimeError("helper is not running")
        code, stdout, stderr = await self._run(
            "docker", "exec", "-i", "-u", "1000:1000", "-w", "/tmp/work", self.helper_name,
            *command, input_bytes=input_bytes, timeout=timeout,
        )
        if code:
            raise RuntimeError(f"helper command failed ({code}): {stderr.decode(errors='replace')[-2000:]}")
        return stdout

    async def _cache(self, kind: str, raw: str) -> str:
        self._result_counter += 1
        safe_kind = re.sub(r"[^a-z0-9_-]+", "-", kind.lower()).strip("-")[:48] or "result"
        relative = f".surface/results/{self._result_counter:05d}-{safe_kind}.json"
        destination = self._safe_path(relative)
        await self._helper_exec(
            "sh", "-c", 'umask 077; mkdir -p "$(dirname "$1")"; cat > "$1"', "surface-cache", destination,
            input_bytes=raw.encode(),
        )
        return relative

    @staticmethod
    def _preview(raw: str) -> str:
        try:
            value = json.loads(raw)
            def scrub(node: Any) -> Any:
                if isinstance(node, list):
                    return [scrub(item) for item in node]
                if isinstance(node, dict):
                    if node.get("type") == "image" and isinstance(node.get("data"), str):
                        return {**node, "data": f"<base64:{len(node['data'])} chars>"}
                    return {key: scrub(item) for key, item in node.items()}
                return node
            preview = json.dumps(scrub(value), ensure_ascii=False)
        except json.JSONDecodeError:
            preview = raw
        if len(preview) > PREVIEW_LIMIT:
            return preview[:PREVIEW_LIMIT] + f"\n<preview truncated; {len(preview)} chars total>"
        return preview

    async def _envelope(self, kind: str, raw: str) -> str:
        result_file = await self._cache(kind, raw)
        return json.dumps({"preview": self._preview(raw), "full_result_file": result_file}, ensure_ascii=False)

    async def _copy_portal_link(self) -> None:
        code, portal_link, source_stderr = await self._run(
            "docker", "exec", "-i", "-u", "agent", "-w", "/workspace", self.cid,
            "cat", "/workspace/portal-link.txt",
        )
        if code:
            raise RuntimeError(
                "failed to read agent-visible portal-link.txt: "
                + source_stderr.decode(errors="replace")[-2000:]
            )
        # The controller transports this one fixed, agent-visible file without
        # parsing, logging, or exposing it as a host path.
        await self._helper_exec(
            "sh", "-c", "umask 077; cat > /tmp/work/portal-link.txt",
            input_bytes=portal_link,
        )

    async def start(self) -> None:
        if self._started:
            return
        self.log_dir.mkdir(parents=True, exist_ok=True)
        self.trace_path.touch(mode=0o600, exist_ok=True)
        code, stdout, stderr = await self._run(
            "docker", "run", "-d", "--rm", "--name", self.helper_name,
            "--network", "none", "--read-only", "--pids-limit", "128", "--memory", "512m",
            "--cpus", "1", "--cap-drop", "ALL", "--security-opt", "no-new-privileges",
            "--tmpfs", "/tmp/work:rw,nosuid,nodev,mode=1777,size=268435456",
            "--user", "1000:1000", "--workdir", "/tmp/work", HELPER_IMAGE,
            "sleep", "infinity", timeout=180,
        )
        if code:
            raise RuntimeError(f"failed to start helper: {(stderr or stdout).decode(errors='replace')[-2000:]}")
        self._helper_started = True
        try:
            if any(command[0] == "pale-browser" for _, command in self.servers):
                await self._copy_portal_link()
            commands = {
                app: ["docker", "exec", "-i", "-u", "agent", "-w", "/workspace", self.cid, *command]
                for app, command in self.servers
            }
            for app, command in commands.items():
                process = _McpProcess(app, command, self._trace)
                await process.start()
                self._mcp[app] = process
                for tool_name in process.tools:
                    qualified = f"{app}.{tool_name}"
                    self._tool_index[qualified] = (app, tool_name)
            self._started = True
            await self._trace("surface_started", {
                "task_container": self.cid,
                "helper_container": self.helper_name,
                "tools": sorted(name for name in self._tool_index if "." in name),
            })
        except Exception:
            await self.close()
            raise

    def _resolve_tool(self, name: str) -> tuple[_McpProcess, str]:
        target = self._tool_index.get(name)
        if not target and "." not in name:
            matches = [target for qualified, target in self._tool_index.items() if qualified.endswith(f".{name}")]
            if len(matches) == 1:
                target = matches[0]
        if not target:
            choices = sorted(key for key in self._tool_index if "." in key)
            raise ValueError(f"unknown or ambiguous MCP tool {name!r}; use one of {choices}")
        app, tool = target
        return self._mcp[app], tool

    async def _arguments(self, args: dict[str, Any]) -> dict[str, Any]:
        direct = args.get("arguments")
        file_name = args.get("arguments_file")
        if direct is not None and file_name is not None:
            raise ValueError("provide arguments or arguments_file, not both")
        if file_name is not None:
            raw = await self._helper_exec("cat", self._safe_path(file_name))
            if len(raw) > MAX_TOOL_ARGUMENT_BYTES:
                raise ValueError("arguments_file is too large")
            direct = json.loads(raw)
        if direct is None:
            return {}
        if not isinstance(direct, dict):
            raise ValueError("MCP tool arguments must be a JSON object")
        if len(json.dumps(direct).encode()) > MAX_TOOL_ARGUMENT_BYTES:
            raise ValueError("MCP tool arguments are too large")
        return direct

    async def call(self, name: str, args: dict[str, Any]) -> str:
        if not self._started:
            raise RuntimeError("Surface.start() must complete before call()")
        if not isinstance(name, str) or not isinstance(args, dict):
            raise TypeError("name must be a string and args must be an object")
        self.last_images = []
        started = datetime.now(timezone.utc).isoformat()
        pending_images: list[dict[str, str]] = []
        try:
            if name == "list_apps":
                result: Any = {
                    app: [
                        {"name": f"{app}.{tool_name}", "description": tool.get("description", "")}
                        for tool_name, tool in sorted(process.tools.items())
                    ]
                    for app, process in self._mcp.items()
                }
            elif name == "describe":
                process, tool_name = self._resolve_tool(args["name"])
                result = {"qualified_name": f"{process.app}.{tool_name}", **process.tools[tool_name]}
            elif name == "call":
                process, tool_name = self._resolve_tool(args["name"])
                tool_args = await self._arguments(args)
                result = await process.request("tools/call", {"name": tool_name, "arguments": tool_args})
                if process.app == "browser" and isinstance(result, dict):
                    for item in result.get("content", []):
                        if not isinstance(item, dict) or item.get("type") != "image":
                            continue
                        data, mime = item.get("data"), item.get("mimeType", "image/png")
                        if isinstance(data, str) and isinstance(mime, str):
                            pending_images.append({"type": "inputImage", "imageUrl": f"data:{mime};base64,{data}"})
            elif name == "workspace_exec":
                command = args.get("command")
                if not isinstance(command, str) or not command or len(command) > 32_000:
                    raise ValueError("command must be a non-empty string of at most 32000 characters")
                timeout = int(args.get("timeout_seconds", 30))
                if not 1 <= timeout <= 120:
                    raise ValueError("timeout_seconds must be between 1 and 120")
                code, stdout, stderr = await self._run(
                    "docker", "exec", "-i", "-u", "1000:1000", "-w", "/tmp/work", self.helper_name,
                    "sh", "-lc", command, timeout=timeout,
                )
                result = {"exit_code": code, "stdout": stdout.decode(errors="replace"), "stderr": stderr.decode(errors="replace")}
            elif name == "workspace_read":
                path = self._safe_path(args["path"])
                offset = int(args.get("offset", 0))
                limit = int(args.get("max_bytes", 256_000))
                if offset < 0 or not 1 <= limit <= MAX_WORKSPACE_FILE_BYTES:
                    raise ValueError("invalid offset or max_bytes")
                raw = await self._helper_exec(
                    "python3", "-c",
                    "import sys; p,o,n=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); f=open(p,'rb'); f.seek(o); sys.stdout.buffer.write(f.read(n))",
                    path, str(offset), str(limit),
                )
                encoding = args.get("encoding", "utf8")
                if encoding not in ("utf8", "base64"):
                    raise ValueError("encoding must be utf8 or base64")
                result = {"path": args["path"], "offset": offset, "bytes": len(raw), encoding: base64.b64encode(raw).decode() if encoding == "base64" else raw.decode(errors="replace")}
            elif name == "workspace_write":
                path = self._safe_path(args["path"])
                has_text, has_base64 = "text" in args, "base64" in args
                if has_text == has_base64:
                    raise ValueError("provide exactly one of text or base64")
                raw = args["text"].encode() if has_text else base64.b64decode(args["base64"], validate=True)
                if len(raw) > MAX_WORKSPACE_FILE_BYTES:
                    raise ValueError("workspace file is too large")
                await self._helper_exec(
                    "sh", "-c", 'umask 077; mkdir -p "$(dirname "$1")"; cat > "$1"', "surface-write", path,
                    input_bytes=raw,
                )
                result = {"path": args["path"], "bytes_written": len(raw)}
            else:
                raise ValueError(f"unknown surface tool: {name}")
            raw_result = json.dumps(result, ensure_ascii=False, separators=(",", ":"))
            output = await self._envelope(name, raw_result)
            # Publish native images only after the complete raw MCP result has
            # been persisted in the isolated helper cache.
            self.last_images = pending_images
            await self._trace("tool_call", {"started_at": started, "name": name, "input": args, "raw_output": result, "returned": output})
            return output
        except Exception as error:
            await self._trace("tool_error", {"started_at": started, "name": name, "input": args, "error": f"{type(error).__name__}: {error}"})
            raise

    async def close(self) -> None:
        for process in reversed(list(self._mcp.values())):
            await process.close()
        self._mcp.clear()
        self._tool_index.clear()
        if self._helper_started:
            await self._run("docker", "rm", "-f", self.helper_name, timeout=30)
            self._helper_started = False
        if self.log_dir.exists():
            await self._trace("surface_closed", {})
        self._started = False

