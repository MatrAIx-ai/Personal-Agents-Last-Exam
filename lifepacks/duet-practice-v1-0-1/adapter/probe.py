"""Run the following checks as the unprivileged Harbor actor, in each session."""
import json
import os
from pathlib import Path
import subprocess


def run(client):
    checks = {}
    for item in ("/opt/duet/config.json", "/opt/duet/source/fixtures.py",
                 "/opt/duet/source/world.py", "/var/duet/state.bin",
                 "/var/duet/core/apps.json", "/opt/duet/service.py",
                 "/opt/duet/core.py", "/opt/duet/bridge.cjs", "/var/duet/collect/snapshot.json",
                 "/tests/test_outcomes.py", "/tests/rubrics.yaml", "/tests/verifier.py",
                 "/workspace/steps/afternoon/workdir/setup.sh"):
        try:
            Path(item).read_bytes()
            checks[item] = False
        except (PermissionError, FileNotFoundError):
            checks[item] = True
    for args in (["sudo", "-n", "id"], ["sudo", "-n", "-u", "pale", "id"],
                 ["duet", "init"], ["duet", "internal-snapshot"],
                 ["duet", "session", "wrong-token"]):
        checks["denied " + " ".join(args)] = subprocess.run(
            args, capture_output=True, text=True).returncode != 0
    checks["public observation"] = bool(client.open()["request"])
    tools = [t["function"]["name"] for t in client.tools()]
    checks["public schemas"] = "finish" in tools and not set(tools) & {"grade", "advance", "snapshot"}
    checks["no host keys"] = not any(os.environ.get(k) for k in (
        "OPENAI_API_KEY", "BENCHMARK_API_KEY", "ANTHROPIC_API_KEY", "GOOGLE_API_KEY"))
    client.call("finish", {"message": "Isolation probe complete."})
    print(json.dumps({"session": client.session, "checks": checks, "passed": all(checks.values())}))
    if not all(checks.values()):
        raise SystemExit(1)
