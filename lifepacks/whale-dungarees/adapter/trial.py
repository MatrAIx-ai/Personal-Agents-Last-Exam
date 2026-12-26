"""Run a frozen 5+1 on the signed-in Codex CLI. Preserve all attempted runs.

Run from the package root with INFRA and PALE_RUNTIME set. New output folders
must be outside the package. Preflight does not use the model account.
"""
import argparse
from dataclasses import asdict
from datetime import datetime, timezone
from hashlib import sha256
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys

import pale_runner
import pale_user
from pale_runner.qualify import ROSTER_DATE
from pale_runner.session import RunOptions
from pale_runner.world import find_node, task_digest

import tomllib
from codex_turn import CLI, MODEL, EFFORT, OPT_IN

INFRA = "fbc31b34920c97a030b5855010d3008a529804d0"
CORE = "25d559778696dff849bb88fcca03f325185f2599"
ROOT = Path(__file__).resolve().parents[1]
TASK_PATH = next((ROOT / "tasks").glob("*/task.toml")).parent.relative_to(ROOT)
TASK = TASK_PATH.name
PROPOSAL = tomllib.loads((ROOT / TASK_PATH / "task.toml").read_text())["metadata"]["pale"]["proposal_url"].split("/blob/")[1].split("/")[0]
AGENT = f"exec:python3 -m codex_turn --model {MODEL}"
ADAPTERS = ["codex_turn.py", "attachment_bridge.py", "trial.py", "nell_judge.py"]
ADAPTERS += {"school-voice":["run.py","school.py"], "memorial-notice":["run.py","records.py","wording.py"],
             "whale-dungarees":["run.py"], "strawberry-box":[]}[TASK]
ENTRY = (TASK_PATH / "context/runner.py") if TASK == "strawberry-box" else Path("adapter/run.py")
def now():
    return datetime.now(timezone.utc).isoformat()


def write(path, data):
    temp = path.with_suffix(".pending")
    temp.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
    temp.replace(path)


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def files(folder):
    for path in sorted(folder.rglob("*")):
        if path.is_symlink():
            raise ValueError(f"Unexpected symlink in {folder.name}")
        if path.is_file() and "__pycache__" not in path.parts and path.name != ".DS_Store":
            yield path


def hashes(root):
    paths = [root / "adapter" / name for name in ADAPTERS]
    paths.extend(files(root / TASK_PATH))
    return {path.relative_to(root).as_posix(): digest(path) for path in paths}


def output(*args):
    return subprocess.check_output(args, text=True).strip()


def dependencies():
    infra, runtime = (Path(os.environ[k]).resolve() for k in ["INFRA","PALE_RUNTIME"])
    for repo, commit in ((infra, INFRA), (runtime, CORE)):
        if output("git", "-C", repo, "rev-parse", "HEAD") != commit or output("git","-C",repo,"status","--porcelain"):
            raise ValueError(f"Use a clean checkout at {commit}")
    if (Path(pale_runner.__file__).resolve().parent != infra / "runner/src/pale_runner" or
            Path(pale_user.__file__).resolve().parent != infra / "user-sim/src/pale_user"):
        raise ValueError("Use the runner and user simulator in INFRA")
    if output("codex", "--version") != CLI:
        raise ValueError(f"Expected {CLI}")
    return dict(infra=INFRA, runtime=CORE, python=sys.version.split()[0], node=output(find_node(), "-v"))


def config(phase, arm="both"):
    formal = phase == "validate"
    calibration = phase == "calibrate"
    if (formal or calibration) and arm != "both":
        raise ValueError("Formal batches require both arms")
    return dict(schema="household.trial/1", phase=phase, proposal=PROPOSAL, task_id=TASK, roster_source="02a6c570be386b9b0fb52437439313efafc66eb5",
                semantic_review={"judge":"codex-cli:gpt-6-astra","effort":"low","votes":3,"when":"If any item needs semantic judgment, regrade all six using frozen nell_judge.py before requalification."},
                cost_method="Codex subscription. Usage reported per turn. No per-run invoice or provider snapshot exposed.",
                workers_per_arm=[5,1], limit="PALE defaults, 64 tool calls per agent turn, no additional token cap",
                agent=AGENT, roster=ROSTER_DATE, cli=CLI, reasoning=EFFORT, provider_snapshot=None, costs=None,
                unhinted_seeds=list(range(5)) if formal else list(range(20,25)) if calibration else [11] if arm != "hinted" else [],
                hinted_seeds=[0] if formal else [20] if calibration else [11] if arm != "unhinted" else [],
                options=asdict(RunOptions(memory="search", max_steps=64)),
                hint=(ROOT / TASK_PATH / "tests/hints.md").read_text(),
                task_sha256=task_digest(ROOT / TASK_PATH), sha256=hashes(ROOT), **dependencies())


