"""Offline replay through an unmodified PALE adapter build, with a loopback Judge.
Use a new output path. All original run files and verifier inputs stay read-only.
"""
import gzip
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

if not __debug__:
    raise RuntimeError("Assertions required")
if len(sys.argv) != 3:
    raise SystemExit("Usage: python replay.py BUILT_TASK NEW_OUTPUT")
here = Path(__file__).resolve().parent
evidence = here.parent / "evidence"
task = here.parent.name
interpreter = task == "interpreters-double-booking"
built, output = (Path(s).resolve() for s in sys.argv[1:])
tests = built / "tests"
source = here.parents[2] / "tasks" / task / "tests"
model = "openai/gpt-6.2-astra"
output.mkdir(parents=True, exist_ok=False, mode=0o700)

def read(path):
    return json.loads(path.read_bytes())

def sha(data):
    return hashlib.sha256(data).hexdigest()

for name in ("test.sh", "test_outcomes.cjs", "judge.json", "grade.cjs", "semantic.cjs", "schema.cjs"):
    assert (tests / name).read_bytes() == (source / name).read_bytes(), name
assert read(tests / "judge.json") == {"mode": "semantic"}
assert not (tests / "transport.cjs").exists()
assert 'environment_mode = "separate"' in (built / "task.toml").read_text()
rubric = read(tests / "rubrics.json")
assert len(rubric["expected"]) == 5
for item in rubric["expected"]:
    assert item["evaluator"] == "hybrid" and "semantic" in item["evidence"]
assert not list((built / "environment").rglob("judge.json"))

class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_POST(self):
        body = self.rfile.read(int(self.headers["Content-Length"]))
        self.server.calls.append(sha(body))
        expected = self.server.record
        if (self.path != "/v1/chat/completions"
                or self.headers.get("Authorization") != "Bearer local-replay"
                or len(self.server.calls) != 1 or not expected
                or sha(body) != expected["sha256"]
                or json.loads(body) != expected["payload"]):
            self.send_error(409)
            return
        data = json.dumps(expected["reply"]).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

def run(name, state, record, *, fail=None, override=None):
    dest = output / name
    dest.mkdir(parents=True)
    snapshot = dest / "input.json"
    snapshot.write_bytes(state)
    server.record, server.calls = record, []
    env = dict(PATH=os.environ["PATH"], PALE_STATE_FILE=str(snapshot), PALE_LOG_DIR=str(dest),
               PALE_JUDGE_ENDPOINT=endpoint, PALE_JUDGE_MODEL=model, PALE_JUDGE_API_KEY="local-replay")
    env.update(override or {})
    proc = subprocess.run(["bash", tests / "test.sh"], cwd=dest, env=env,
                          capture_output=True, text=True, timeout=30)
    (dest / "stdout.txt").write_text(proc.stdout)
    (dest / "stderr.txt").write_text(proc.stderr)
    if fail:
        assert proc.returncode and fail in proc.stderr, (name, proc.stderr)
        assert not any((dest / f).exists() for f in ("outcome.json", "reward.json"))
        return
    assert proc.returncode == 0, (name, proc.stderr)
    assert (dest / "state.json").read_bytes() == state
    assert server.calls == ([record["sha256"]] if record else [])
    if record:
        assert read(dest / "judge-records.json") == record
    else:
        assert not (dest / "judge-records.json").exists()
    return read(dest / "outcome.json"), read(dest / "reward.json")

with HTTPServer(("127.0.0.1", 0), Handler) as server:
    endpoint = "http://127.0.0.1:%d/v1/chat/completions" % server.server_port
    threading.Thread(target=server.serve_forever, daemon=True).start()
    rows = []
    for trial in ["plain-1", "plain-2", "plain-3", "plain-4", "plain-5", "hinted-1"]:
        folder = evidence / "runs" / (trial if interpreter else "b1-" + trial)
        for sid in ("s1", "s2"):
            prefix = sid + ("-" if interpreter else "/")
            state = gzip.decompress((folder / (prefix + "state.json.gz")).read_bytes())
            stored = read(folder / (prefix + "outcome.json"))
            reward = read(folder / (prefix + "reward.json"))
            assert stored["session"] == sid and stored["profile"] == "semantic"
            judge = None
            if sid == "s2":
                judge = read(folder / ("judge.json" if interpreter else "s2/judge-records.json"))
                assert judge["payload"]["model"] == judge["reply"]["model"] == model
            scored, got = run(trial + "/" + sid, state, judge)
            assert scored == stored and got == reward, (trial, sid, got, reward)
            rows.append(dict(trial=folder.name, session=sid, state_sha256=sha(state),
                             request_sha256=judge["sha256"] if judge else None, reward=got))
        print("PASS", folder.name, "both sessions", got)
    assert len({r["request_sha256"] for r in rows if r["request_sha256"]}) == 6
    # Negative controls run separately from the six recorded trials.
    for key in ("PALE_JUDGE_ENDPOINT", "PALE_JUDGE_MODEL", "PALE_JUDGE_API_KEY"):
        run("missing-" + key, state, judge, fail=key, override={key: ""})
        assert not server.calls
    run("request-mismatch", state, judge, fail="Judge HTTP status 409", override={"PALE_JUDGE_MODEL": "wrong-route"})
    bad = dict(judge, reply=dict(judge["reply"], model="different-model"))
    run("model-mismatch", state, bad, fail="Unexpected Judge model")
    bad = dict(judge, reply=dict(judge["reply"], choices=[{"finish_reason":"stop","message":{"content":"{}"}}]))
    run("invalid-claims", state, bad, fail="AssertionError")
    server.shutdown()
(output / "report.json").write_text(json.dumps(rows, indent=2) + "\n")
print("PASS 6/6 complete trials, 12/12 outcomes and rewards, 6/6 failure controls")
