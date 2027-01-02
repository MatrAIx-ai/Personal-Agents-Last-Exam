"""Run the Sydney LifePack with PALE batch, graduate a full batch with PALE qualify.

From the package root, with INFRA, PALE_RUNTIME and PALEAIR_REPO set:

    python -B adapter/trial.py preflight
    python -B adapter/trial.py pilot /tmp/new-pilot --allow-model
    python -B adapter/trial.py calibrate /tmp/development-batch --allow-model
    python -B adapter/trial.py validate /tmp/new-validation --allow-model

Pilot seeds are for debugging only. validate always starts fresh and runs the
scripted controls first. Model use requires a separate opt-in per invocation.
Keep the raw folder private. Use trial_evidence.py to export review records.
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

from airline import APP, CORE, PALEAIR
from codex_turn import CLI, MODEL, EFFORT, OPT_IN
from prepare_harbor import INFRA, TASK

ROOT = Path(__file__).resolve().parents[1]
TASK_PATH = Path("tasks") / TASK
AGENT = f"exec:python3 -m codex_turn --model {MODEL}"
ADAPTERS = ("run.py", "yue.py", "airline.py", "airline.cjs", "worksheet.py",
            "codex_turn.py", "attachment_bridge.py", "trial.py", "prepare_harbor.py")
# From airline.py prepare on the listed pins. Core's HEAD alone omits the overlay.
OVERLAY = {
    "registry_sha256": "9d47a646ed5df63a9e9c1f9f7df3877d6bdec2f5aca2b2285205269ab480becf",
    "paleair_tree_sha256": "eea3547933b522b91114815abd6c97bf7b31523995baf01de3293c7764c54c26",
}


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
    infra, runtime, upstream = [Path(os.environ[name]).resolve()
                                for name in ("INFRA", "PALE_RUNTIME", "PALEAIR_REPO")]
    for repo, commit in ((infra, INFRA), (runtime, CORE), (upstream, PALEAIR)):
        if output("git", "-C", repo, "rev-parse", "HEAD") != commit:
            raise ValueError(f"Expected checkout at {commit}")
    if output("git", "-C", infra, "status", "--porcelain"):
        raise ValueError("Use a clean PALE-Infra checkout")
    if (Path(pale_runner.__file__).resolve().parent != infra / "runner/src/pale_runner" or
            Path(pale_user.__file__).resolve().parent != infra / "user-sim/src/pale_user"):
        raise ValueError("Use the runner and user simulator in INFRA")
    if output("git", "-C", runtime, "status", "--porcelain", "-unormal").splitlines() != [
            "M apps.registry.json", "?? apps/paleair/"]:
        raise ValueError("Prepare an isolated Core checkout with adapter/airline.py prepare")
    tree = {p.relative_to(runtime).as_posix(): digest(p) for p in files(runtime / APP)}
    overlay = dict(registry_sha256=digest(runtime / "apps.registry.json"),
                   paleair_tree_sha256=sha256(json.dumps(tree, sort_keys=True).encode()).hexdigest())
    if overlay != OVERLAY:
        raise ValueError("PaleAir or the registry differs from the pinned overlay")
    if output("codex", "--version") != CLI:
        raise ValueError(f"Expected {CLI}")
    return dict(infra=INFRA, runtime=CORE, paleair=PALEAIR, overlay=overlay,
                python=sys.version.split()[0], node=output(find_node(), "-v"))


def config(phase, arm="both"):
    formal = phase == "validate"
    calibration = phase == "calibrate"
    if (formal or calibration) and arm != "both":
        raise ValueError("Formal batches require both arms")
    return dict(schema="sydney.trial/1", phase=phase, proposal="6030ba4579b38892064984bcf5687557a8c268fc",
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
    return [sys.executable, "-B", "adapter/run.py", *args]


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
        if phase == "validate":
            status["exits"]["validation"] = subprocess.call(
                runner("validate", TASK_PATH, "--out", batch / "validation"), cwd=frozen, env=env)
            write(state_file, status)
            if status["exits"]["validation"]:
                print("Scripted controls failed. No model was called.", flush=True)
                return 2
        for group, cmd in commands(batch, original):
            print(f"Starting {phase} {group}", flush=True)
            jobs[group] = subprocess.Popen(cmd, cwd=frozen, env={**env, OPT_IN: "1"})
        for group, proc in jobs.items():
            status["exits"][group] = proc.wait()
            write(state_file, status)
        if phase == "validate":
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
                                           "validate": "scripted checks and formal 5+1"}[action])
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
