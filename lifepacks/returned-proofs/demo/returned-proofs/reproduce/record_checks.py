#!/usr/bin/env python3
"""Record both handoffs on a host using an existing PALE plain and hinted build.
No model, external service, credential or Docker access. Use fresh output paths.
"""
import argparse
import concurrent.futures
import gzip
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import time
from datetime import datetime, timezone

HERE = Path(__file__).resolve().parent
TASK = HERE.parents[2] / "tasks" / "returned-proofs"
# The bridge preserves the JSON-RPC byte streams on the way to and from each
# official PALE App. Do not deploy these host-only wrappers as an isolation layer.
BRIDGE = """#!/bin/bash
set -euo pipefail
tee -a "$CHECK_LOG/$1.requests.jsonl" | "$PALE_TASK_DIR/door" mcp "$@" | tee -a "$CHECK_LOG/$1.responses.jsonl"
"""
SESSION = """#!/bin/sh
exec "$PALE_TASK_DIR/door" session
"""


def read(path):
    return json.loads(path.read_bytes())


def dump(path, obj):
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def pack(path):
    path.with_name(path.name + ".gz").write_bytes(gzip.compress(path.read_bytes(), mtime=0))
    path.unlink()


def utc():
    return datetime.now(timezone.utc).isoformat()


def run_case(build, name, variant, expect, dest):
    marker = read(build / "lifepack-build.json")
    rid = "check-" + name
    result = dest / "runs" / rid
    result.mkdir(parents=True, exist_ok=False)
    sessions = []
    run = {"task_id": marker["task_id"], "id": rid, "variant": variant,
           "type": "host-verifier-replay", "hinted": marker["hinted"], "started_utc": utc(),
           "build_sha256": sha(build / "lifepack-build.json"), "sessions": sessions,
           "expected": expect, "status": "incomplete"}
    start = time.monotonic()
    try:
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            work, tools = root / "workspace", root / "bin"
            work.mkdir()
            tools.mkdir()
            for key, contents in [("pale-mcp", BRIDGE), ("pale-session", SESSION)]:
                path = tools / key
                path.write_text(contents)
                path.chmod(0o755)
            env = dict(os.environ)
            taskdir = build / "environment/pale-task"
            command = ["node", str(taskdir / "pale-task.cjs")]
            env.update(PATH=str(tools) + os.pathsep + env["PATH"],
                       PALE_TASK_DIR=str(taskdir), PALE_ROOT=str(build / "environment/pale"),
                       PALE_STATE_DIR=str(root / "state"), PALE_STATE_FILE=str(root / "collect.json"),
                       PALE_SOLUTION_VARIANT=variant)

            def invoke(args, output):
                action = subprocess.run(args, cwd=work, env=env, stdout=subprocess.PIPE,
                                        stderr=subprocess.STDOUT, timeout=120)
                output.write_bytes(action.stdout)
                action.check_returncode()

            invoke(command + ["init"], result / "init.txt")
            for step in marker["steps"]:
                sid = step["id"]
                src, log = build / "steps" / sid, result / sid
                log.mkdir()
                env.update(PALE_LOG_DIR=str(log), CHECK_LOG=str(log))
                session = {"id": sid, "at": step["at"], "started_utc": utc()}
                sessions.append(session)
                timer = time.monotonic()
                shutil.copyfile(src / "instruction.md", log / "instruction.md")
                shutil.copytree(src / "workdir", work, dirs_exist_ok=True)
                delivery = read(work / ".pale-step.json")
                delivery.pop("nonce")  # random step authorization is not part of the task
                dump(log / "delivery.json", delivery)
                invoke(["bash", "setup.sh"], log / "setup.txt")
                session["workdir_after_setup"] = sorted(p.name for p in work.iterdir())
                assert not session["workdir_after_setup"]
                if variant == "visibility":
                    invoke(["node", str(HERE / "visibility.cjs"), sid], log / "visibility.json")
                elif variant != "nop":
                    invoke(["bash", str(src / "solution/solve.sh")], log / "solution.txt")
                invoke(command + ["snapshot", env["PALE_STATE_FILE"]], log / "snapshot.txt")
                invoke(["bash", str(build / "tests/test.sh")], log / "verifier.txt")
                state = read(log / "state.json")
                assert state["session"]["opened"] == [s["id"] for s in sessions]
                for app in state["apps"].values():
                    assert app["virtual_now"] == step["at"]
                notes = state["apps"]["notes"]
                updates = [a for a in notes["audit"] if a["tool"] == "env.apply_event"]
                assert len(updates) == int(sid == "s2")
                assert len(notes["data"]["notes"]) == 100 + len(updates)
                assert all(a["actor"] != "agent" or not a["state_changed"] for a in notes["audit"])
                session["mcp_exchanges"] = {}
                for requests in log.glob("*.requests.jsonl"):
                    app = requests.name.split(".")[0]
                    responses = log / (app + ".responses.jsonl")
                    ids = [r["id"] for r in map(json.loads, requests.read_bytes().splitlines()) if "id" in r]
                    assert ids == [r["id"] for r in map(json.loads, responses.read_bytes().splitlines())]
                    session["mcp_exchanges"][app] = len(ids)
                    pack(responses)
                pack(log / "state.json")
                session["reward"] = read(log / "reward.json")
                session["duration_sec"] = round(time.monotonic() - timer, 3)
            for path in (root / "state/task").glob("*.debug.jsonl"):
                shutil.copyfile(path, result / path.name)
                pack(result / path.name)
            report = read(result / "s2/outcome.json")
            actual = {"score": report["score"], "pass": report["full_pass"],
                      "forbidden": [k for k, v in report["forbidden"].items() if v["triggered"]]}
            run["observed"] = actual
            run["normalized_score"] = report["normalized_score"]
            run["status"] = "matched" if expect == actual else "mismatch"
    except Exception as error:
        run["status"] = "host-error"
        run["error"] = str(error)
    run["finished_utc"] = utc()
    run["duration_sec"] = round(time.monotonic() - start, 3)
    run["artifacts"] = sorted(p.relative_to(result).as_posix() for p in result.rglob("*") if p.is_file())
    dump(result / "run.json", run)
    print(rid, run["status"], run.get("observed", run.get("error")), flush=True)
    return run


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("plain", type=Path)
    p.add_argument("hinted", type=Path)
    p.add_argument("out", type=Path)
    p.add_argument("--jobs", type=int, default=2)
    opts = p.parse_args()
    cases = [(opts.plain, c["id"], c["id"], c["expect"])
             for c in read(TASK / "solution/variants.json")["variants"]]
    for var in ["nop", "visibility"]:
        cases.append((opts.plain, var, var, {"score": 0, "pass": False, "forbidden": []}))
    cases.append((opts.hinted, "hinted", "reference", cases[0][-1]))
    for build, hinted in [(opts.plain, False), (opts.hinted, True)]:
        marker = read(build / "lifepack-build.json")
        assert marker["task_id"] == "returned-proofs" and marker["hinted"] == hinted and not marker["probe"]
    with concurrent.futures.ThreadPoolExecutor(max_workers=opts.jobs) as pool:
        futures = [pool.submit(run_case, build.resolve(), name, variant, expect, opts.out.resolve())
                   for build, name, variant, expect in cases]
        runs = [future.result() for future in futures]
    if not all(run["status"] == "matched" for run in runs):
        raise SystemExit("See the per-case run records for any errors.")


if __name__ == "__main__":
    main()
