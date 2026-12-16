"""Freeze the selected PALE model and run independent Harbor sessions."""

import argparse
import fcntl
import hashlib
import json
import os
from datetime import datetime, timezone
from importlib.metadata import version
from pathlib import Path
import shutil
import subprocess
import sys

HERE = Path(__file__).resolve().parent
PACKAGE = HERE.parent
TASK = "blind-review-packet"
SOURCE = PACKAGE / "tasks" / TASK
MODEL = "gpt-6.2-astra"
MODEL_ROUTE = "https://chunfengapi.com/v1"
ROSTER = "https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/a53babc328865678d04ca6d971ae7e4e0a3273ca/README.md#evaluation-models"
BUDGET = {"max_turns": 64, "max_output_tokens": 8192, "wall_seconds_per_session": 900}
VERSIONS = {"harbor": "0.27.0", "litellm": "1.111.0"}
PHASES = ("morning", "after-meeting")


def read(path):
    return json.loads(path.read_bytes())


def write(path, data):
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
    temporary.replace(path)


def hash_file(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def task_hashes(root):
    return {p.relative_to(root).as_posix(): hash_file(p) for p in sorted(root.rglob("*"))
            if p.is_file() and "__pycache__" not in p.parts}


def protocol():
    tools = ("packet_agent.py", "gateway_transport.py", "prepare.cjs", "study.py")
    return {"model": MODEL, "gateway": MODEL_ROUTE, "roster_date": "2026-12-01", "roster": ROSTER,
            "task_files": task_hashes(SOURCE), "tool_files": {n: hash_file(HERE / n) for n in tools},
            "budget": BUDGET, "versions": VERSIONS, "completion_options": {}, "seed": None,
            "reasoning": "Provider default", "hint": (SOURCE / "tests/hints.md").read_text().strip(),
            "injection": "Append the documented hint once to the opening user message of each hinted session.",
            "fresh_state": "New Harbor trial and reset App state for every run. Only the current trial's visible dialogue carries over between sessions."}


def plan(root, old_digest):
    target = root / "freeze.json"
    if target.exists():
        raise ValueError("This directory already holds a frozen study.")
    if old_digest and (len(old_digest) != 64 or any(c not in "0123456789abcdef" for c in old_digest)):
        raise ValueError("Supply the SHA-256 of the archived unhinted verifier evidence.")
    data = protocol()
    prepared = {}
    for arm, flags in (("primary", []), ("alternate", ["--alternate"]), ("hinted", ["--hinted"])):
        task = root / arm / TASK
        subprocess.run(["node", str(HERE / "prepare.cjs"), str(task), *flags], check=True, stdout=subprocess.DEVNULL)
        prepared[arm] = task_hashes(task)
    data.update(created_utc=datetime.now(timezone.utc).isoformat(), prepared=prepared,
                previous_unhinted_evidence_sha256=old_digest,
                new_arms=["hinted"] if old_digest else ["primary", "hinted"],
                attempt_policy="One independent run per new arm. Preserve every attempt. An infrastructure interruption may receive one fresh retry.")
    write(target, data)
    print("Frozen inputs:", target)


def outcome(job):
    trials = list(job.glob("*/result.json"))
    if len(trials) != 1:
        return "incomplete"
    result = read(trials[0])
    exceptions = [result.get("exception_info"), *(s.get("exception_info") for s in result.get("step_results", []))]
    if any(exceptions):
        return "interrupted"
    score = trials[0].parent / "steps/after-meeting/verifier/score.json"
    steps = [s["step_name"] for s in result.get("step_results", [])]
    if score.exists() and result.get("reward_valid") and steps == list(PHASES):
        return "scored"
    return "incomplete"


def run(root, arm, attempt):
    data = read(root / "freeze.json")
    if any(data[k] != value for k, value in protocol().items()):
        raise ValueError("The task, adapter or model configuration changed after the freeze.")
    if arm not in data["new_arms"]:
        raise ValueError("This arm is supplied by the archived run in this study.")
    task = root / arm / TASK
    if task_hashes(task) != data["prepared"][arm]:
        raise ValueError("The prepared scenario no longer matches its freeze.")
    for name, expected in VERSIONS.items():
        if version(name) != expected:
            raise ValueError(f"Install {name}=={expected} to reproduce this study.")
    name = f"{arm}-{attempt:02d}"
    job = root / "jobs" / name
    config_file = root / (name + ".json")
    if job.exists() or config_file.exists():
        raise ValueError("This attempt already exists.")
    if attempt == 2 and outcome(root / "jobs" / (arm + "-01")) != "interrupted":
        raise ValueError("A second attempt requires a recorded infrastructure interruption.")
    if os.environ.get("OPENAI_API_BASE", "").rstrip("/") != MODEL_ROUTE or not os.environ.get("OPENAI_API_KEY"):
        raise ValueError("Configure the selected model's API base and key on the host.")
    cfg = {"job_name": name, "jobs_dir": str(root / "jobs"), "n_attempts": 1,
           "tasks": [{"path": str(task)}], "environment": {"type": "docker"},
           "agents": [{"import_path": "packet_agent:PacketAgent", "model_name": "openai/" + MODEL,
                       "kwargs": {"max_turns": BUDGET["max_turns"], "max_output_tokens": BUDGET["max_output_tokens"],
                                  "completion_options": data["completion_options"]}}]}
    harbor = shutil.which("harbor", path=str(Path(sys.executable).parent)) or shutil.which("harbor")
    if not harbor:
        raise ValueError("Harbor is missing from this Python environment.")
    write(config_file, cfg)
    env = dict(os.environ, PYTHONPATH=str(HERE), PYTHONDONTWRITEBYTECODE="1", OPENAI_BASE_URL=MODEL_ROUTE,
               LITELLM_LOCAL_MODEL_COST_MAP="True", LITELLM_TELEMETRY="False", NO_COLOR="1")
    with (root / (name + ".log")).open("xb") as log:
        process = subprocess.run([harbor, "run", "--config", str(config_file)], stdout=log,
                                 stderr=subprocess.STDOUT, env=env)
    status = outcome(job)
    print(name, status, "Harbor exit", process.returncode)
    if status != "scored":
        raise SystemExit(2)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    freeze = sub.add_parser("plan")
    freeze.add_argument("directory", type=Path)
    freeze.add_argument("--previous-unhinted-evidence-sha256")
    launch = sub.add_parser("run")
    launch.add_argument("directory", type=Path)
    launch.add_argument("arm", choices=("primary", "hinted"))
    launch.add_argument("--attempt", type=int, choices=(1, 2), default=1)
    args = parser.parse_args()
    directory = args.directory.resolve()
    if directory == PACKAGE or PACKAGE in directory.parents:
        parser.error("Use an external working directory for the study.")
    directory.mkdir(mode=0o700, parents=True, exist_ok=True)
    with (directory / ".lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        if args.command == "plan":
            plan(directory, args.previous_unhinted_evidence_sha256)
        else:
            run(directory, args.arm, args.attempt)
