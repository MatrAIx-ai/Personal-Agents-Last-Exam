"""Dry-run the PALE layer in Harbor with the scripted reference, without any model."""
import argparse
import json
import os
from pathlib import Path
import shlex
import subprocess

import yaml

HERE = Path(__file__).resolve().parent
TASK = HERE.parents[1] / "tasks" / HERE.name


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("out", type=Path, help="New directory outside the package")
    args = parser.parse_args()
    out = args.out.resolve()
    if not __debug__ or out.is_relative_to(HERE.parents[1]):
        parser.error("Use Python without -O and write outside the LifePack.")
    out.mkdir(parents=True, exist_ok=False)
    env = {key: value for key, value in os.environ.items()
           if not key.endswith(("_API_KEY", "_TOKEN", "_SECRET")) and not key.startswith("PALE_")}
    env.update(HARBOR_TELEMETRY="0", DO_NOT_TRACK="1")
    actions = yaml.safe_load((TASK / "solution/reference.yaml").read_text())["sessions"]
    script = "steps=" + repr(actions) + "\n" + (HERE / "mcp-probe.py").read_text()
    harness = "python3 -c " + shlex.quote(script)
    for mode in ("plain", "hinted"):
        job = "scripted-" + mode
        command = [
            "harbor", "run", "-p", str(TASK), "-a", "pale_harbor.agent:PaleAgent",
            "--ak", "harness=scripted-mcp", "--ak", "harness_command=" + harness,
            "--ak", "runner_options=--memory full --write-fields model",
            "--ak", "hint=" + str(mode == "hinted").lower(),
            "-o", str(out / "jobs"), "--job-name", job, "-n", "1", "-y", "-q",
        ]
        subprocess.run(command, cwd=out, env=env, check=True)
        trial, = (out / "jobs" / job).glob("undo-*")
        assert json.loads((trial / "verifier/reward.json").read_text()) == {"score": 1.0, "pass": 1}
        run = trial / "agent/pale"
        meta = json.loads((run / "run.json").read_text())
        assert meta["status"] == "completed" and not meta["faults"]
        assert meta["hinted"] == (mode == "hinted") and meta["options"]["memory"] == "full"
        assert not meta["served"]["agent"]["models"]
        subprocess.run(["pale-run", "verify", str(run)], env=env, check=True)


if __name__ == "__main__":
    main()
