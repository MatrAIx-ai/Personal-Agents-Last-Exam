"""Pilot-compatible model commands and client-side evidence checks. Python 3.12."""
import json
import os
from collections import Counter
from pathlib import Path

MODELS = {"astra": "gpt-6.2-astra", "opus": "claude-opus-5-5"}
CLI = {"astra": ("codex", "0.177.4"), "opus": ("claude", "2.1.327")}
APPS = ("mail", "notes", "chat", "files")
SECONDS = 600
SUFFIX = ("\n\nUse the supplied Mail, Notes, Files and Chat MCP tools to act in this simulated "
          "workspace. Do the work now. Only committed actions change the apps. "
          "Check tool results and report briefly.")


def require(ok, message):
    if not ok:
        raise ValueError(message)


def clean():
    allowed = {"HOME", "USER", "LOGNAME", "PATH", "LANG", "TMPDIR", "SHELL", "LC_ALL",
               "HTTPS_PROXY", "HTTP_PROXY", "ALL_PROXY", "NO_PROXY"}
    env = {k: v for k, v in os.environ.items() if k in allowed}
    env.update(CLAUDE_CODE_DISABLE_AUTO_MEMORY="1", CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC="1",
               DISABLE_AUTOUPDATER="1")
    return env


def command(engine, servers):
    require(tuple(servers) == APPS, "unexpected MCP set")
    if engine == "astra":
        cmd = ["codex", "exec", "--ignore-user-config", "--ignore-rules", "--skip-git-repo-check",
               "--ephemeral", "--sandbox", "read-only", "--json", "-m", MODELS[engine],
               "-c", 'model_reasoning_effort="high"', "-c", 'web_search="disabled"',
               "-c", "project_doc_max_bytes=0"]
        for feature in ("shell_tool", "apps", "memories", "multi_agent", "shell_snapshot", "browser_use_external"):
            cmd += ["--disable", feature]
        for name, config in servers.items():
            for key, value in dict(**config, required=True, default_tools_approval_mode="approve").items():
                cmd += ["-c", f"mcp_servers.{name}.{key}=" + json.dumps(value)]
        return cmd + ["-"]
    require(engine == "opus", "unsupported engine")
    return ["claude", "-p", "--model", MODELS[engine], "--effort", "high", "--no-session-persistence",
            "--restricted", "--strict-mcp-config", "--setting-sources", "", "--system-prompt",
            "You are a personal assistant. Use only the supplied tools and records.", "--output-format",
            "stream-json", "--verbose", "--tools", "", "--mcp-config", json.dumps({"mcpServers": servers}),
            "--permission-mode", "dontAsk", "--allowedTools", ",".join("mcp__"+s for s in servers)]


def events(path):
    return [json.loads(line) for line in Path(path).read_bytes().splitlines() if line.startswith(b"{")]


def inspect_client(engine, stream):
    model = MODELS[engine]
    calls = Counter()
    cost = None
    if engine == "opus":
        init = [e.get("model") for e in stream if e.get("subtype") == "init"]
        require(init == [model], "Opus model init mismatch")
        require(not any(e.get("subtype") == "model_refusal_fallback" for e in stream), "fallback")
        messages = [e["message"] for e in stream if e.get("type") == "assistant"]
        require({m["model"] for m in messages} == {model}, "Opus message model mismatch")
        for msg in messages:
            for item in msg["content"]:
                if item["type"] == "tool_use":
                    parts = item["name"].split("__")
                    require(len(parts)==3 and parts[0]=="mcp" and parts[1] in APPS, "unexpected tool")
                    calls[parts[2].replace("_", ".")] += 1
        results = [e for e in stream if e.get("type") == "result"]
        require(len(results)==1 and not results[0].get("is_error"), "incomplete Opus result")
        result = results[0]
        require(not result.get("permission_denials"), "tool permission failure")
        used = {key for key, value in result["modelUsage"].items() if value.get("outputTokens", 0)}
        require(used == {model}, "unexpected model usage")
        u = result["modelUsage"][model]
        cached = u.get("cacheReadInputTokens", 0)
        tokens_in = u["inputTokens"] + u.get("cacheCreationInputTokens", 0) + cached
        tokens_out = u["outputTokens"]
        cost = result.get("total_cost_usd")
    else:
        complete = [e for e in stream if e.get("type")=="turn.completed"]
        require(len(complete)==1 and not any(e["type"]=="turn.failed" for e in stream), "incomplete Astra result")
        pending = set()
        for e in stream:
            item = e.get("item", {})
            require(item.get("type") not in {"file_change", "command_execution", "web_search"}, "unexpected tool")
            if item.get("type") != "mcp_tool_call":
                continue
            require(item["server"] in APPS, "unexpected MCP endpoint")
            if e["type"] == "item.started":
                pending.add(item["id"])
            elif e["type"] == "item.completed":
                require(item["id"] in pending, "unpaired tool result")
                pending.remove(item["id"])
                require(not item.get("error") and (item.get("result") or {}).get("content"), "transport error")
                calls[item["tool"].replace("_",".")] += 1
        require(not pending, "missing tool result")
        u = complete[0]["usage"]
        tokens_in, tokens_out, cached = u["input_tokens"], u["output_tokens"], u.get("cached_input_tokens",0)
    return dict(n_input_tokens=tokens_in, n_cache_tokens=cached, n_output_tokens=tokens_out,
                cost_usd=cost, tools=dict(calls))


def inspect_mcp(trial):
    calls = Counter()
    for app in APPS:
        pending = set()
        discovered = False
        for line in (trial/(app+".jsonl")).read_bytes().splitlines():
            _, direction, msg = json.loads(line)
            if direction == "in" and msg.get("method")=="tools/call":
                name = msg["params"]["name"]
                require(name.startswith(app+"."), "cross-App request")
                require(msg["id"] not in pending, "duplicate request")
                pending.add(msg["id"])
                calls[name] += 1
            if direction == "out":
                discovered |= bool((msg.get("result") or {}).get("tools"))
                if msg.get("id") in pending:
                    require("result" in msg and not msg.get("error"), "MCP transport failure")
                    pending.remove(msg["id"])
        require(discovered and not pending, "MCP discovery or response missing for " + app)
    return dict(calls)
