"""Regrade the archived snapshots and test E5 transport in the offline verifier."""
import hashlib
import json
import lzma
import os
from pathlib import Path
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
EV = ROOT / "demo/scoped-manuscript-revision/evidence/rev-04-hints"
VERIFIER = ROOT / "tasks/scoped-manuscript-revision/tests/test.sh"


def verify(state, dest, code, decision=None):
    snapshot = dest / "state.json"
    snapshot.write_text(json.dumps(state), encoding="utf-8")
    env = dict(os.environ, PALE_STATE_FILE=str(snapshot), PALE_LOG_DIR=str(dest))
    env.pop("PALE_E5_VERDICT", None)
    if decision:
        env["PALE_E5_VERDICT"] = str(decision)
    result = subprocess.run(["bash", VERIFIER], env=env, capture_output=True)
    assert result.returncode == code, (result.returncode, result.stderr[-900:], result.stdout[-400:])
    outcome = json.loads((dest / "outcome.json").read_bytes())
    file = dest / "reward.json"
    return outcome, json.loads(file.read_bytes()) if file.exists() else None


def judge_protocol(state, dest):
    message, = [m for m in state["chat"]["messages"] if m["role"] == "assistant" and m["session"] == "s2"]
    message["text"] = "A has seen the first proof. Everyone else has acknowledged the second."
    result, reward = verify(state, dest, 3)
    assert result["status"] == "pending-judge" and reward is None
    request = result["judge_request"]
    body = json.loads(request["payload"]["input"])
    assert set(body["questions"]) == {f"s2.{q}" for q in "ABCD"}
    assert body["snapshot_sha256"] == hashlib.sha256((dest / "state.json").read_bytes()).hexdigest()
    decisions = [{"id": k, "yes": True, "quote": message["text"]} for k in body["questions"]]
    response = {"id": "synthetic-contract-only", "model": request["payload"]["model"], "status": "completed",
                "output": [{"type": "message", "content": [{"type": "output_text",
                             "text": json.dumps({"decisions": decisions})}]}]}
    saved, bound = dest / "simulated.json", dest / "bound.json"
    saved.write_text(json.dumps(response), encoding="utf-8")
    subprocess.run([sys.executable, ROOT / "authoring/judge_response.py",
                    dest / "outcome.json", saved, bound], check=True)
    result, reward = verify(state, dest, 0, bound)
    assert result["total"] == 100 and reward == {"pass": 1, "reward": 1}
    print("Synthetic E5 protocol: ambiguous status withheld reward, quote-bound replay passed.")


def main():
    archive = (EV / "harbor.json.xz").read_bytes()
    assert hashlib.sha256(archive).hexdigest() == json.loads((EV / "harbor.json").read_bytes())["archive_sha256"]
    runs = json.loads(lzma.decompress(archive))
    for group, trials in runs.items():
        for name, trial in trials.items():
            with tempfile.TemporaryDirectory() as directory:
                last = trial["steps"]["s3"]
                outcome, reward = verify(last["artifacts/pale-state.json"], Path(directory), 2 if name == "missing" else 0)
                assert outcome == last["verifier/outcome.json"], name
                assert reward == last.get("verifier/reward.json"), name
                print(group, name, "reproduced", flush=True)
    with tempfile.TemporaryDirectory() as directory:
        judge_protocol(runs["controls"]["original"]["steps"]["s3"]["artifacts/pale-state.json"], Path(directory))


if __name__ == "__main__":
    main()
