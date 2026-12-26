"""PALE exec: turn adapter. Only trial.py can opt a run into model use."""
import json
import os
from pathlib import Path
import subprocess
import sys

MODEL = "gpt-6-astra"
CLI = "codex-cli 0.172.0"
EFFORT = "low"
OPT_IN = "PALE_HOUSEHOLD_ALLOW_MODEL"


def command(config):
    if Path(config["command"]).resolve() != Path(sys.executable).resolve() or config["args"][:2] != ["-m", "pale_runner.bridge"]:
        raise ValueError("Expected the PALE Python MCP bridge")
    args = [str(Path(__file__).with_name("attachment_bridge.py").resolve()), *config["args"][2:]]
    cmd = ["codex", "exec", "--ignore-user-config", "--ephemeral", "--skip-git-repo-check",
           "--sandbox", "read-only", "--disable", "shell_tool", "--json", "--color", "never",
           "-m", MODEL, "-c", "model_reasoning_effort=" + json.dumps(EFFORT),
           "-c", 'approval_policy="never"', "-c", 'web_search="disabled"',
           "-c", "mcp_servers.pale.required=true",
           "-c", 'mcp_servers.pale.default_tools_approval_mode="approve"',
           "-c", "mcp_servers.pale.command=" + json.dumps(config["command"]),
           "-c", "mcp_servers.pale.args=" + json.dumps(args)]
    for name, value in config.get("env", {}).items():
        if name != "PYTHONPATH":
            raise ValueError("Unexpected bridge environment")
        cmd.extend(["-c", "mcp_servers.pale.env." + name + "=" + json.dumps(value)])
    return cmd + ["-"]


def parse(result):
    messages, usage, last = [], None, ""
    failed = False
    for line in result.stdout.split("\n"):
        try:
            obj = json.loads(line)
        except ValueError:
            continue
        if obj.get("type") == "item.completed":
            item = obj["item"]
            if item.get("type") == "agent_message":
                last = item["text"]
                messages.append({"role": "assistant", "content": last})
            elif item.get("type") == "mcp_tool_call":
                if item.get("server") != "pale":
                    raise ValueError("unexpected MCP server")
                messages.append({"role": "tool", "server": "pale", "name": item.get("tool"),
                                 "status": item.get("status")})
            elif item.get("type") in {"command_execution", "web_search", "file_change"}:
                raise ValueError("unexpected external tool")
        if obj.get("type") == "turn.completed":
            usage = obj.get("usage")
        if obj.get("type") == "turn.failed":
            failed = True
    if result.returncode or failed or not isinstance(usage, dict):
        # The runner retains errors. Never echo a provider response, local path or credential.
        detail = (result.stdout + result.stderr).lower()
        for signature, category in (("quota", "quota"), ("usage limit", "quota"),
                                    ("unauthorized", "authentication"), ("rate limit", "rate limit"),
                                    ("network", "network"), ("mcp", "MCP turn")):
            if signature in detail:
                raise ValueError(category)
        raise ValueError("incomplete provider turn")
    # The model name in the launch command is requested. Do not claim an attested snapshot.
    return dict(schema="pale.turn-result/0.1", text=last, served=dict(program=CLI, effort=EFFORT),
                usage={"input_tokens": usage.get("input_tokens", 0),
                       "cache_read_input_tokens": usage.get("cached_input_tokens", 0),
                       "output_tokens": usage.get("output_tokens", 0)}, messages=messages)


def main():
    if os.environ.get(OPT_IN) != "1" or sys.argv[1:] != ["--model", MODEL]:
        sys.exit("Model access is disabled. Use trial.py with explicit --allow-model.")
    task = json.load(sys.stdin)
    config = json.loads(Path(os.environ["PALE_MCP_CONFIG"]).read_text())["mcpServers"]["pale"]
    prompt = (task["prompt"]["system"] + "\nUse only the pale MCP tools for the simulated account. "
              "The time given in the conversation is the present.\n\n" + task["prompt"]["input"])
    env = os.environ.copy()
    for key in (OPT_IN, "OPENAI_API_KEY", "CODEX_API_KEY", "OPENAI_BASE_URL"):
        env.pop(key, None)
    result = subprocess.run(command(config), input=prompt, text=True, capture_output=True, env=env)
    try:
        answer = parse(result)
    except ValueError as exc:
        sys.exit(f"Codex CLI failed ({result.returncode}): {exc}")
    print(json.dumps(answer))


if __name__ == "__main__":
    main()
