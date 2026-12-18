"""Prepare both variants offline, then allow one explicitly requested Harbor job at a time."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tomllib

PKG = Path(__file__).resolve().parents[1]
ROOT = PKG.parents[1]
TASK = PKG / "tasks/research-results-provenance"
PROPOSAL = ROOT / "proposals/task/research-results-provenance.md"
TRIALS = {**{f"unhinted-{i}": "original" for i in range(1, 6)}, "hinted-1": "hinted"}
MODEL = "gpt-6.2-astra"
VERSION = "0.174.0"
AGENT = ["-a", "codex", "-m", f"openai/{MODEL}", "--ak", f"version={VERSION}",
         "--ak", "skip_install=true", "--ak", "reasoning_effort=high", "--ak", "web_search=disabled",
         "--allow-agent-host", "api.openai.com", "--max-retries", "0", "--force-build"]
INSTALL = (f"\nRUN npm install --global --no-audit --no-fund @openai/codex@{VERSION}"
           f" && test \"$(codex --version)\" = \"codex-cli {VERSION}\"\n")


def read(path):
    return json.loads(path.read_bytes())


def save(path, obj):
    with path.open("x", encoding="utf-8") as stream:
        json.dump(obj, stream, indent=2)
        stream.write("\n")


def digest(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()


def require(condition, message):
    if not condition:
        raise ValueError(message)


def clean_env():
    # Neither build nor preflight needs a credential, proxy or model endpoint override.
    env = {key: os.environ[key] for key in ("HOME", "PATH", "LANG", "DOCKER_HOST", "XDG_RUNTIME_DIR")
           if key in os.environ}
    return dict(env, HARBOR_TELEMETRY="0", LITELLM_LOCAL_MODEL_COST_MAP="True", NO_COLOR="1")


def files(root):
    result = {}
    for path in sorted(root.rglob("*")):
        require(not path.is_symlink(), f"Symlink in compiled tree: {path}")
        if path.is_file():
            result[path.relative_to(root).as_posix()] = [path.stat().st_mode & 0o777, digest(path)]
    return result


def record(out):
    version = subprocess.check_output(["harbor", "--version"], env=clean_env(), text=True).strip()
    require(version == "0.27.0", "Install Harbor 0.27.0")
    subprocess.run(["node", ROOT / "scripts/lifepack/manifest.cjs", PKG, "--check"], env=clean_env(), check=True)
    inputs = {}
    for variant in ("original", "hinted"):
        task = out / variant
        subprocess.run(["node", PKG / "authoring/check-build.cjs", task], env=clean_env(), check=True)
        build = read(task / "lifepack-build.json")
        require(build["hinted"] == (variant == "hinted") and build["task_extension"]["history"] == "chair-direct",
                "Wrong hint or history")
        require(build["integrity"]["manifest_sha256"] == digest(PKG / "manifest.json"), "Stale build")
        config = tomllib.loads((task / "task.toml").read_text())
        require(config["environment"]["network_mode"] == "no-network"
                and config["verifier"]["environment_mode"] == "separate"
                and config["agent"]["timeout_sec"] == 1800, "Changed isolation or budget")
        require((task / "environment/Dockerfile").read_text() ==
                (TASK / "environment/Dockerfile").read_text() + INSTALL, "Changed agent installation")
        inputs[variant] = files(task)
    return {"harbor": version, "roster": "2026-12-01", "args": AGENT, "trials": TRIALS,
            "proposal_sha256": digest(PROPOSAL), "manifest_sha256": digest(PKG / "manifest.json"),
            "hint_sha256": digest(TASK / "tests/hints.md"), "compiled": inputs}


def command(out, trial, dry):
    return ["harbor", "run", "--yes", "-p", str(out / TRIALS[trial]), *AGENT,
            "--jobs-dir", str(out / "jobs"), "--job-name", trial,
            *([] if not dry else ["--dry-run", "--skip-credential-checks"])]


def prepare(out):
    require(not out.is_relative_to(ROOT), "Use a new private directory outside the repository")
    out.mkdir(mode=0o700, parents=True)
    for trial in ("unhinted-1", "hinted-1"):
        variant = TRIALS[trial]
        task = out / variant
        flags = ["--hinted"] if variant == "hinted" else []
        subprocess.run(["node", PKG / "authoring/build.cjs", task, *flags], env=clean_env(), check=True)
        with (task / "environment/Dockerfile").open("a") as dockerfile:
            dockerfile.write(INSTALL)
    lock = record(out)
    for trial in ("unhinted-1", "hinted-1"):
        subprocess.run(command(out, trial, True), env=clean_env(), check=True)
    require(not (out / "jobs").exists(), "Unexpected job during preflight")
    save(out / "inputs.json", lock)
    print("Preflight complete. No model request. Keep inputs.json with both compiled variants.")


def check_hint(state, name, sid):
    messages = read(state)["chat"]["messages"]
    hints = [m for m in messages if m["id"].endswith("-hint")]
    require(len(hints) == int(name == "hinted-1"), "Wrong hint count")
    if hints:
        i = messages.index(hints[0])
        require(i > 0 and messages[i-1]["id"] == "s1-open" and hints[0]["id"] == "s1-hint" and
                hints[0]["text"] == (TASK / "tests/hints.md").read_text().strip(), "Hint mismatch")


def summarize(out, name):
    result_file, = (out / "jobs" / name).glob("*/result.json")
    trial = read(result_file)
    rows = trial["step_results"]
    require([row["step_name"] for row in rows] == ["s1", "s2", "s3"], "Incomplete sessions")
    require(trial["config"]["agent"]["name"] == "codex" and
            trial["config"]["agent"]["model_name"] in (MODEL, "openai/" + MODEL), "Unexpected agent")
    sessions = []
    for row in rows:
        sid = row["step_name"]
        step = result_file.parent / "steps" / sid
        state = step / "verifier/state.json"
        report = read(step / "verifier/outcome.json")
        require(report["snapshot_sha256"] == digest(state) == digest(step / "artifacts/pale-state.json"),
                "State collection mismatch")
        check_hint(state, name, sid)
        agent = row["agent_result"]
        trace = step / "agent/trajectory.json"
        require(agent["n_output_tokens"] and read(trace)["steps"], "Missing model usage or trace")
        error = (row["exception_info"] or {}).get("exception_type")
        pending = sid == "s3" and report["assessment"] == "review-required"
        require((not error and not pending) or (pending and error == "RewardFileNotFoundError"),
                "Incomplete verifier or infrastructure error")
        sessions.append({"id": sid, "snapshot_sha256": digest(state), "trace_sha256": digest(trace),
                         "clock": read(state)["session"]["at"], "execution": row["agent_execution"],
                         "usage": {key: agent[key] for key in
                                   ("n_input_tokens", "n_cache_tokens", "n_output_tokens", "cost_usd")}})
    require(pending or (not trial["exception_info"] and trial["reward_valid"]), "Trial failed")
    if not pending:
        reward = read(step / "verifier/reward.json")
        require(reward["reward"] == report["score"] / 100 and reward["pass"] == int(report["pass"]),
                "Grader and Harbor reward differ")
    return {"name": name, "task_checksum": trial["task_checksum"], "sessions": sessions,
            "assessment": report["assessment"], "score": report["score"], "pass": report["pass"]}


def verify(out):
    require(read(out / "inputs.json") == record(out), "Inputs changed. Do not mix batches")
    print("Compiled inputs and source manifest match both preflight variants.")


def launch(out, trial, approved):
    require(approved, "No live run without explicit authorization")
    require(os.environ.get("OPENAI_API_KEY"), "Missing authorized API credential")
    verify(out)
    cmd = command(out, trial, False)
    require(not (out / "jobs" / trial).exists(), "Existing Harbor job")
    # An exclusive marker retains an interrupted attempt and prevents silent retries.
    save(out / f"{trial}.started.json", {"command": cmd, "input_sha256": digest(out / "inputs.json")})
    env = dict(clean_env(), OPENAI_API_KEY=os.environ["OPENAI_API_KEY"])
    process = subprocess.run(cmd, env=env)
    summary = summarize(out, trial)
    save(out / f"{trial}.summary.json", summary)
    print(trial, summary["assessment"], summary["score"])
    process.check_returncode()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    action = parser.add_mutually_exclusive_group()
    action.add_argument("--verify", action="store_true", help="recheck a prepared directory offline")
    action.add_argument("--run", choices=TRIALS, help="one trial from an existing preflight")
    parser.add_argument("--confirm-live", action="store_true", help="authorize the named model run")
    args = parser.parse_args()
    folder = args.directory.resolve()
    if args.run:
        launch(folder, args.run, args.confirm_live)
    elif args.confirm_live:
        parser.error("Specify the authorized trial explicitly")
    elif args.verify:
        verify(folder)
    else:
        prepare(folder)
