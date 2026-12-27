#!/usr/bin/env python3
"""PALE per-turn harness. Codex CLI stdio, ChatGPT authentication, PALE MCP only."""
import argparse
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tomllib

MODEL = "gpt-6.2-astra"
EFFORT = "medium"
VERSION = "0.1.0"
FEATURES = ("apps", "plugins", "hooks", "computer_use", "shell_tool", "unified_exec",
            "view_image", "image_generation", "multi_agent", "multi_agent_v2", "memories",
            "model_catalog_in_context", "web_search_indexed_default")


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def rpc_send(proc, message):
    proc.stdin.write(json.dumps(message, ensure_ascii=False) + "\n")
    proc.stdin.flush()


def rpc_read(proc):
    data = proc.stdout.readline()
    require(data != "", "stdio server ended unexpectedly")
    return json.loads(data)


def stop(proc):
    if not proc:
        return
    proc.stdin.close()
    try:
        proc.wait(timeout=4)
    except subprocess.TimeoutExpired:
        proc.terminate()
        proc.wait(timeout=5)


class Bridge:
    """Speak JSON-RPC to the runner's own MCP bridge, including its mutation checks."""
    def __init__(self, turn):
        server = json.loads(Path(os.environ["PALE_MCP_CONFIG"]).read_text())["mcpServers"]
        require(set(server) == {"pale"}, "expected an isolated PALE server")
        entry = server["pale"]
        self.proc = subprocess.Popen([entry["command"], *entry.get("args", [])],
                                     env={**os.environ, **entry.get("env", {})},
                                     stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
        self.seq = 0
        self.request("initialize", {"protocolVersion": "2025-06-18", "capabilities": {},
                                    "clientInfo": {"name": "pale-codex", "version": VERSION}})
        rpc_send(self.proc, {"jsonrpc": "2.0", "method": "notifications/initialized"})
        self.tools = self.request("tools/list", {})["tools"]
        self.names = {t["name"] for t in self.tools}
        require(self.names == {t["name"] for t in turn["tools"]}, "MCP inventory mismatch")

    def request(self, method, params):
        self.seq += 1
        rpc_send(self.proc, {"jsonrpc": "2.0", "id": self.seq, "method": method, "params": params})
        response = rpc_read(self.proc)
        require(response.get("id") == self.seq and "result" in response, "MCP error in " + method)
        return response["result"]

    def call(self, name, arguments):
        require(name in self.names, "unexpected tool")
        result = self.request("tools/call", {"name": name, "arguments": arguments})
        return {"success": not result.get("isError", False),
                "contentItems": [{"type": "inputText", "text": x["text"]} for x in result["content"]]}


def environment():
    return {k: os.environ[k] for k in ("PATH", "HOME", "USER", "LOGNAME", "TMPDIR", "LANG", "CODEX_HOME")
            if os.environ.get(k)}


def cli_args(binary, env):
    status = subprocess.run([binary, "login", "status"], env=env, text=True, capture_output=True)
    require(status.returncode == 0 and "using ChatGPT" in (status.stdout + status.stderr),
            "Codex CLI needs a ChatGPT login")
    config = Path(env.get("CODEX_HOME", str(Path.home() / ".codex"))) / "config.toml"
    inventory = tomllib.loads(config.read_text()).get("mcp_servers", {}) if config.exists() else {}
    cmd = [binary, "app-server", "--listen", "stdio://"]
    for flag in FEATURES:
        cmd += ["--disable", flag]
    for name in inventory:
        require(re.fullmatch("[A-Za-z0-9_-]+", name), "unsupported MCP configuration name")
        cmd += ["-c", "mcp_servers." + name + ".enabled=false"]
    for opt in ['web_search="disabled"', 'model_provider="openai"', 'project_doc_max_bytes=0',
                'model_reasoning_effort="medium"', 'analytics.enabled=false']:
        cmd += ["-c", opt]
    return cmd


class Session:
    def __init__(self, bridge):
        self.bridge = bridge
        self.events = []
        self.final = ""
        self.total = {}
        self.seen_model = None
        self.seq = 0
        env = environment()
        binary = shutil.which("codex")
        self.client = subprocess.check_output([binary, "--version"], env=env, text=True).strip()
        self.proc = subprocess.Popen(cli_args(binary, env), env=env, stdin=subprocess.PIPE,
                                     stdout=subprocess.PIPE, stderr=None if os.getenv("PILOT_PREFLIGHT") else subprocess.DEVNULL, text=True)
        self.thread = None

    def request(self, method, params):
        self.seq += 1
        rpc_send(self.proc, {"id": self.seq, "method": method, "params": params})
        while True:
            obj = rpc_read(self.proc)
            if "method" in obj:
                self.event(obj)
            elif obj.get("id") == self.seq:
                if "error" in obj:
                    raise RuntimeError(method + ": " + str(obj["error"].get("message"))[:240])
                return obj["result"]

    def event(self, obj):
        method = obj["method"]
        p = obj.get("params") or {}
        if "id" in obj:
            require(method == "item/tool/call" and p["threadId"] == self.thread, "unexpected RPC " + method)
            reply = self.bridge.call(p["tool"], p["arguments"])
            rpc_send(self.proc, {"id": obj["id"], "result": reply})
            self.events.append({"role": "tool", "tool": p["tool"], "success": reply["success"]})
        elif method == "model/rerouted":
            raise RuntimeError("model rerouted to " + str(p.get("toModel")))
        elif method == "thread/tokenUsage/updated":
            self.total = p["tokenUsage"]["total"]
        elif method == "item/completed":
            item = p["item"]
            kind = item["type"]
            if kind == "agentMessage":
                self.events.append({"role": "assistant", "phase": item.get("phase"), "content": item["text"]})
                if item.get("phase") in (None, "final_answer"):
                    self.final = item["text"]
            elif kind not in {"userMessage", "reasoning", "dynamicToolCall", "plan", "contextCompaction"}:
                raise RuntimeError("non-PALE item " + kind)
        elif method == "error" and not p.get("willRetry"):
            raise RuntimeError(str(p.get("error", {}).get("message"))[:300])
        elif method == "turn/completed":
            require(p["turn"]["status"] == "completed", "Codex ended without completing the turn")
            return True
        return False

    def execute(self, turn):
        self.request("initialize", {"clientInfo":{"name":"pale_codex_pilot", "version":VERSION},
                                    "capabilities":{"experimentalApi":True}})
        rpc_send(self.proc, {"method":"initialized"})
        auth = self.request("account/read", {"refreshToken":False})
        require((auth.get("account") or {}).get("type") == "chatgpt", "expected ChatGPT authentication")
        tools = [{"type": "function", "name": t["name"], "description": t["description"],
                  "inputSchema": t["inputSchema"], "deferLoading": False} for t in self.bridge.tools]
        cfg = self.request("thread/start", {
            "cwd": os.getcwd(), "ephemeral": True, "sandbox": "read-only", "approvalPolicy": "never",
            "modelProvider": "openai", "model": MODEL, "allowProviderModelFallback": False,
            "baseInstructions": turn["prompt"]["system"],
            "developerInstructions": "Use only the supplied personal assistant tools. The simulated conversation supplies the current time. Return only your message for the user, or no text if there is nothing further to say.",
            "dynamicTools": tools})
        self.thread = cfg["thread"]["id"]
        self.seen_model = cfg["model"]
        require(self.seen_model == MODEL and cfg["modelProvider"] == "openai", "wrong model or provider")
        require(cfg.get("reasoningEffort") in (None, EFFORT), "effort mismatch")
        inventory = self.request("mcpServerStatus/list", {"threadId":self.thread})["data"]
        require(not any(s.get("tools") or s.get("resources") for s in inventory), "another MCP server is active")
        if os.environ.get("PILOT_PREFLIGHT") == "config":
            print(json.dumps({"auth":"ChatGPT","model":self.seen_model,"effort":cfg.get("reasoningEffort"),
                              "tool_count":len(tools),"other_servers":[(s.get("name"),len(s.get("tools",{})),len(s.get("resources",[]))) for s in inventory]}))
            return
        self.request("turn/start", {"threadId": self.thread, "model": MODEL, "effort": EFFORT,
                                    "input": [{"type":"text","text":turn["prompt"]["input"]}]})
        while not self.event(rpc_read(self.proc)):
            pass
        require(self.total and self.total["inputTokens"] > 0, "missing CLI token usage")
        cached = self.total.get("cachedInputTokens", 0)
        usage = {"input_tokens": self.total["inputTokens"] - cached,
                 "cache_read_input_tokens": cached, "output_tokens": self.total["outputTokens"]}
        if "cacheWriteInputTokens" in self.total:
            usage["cache_creation_input_tokens"] = self.total["cacheWriteInputTokens"]
        self.events.append({"role":"usage", "cli_totals":self.total, "thread_model":self.seen_model})
        result = {"schema":"pale.turn-result/0.1", "text":self.final, "messages":self.events,
                  "served":{"models":[self.seen_model], "program":self.client + " / pale-codex " + VERSION,
                            "effort":EFFORT, "also_used":[]}, "usage":usage}
        print(json.dumps(result, ensure_ascii=False))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", choices=[MODEL], required=True)
    parser.parse_args()
    turn = json.load(sys.stdin)
    require(turn["schema"] == "pale.turn/0.1", "bad turn")
    bridge = Bridge(turn)
    try:
        agent = Session(bridge)
        try:
            agent.execute(turn)
        finally:
            stop(agent.proc)
    finally:
        stop(bridge.proc)


if __name__ == "__main__":
    main()
