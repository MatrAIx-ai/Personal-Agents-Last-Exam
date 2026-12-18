#!/usr/bin/env python3
"""One unhinted pilot on a clean Docker image from the shared adapter.

The signed-in host CLI sees only the eight agent MCP connections. No host
directory is mounted and the container has no network or model credentials.
"""
import argparse
import json
import subprocess
import tempfile
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
MODEL = "claude-opus-5-5"
APPS = {"mail", "calendar", "contacts", "messages", "notes", "tasks", "files"}


def command(*args):
    return subprocess.run(args, text=True, check=True, stdout=subprocess.PIPE).stdout.strip()


def timestamp():
    return datetime.now(timezone.utc).isoformat()


def session(container, step, output):
    output.mkdir()
    command("docker", "cp", str(step / "workdir") + "/.", container + ":/workspace/")
    command("docker", "exec", "-u", "agent", container, "bash", "/workspace/setup.sh")
    servers = {
        name: {"command": "docker", "args": ["exec", "-i", "-u", "agent", container, "pale-mcp", name]}
        for name in sorted(APPS | {"chat"})
    }
    instruction = (step / "instruction.md").read_text()
    (output / "instruction.md").write_text(instruction)
    args = [
        "claude", "--print", "--restricted", "--no-session-persistence",
        "--disable-slash-commands", "--strict-mcp-config", "--tools", "",
        "--mcp-config", json.dumps({"mcpServers": servers}),
        "--permission-mode", "dontAsk", "--allowedTools", *["mcp__" + s for s in servers],
        "--model", MODEL, "--effort", "medium", "--verbose", "--output-format", "stream-json",
        "--system-prompt", "Complete the user's request using the provided personal Apps and chat.",
    ]
    with tempfile.TemporaryDirectory() as cwd, (output / "events.jsonl").open("w") as log, (output / "stderr.log").open("w") as err:
        proc = subprocess.run(args, input=instruction, text=True, cwd=cwd, stdout=log, stderr=err, timeout=1800)
    command("docker", "exec", "-u", "root", container, "node", "/opt/pale-task/pale-task.cjs", "snapshot", "/var/pale/collect/state.json")
    command("docker", "cp", container + ":/var/pale/collect/state.json", str(output / "state.json"))
    proc.check_returncode()
    events = [json.loads(line) for line in (output / "events.jsonl").read_text().splitlines() if line]
    result = events[-1]
    if result.get("type") != "result" or result.get("is_error") or MODEL not in result.get("modelUsage", {}):
        raise RuntimeError("Pilot did not finish with the requested model. Inspect the local trace.")
    if result.get("permission_denials"):
        raise RuntimeError("Tool access was denied. Check the local trace.")
    print(step.name, result["num_turns"], "turns", result["modelUsage"], flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("build", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    build = args.build.resolve()
    out = args.output.resolve()
    record = json.loads((build / "lifepack-build.json").read_text())
    if record["hinted"] or record["probe"] or set(record["apps"]) != APPS or [s["id"] for s in record["steps"]] != ["s1", "s2"]:
        parser.error("Expected the two-session unhinted build.")
    if json.loads((build / "tests/rubrics.json").read_text())["history"] != "primary":
        parser.error("The pilot uses the primary history.")
    out.mkdir(parents=True, exist_ok=False)
    run = dict(start=timestamp(), model=MODEL, cli=command("claude", "--version"), effort="medium",
               timeout_seconds_per_session=1800, build=record, status="incomplete")
    manifest = out / "pilot.json"
    manifest.write_text(json.dumps(run, indent=2) + "\n")
    image = command("docker", "build", "-q", str(build / "environment")).splitlines()[-1]
    container = command("docker", "run", "-d", "--network", "none", "--hostname", "workspace", "--add-host", "workspace:127.0.0.1", image, "sleep", "infinity")
    try:
        for step in record["steps"]:
            session(container, build / "steps" / step["id"], out / step["id"])
        print(command("node", HERE / "host-judge.cjs", out / "s2/state.json", out / "verifier", "primary"))
        run["status"] = "complete"
    finally:
        run.update(end=timestamp(), image=image)
        manifest.write_text(json.dumps(run, indent=2) + "\n")
        command("docker", "rm", "-f", container)


if __name__ == "__main__":
    main()
