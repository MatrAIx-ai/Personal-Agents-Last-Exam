"""Stage a minimal task and optionally run offline Harbor oracle and nop controls."""
import argparse
from datetime import datetime, timezone
import gzip
from hashlib import sha256
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
NAME = ROOT.name
HARBOR = ["uv", "tool", "run", "--offline", "--python", "3.12", "--from", "harbor==0.27.0", "harbor"]
TASK_FILES = ("instruction.md", "task.toml", "environment/Dockerfile", "environment/docker-compose.yaml",
              "solution/solve.sh", "solution/reference.py", "tests/test.sh", "tests/test_outcomes.py")
INPUTS = tuple("tasks/"+NAME+"/"+f for f in TASK_FILES) + (
    "adapter/episode.py", "adapter/scenario.py", "adapter/prepare_harbor.py")


def sha(path):
    return sha256(path.read_bytes()).hexdigest()


def stage(target):
    target.mkdir(parents=True, exist_ok=False)
    for name in TASK_FILES:
        source = ROOT / "tasks" / NAME / name
        dest = target / name
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source, dest)
        dest.chmod(0o755 if name.endswith(".sh") else 0o644)
    # Never copy the package to the Docker build context. Only the oracle and
    # the verifier receive the simulator, via their private Harbor uploads.
    for role in ("solution", "tests"):
        for module in ("episode.py", "scenario.py"):
            shutil.copyfile(ROOT / "adapter" / module, target / role / module)
    return target


def run(output):
    output.mkdir(parents=True, exist_ok=False)
    env = {k:os.environ[k] for k in ("HOME","PATH","LANG","USER","TMPDIR","DOCKER_HOST","DOCKER_CONTEXT",
                                      "UV_CACHE_DIR") if k in os.environ}
    env.update(HARBOR_DISABLE_TELEMETRY="1", UV_OFFLINE="1", NO_COLOR="1")
    with tempfile.TemporaryDirectory() as temp:
        work = Path(temp).resolve()
        task = stage(work / NAME)
        inputs = {name:sha(ROOT/name) for name in INPUTS}
        for agent, wanted in (("oracle", 1), ("nop", 0)):
            command = HARBOR + ["run", "-p", str(task), "-a", agent, "--jobs-dir", str(work / "jobs"),
                                "--job-name", agent, "--max-retries", "0"]
            proc = subprocess.run(command, cwd=work, env=env, timeout=420)
            if proc.returncode:
                raise RuntimeError("Harbor failed for "+agent)
            paths = list((work/"jobs"/agent).glob("*/result.json"))
            if len(paths) != 1:
                raise ValueError("Expected one Harbor trial")
            trial = json.loads(paths[0].read_bytes())
            if trial.get("exception_info") or not trial.get("verifier_result"):
                print(str(trial.get("exception_info"))[:1500])
                raise RuntimeError("Harbor trial error")
            logs = paths[0].parent/"verifier"
            check = {name:json.loads((logs / (name+".json")).read_bytes())
                     for name in ("reward","grade","inputs","episode")}
            expected = {"score": wanted, "pass": wanted}
            if trial["verifier_result"]["rewards"] != expected or check["reward"] != expected:
                raise ValueError("Unexpected reward")
            if check["inputs"] != {k:inputs["adapter/"+k] for k in ("episode.py", "scenario.py")}:
                raise ValueError("Input changed")
            if any(sha(ROOT/name) != digest for name, digest in inputs.items()):
                raise ValueError("Inputs changed during proof")
            proof = dict(harbor="0.27.0", environment="docker", agent=agent, inputs=inputs,
                         trial={k:trial.get(k) for k in ("trial_name","task_name","started_at","finished_at",
                                                        "verifier_result","exception_info")}, verifier=check)
            dest = output/(agent+".json.gz")
            dest.write_bytes(gzip.compress(json.dumps(proof, ensure_ascii=False).encode(), mtime=0))
            print(NAME, agent, check["reward"], dest, flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--stage", type=Path, help="New staging directory")
    mode.add_argument("--run", type=Path, help="New proof directory, runs both controls with Docker")
    args = parser.parse_args()
    if args.stage:
        print(stage(args.stage.resolve()))
    else:
        run(args.run.resolve())