def freeze(out, original):
    if out == ROOT or ROOT in out.parents:
        raise ValueError("Use a new directory outside the LifePack")
    out.mkdir(parents=True, mode=0o700, exist_ok=False)
    frozen = out / "inputs"
    for name in original["sha256"]:
        dest = frozen / name
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(ROOT / name, dest)
    if hashes(frozen) != original["sha256"] or task_digest(frozen / TASK_PATH) != original["task_sha256"]:
        raise RuntimeError("Frozen copy does not match its source")
    write(out / "freeze.json", dict(original, frozen_at=now()))
    return frozen


def environment(root):
    env = dict(os.environ, PYTHONDONTWRITEBYTECODE="1")
    infra = Path(env["INFRA"]).resolve()
    env["PYTHONPATH"] = os.pathsep.join(map(str, (root / "adapter", infra / "runner/src", infra / "user-sim/src")))
    env["PATH"] = str(Path(sys.executable).parent) + os.pathsep + env["PATH"]
    env["PALE_RUNTIME"] = str(Path(env["PALE_RUNTIME"]).resolve())
    env.pop(OPT_IN, None)
    env.pop("PALE_BRIDGE_COMMAND", None)
    env["PALE_NODE"] = find_node()
    return env


def runner(*args):
    return [sys.executable, "-B", str(ENTRY), *args]


def commands(batch, original):
    for group in ("unhinted", "hinted"):
        seeds = original[group + "_seeds"]
        if seeds:
            yield group, runner("batch", TASK_PATH, "--out", batch / group, "--agent", AGENT,
                                "--memory", "search", "--max-steps", "64", "--seed", str(seeds[0]),
                                "--runs", str(len(seeds)), "--jobs", str(len(seeds)),
                                *(["--hint"] if group == "hinted" else []))


def execute(out, phase, arm):
    original = config(phase, arm)
    frozen = freeze(out, original)
    env = environment(frozen)
    batch = out / "batch"
    batch.mkdir()
    status = dict(phase=phase, started_at=now(), exits={}, frozen_inputs_verified=False)
    state_file = out / "status.json"
    write(state_file, status)
    jobs = {}
    try:
        checked = subprocess.call(runner("check", TASK_PATH), cwd=frozen, env=env)
        if checked:
            print("Input check failed before agent launch.", flush=True)
            status["exits"]["check"] = checked
            return 2
        for group, cmd in commands(batch, original):
            print(f"Starting {phase} {group}", flush=True)
            jobs[group] = subprocess.Popen(cmd, cwd=frozen, env={**env, OPT_IN: "1"})
        for group, proc in jobs.items():
            status["exits"][group] = proc.wait()
            write(state_file, status)
        if phase in ("validate", "calibrate"):
            status["exits"]["qualify"] = subprocess.call(
                runner("qualify", batch / "unhinted", batch / "hinted", "--out", batch / "qualification.json"),
                cwd=frozen, env=env)
        return int(any(status["exits"].values()))
    finally:
        for proc in jobs.values():
            if proc.poll() is None:
                proc.terminate()
                proc.wait()
        status["finished_at"] = now()
        write(state_file, status)
        if original != config(phase, arm) or original["sha256"] != hashes(frozen):
            raise RuntimeError("Dependency or source drift. Keep the batch as diagnostic evidence only.")
        status["frozen_inputs_verified"] = True
        write(state_file, status)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="action", required=True)
    sub.add_parser("preflight", help="check pins and walk the task, without a model")
    for action in ("pilot", "calibrate", "validate"):
        cmd = sub.add_parser(action, help={"pilot": "diagnostic trial", "calibrate": "unscored development 5+1",
                                           "validate": "frozen 5+1 after separate offline checks"}[action])
        cmd.add_argument("output", type=Path)
        cmd.add_argument("--allow-model", action="store_true", help="use the logged-in CLI model account")
        if action == "pilot":
            cmd.add_argument("--arm", choices=("both", "unhinted", "hinted"), default="both")
    args = parser.parse_args()
    if args.action == "preflight":
        original = config("validate")
        print("Verified pinned inputs:", len(original["sha256"]), original["task_sha256"], flush=True)
        return subprocess.call(runner("check", TASK_PATH), cwd=ROOT, env=environment(ROOT))
    if not args.allow_model:
        parser.error("Model access is disabled. Opt in explicitly with --allow-model.")
    return execute(args.output.resolve(), args.action, getattr(args, "arm", "both"))


if __name__ == "__main__":
    sys.exit(main())
