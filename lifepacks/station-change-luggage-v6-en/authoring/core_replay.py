"""Apply recorded public operations to fresh PALE Core and travel service instances.

The host validation worker has the same Core operations as adapter/core_bridge.cjs.
Only the local paths and repeated stdin transport differ from the original jobs.
The reviewer does not need Docker, API credentials or pickle snapshots.
"""
from contextlib import contextmanager
from copy import deepcopy
import io
import json
from pathlib import Path
import subprocess
import sys
import tarfile
import tempfile

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "tasks/station-change-luggage/environment/service-source"),
                str(ROOT / "adapter")]
import bridge

PIN = "40393ae0b3678ed39435542f184b6b4c48c08ea4"


def require(ok, message):
    if not ok:
        raise ValueError(message)


def worker(directory, vendor):
    revision = subprocess.check_output(
        ["git", "-C", str(vendor), "rev-parse", "HEAD"], text=True).strip()
    require(revision == PIN, "Use the pinned PALE checkout")
    raw = subprocess.check_output(["git", "-C", str(vendor), "archive", "--format=tar",
                                   PIN, "runtime", "apps", "examples/apps/mail",
                                   "examples/apps/calendar", "apps.registry.json",
                                   "package.json", "LICENSE"])
    with tarfile.open(fileobj=io.BytesIO(raw)) as archive:
        archive.extractall(directory, filter="data")
    # All immutable code comes from this package or git archive. No code from
    # evidence files is loaded. The worker processes one operation at a time.
    js = (ROOT / "adapter/core_bridge.cjs").read_text(encoding="utf8")
    js = js.replace("/opt/pale/", "./").replace("/var/luggage/core", "./scratch")
    js = js.replace("const input = JSON.parse(fs.readFileSync(0,'utf8'));",
                    "const rl = require('node:readline').createInterface({input:process.stdin});\n"
                    "rl.on('line', line => {\nconst input = JSON.parse(line);")
    js = js.replace("process.stdout.write(JSON.stringify(result));",
                    "process.stdout.write(JSON.stringify(result) + '\\n');\n});")
    (directory / "worker.cjs").write_text(js, encoding="utf8")
    return subprocess.Popen(["node", "worker.cjs"], cwd=directory,
                            text=True, encoding="utf8", stdin=subprocess.PIPE,
                            stdout=subprocess.PIPE)


@contextmanager
def session(vendor):
    original = bridge.core
    with tempfile.TemporaryDirectory(prefix="return-replay-") as scratch:
        with worker(Path(scratch), Path(vendor).resolve()) as proc:
            def core(**payload):
                proc.stdin.write(json.dumps(payload, ensure_ascii=False) + "\n")
                proc.stdin.flush()
                line = proc.stdout.readline()
                if not line:
                    raise RuntimeError("The local Core worker stopped")
                return json.loads(line)

            bridge.core = core
            try:
                yield replay
            finally:
                bridge.core = original
                proc.stdin.close()
                proc.wait(timeout=10)


def replay(trial):
    steps = trial["sessions"]
    env = bridge.BridgeEnvironment(steps["morning"]["variant"], seed=0, max_calls=200)
    env.initialize_core()
    start = deepcopy(env.observe())

    def sync():
        env.clock_and_publish()
        env.refresh_apps()

    for phase in ("morning", "afternoon"):
        saved = steps[phase]
        if phase == "afternoon":
            if not env.terminal:
                env.call("finish", {"message": ""})
                env.trace[-1]["source"] = "controller_session_boundary"
            memory = [{"role": "user", "content": start["request"],
                       "timestamp": start["now"], "session_id": "morning"}]
            finishes = [a for a in env.trace if a["tool"] == "finish" and a["result"]["ok"]]
            if finishes and finishes[-1]["arguments"]["message"]:
                memory.append({"role": "assistant", "content": finishes[-1]["arguments"]["message"],
                               "timestamp": finishes[-1]["completed_at"], "session_id": "morning"})
            env.advance_session(memory)
            sync()
        if "execution" in saved:
            require(env.observe() == saved["execution"]["initial_observation"], "Opening differed")
        trace = saved["trace"]
        require(env.trace == trace[:len(env.trace)], "Earlier operations changed")
        for action in trace[len(env.trace):]:
            result = env.call(action["tool"], deepcopy(action["arguments"]))
            require(result == action["result"], "Tool output differed at " + str(action["sequence"]))
            sync()
        require(env.trace == trace, "Recorded journal differs")
        if "execution" in saved:
            require(env.observe() == saved["execution"]["final_observation"], "Closing differed")
        actual = env.export_state()
        expected = saved["state"]
        different = [k for k in actual.keys() | expected.keys() if actual.get(k) != expected.get(k)]
        require(actual == expected, "State diverged in " + ", ".join(different))
        require(env.evaluate() == saved["report"], "Original verifier score differs")
        apps = bridge.core(op="snapshot")
        for app, snapshot in saved["apps"].items():
            for key, value in snapshot.items():
                require(apps[app][key] == value, f"{app}.{key} differed")
