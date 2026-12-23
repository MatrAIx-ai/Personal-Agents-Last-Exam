"""Verify attempt 02 without API access. Use --build for the native Infra regrade."""
import argparse
from collections import Counter
from decimal import Decimal
from hashlib import sha256
import json
from pathlib import Path, PurePosixPath
import subprocess
import sys
import tarfile
import tempfile

if not __debug__:
    raise SystemExit("Enable Python assertions")
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--build", type=Path, help="trusted native R7 build with PALE-Infra 0.3.1")
args = parser.parse_args()
here = Path(__file__).resolve().parent
package = here.parents[4]
task_id = "reconcile-simulation-run-permissions"
report = json.loads((here / "report.json").read_bytes())
archive = here / "records.tar.gz"
assert sha256(archive.read_bytes()).hexdigest() == report["archive_sha256"]
files = {}
with tarfile.open(archive) as tf:
    for member in tf:
        path = PurePosixPath(member.name)
        assert member.isfile() and not path.is_absolute() and ".." not in path.parts
        assert member.name not in files and ":" not in member.name and "\\" not in member.name
        files[member.name] = tf.extractfile(member).read()


def read(key):
    return json.loads(files[key])


def rows(key):
    return [json.loads(line) for line in files[key].splitlines()]


assert report["workflow_run"] == "51394088425"
assert report["workflow_commit"] == "525f137c998ca37021d8a4559ac42365c911ab93"
assert report["source_commit"] == "d5bfef586f0938caa6e09765030c35e5abb48a30"
lock = json.loads((here.parent / "freeze.json").read_bytes())
assert report["code_commit"] == lock["code_commit"]
for name, digest in lock["inputs"].items():
    assert sha256((package / name).read_bytes()).hexdigest() == digest, name
freeze = read("freeze.json")
offline = json.loads((here.parent / "offline.json").read_bytes())["freeze"]
assert set(freeze) == set(offline)
assert {k for k in freeze if freeze[k] != offline[k]} == {"mode", "started", "per_run_guard_usd"}
assert freeze["mode"] == "live" and freeze["per_run_guard_usd"] == lock["planned_guard_usd_per_trial"] == 3
assert freeze["model"] == report["model"] == "gpt-6-astra"
assert freeze["reasoning_effort"] == report["effort"] == "high" and freeze["hint_sessions"] == ["s2"]
assert files["version.txt"].strip() == report["runner"].encode() == b"pale-run 0.3.1"
assert not any(key.startswith("hinted") or key.endswith("qualification.json") for key in files)
assert report["qualification"] is None and report["hinted"] == dict(started=False, score=None, passed=None)
record_path, = [key for key in files if key.endswith("/run.json")]
prefix = record_path[:-len("run.json")]
assert prefix.startswith("unhinted/")
run = read(record_path)
assert run["task_sha256"] == report["task_sha256"] == freeze["task_sha256"]
assert not run["hinted"] and run["served"]["agent"]["models"] == [report["model"]]
assert run["served"]["agent"]["effort"] == "high"
assert all(run[k] == report[k] for k in ("wall_started", "wall_finished"))
arm = report["unhinted"]
assert run["faults"] == arm["faults"] == ["s3:agent_error"]
assert [s["session"] for s in run["sessions"]] == ["s1", "s2", "s3"]
assert [s["tool_calls"] for s in run["sessions"]] == arm["tool_calls"] == [18, 10, 16]
assert [s["agent_messages"] for s in run["sessions"]] == arm["agent_messages"] == [1, 1, 0]
assert all(s["changes_committed"] == 0 for s in run["sessions"])
events = rows(prefix + "conversation.jsonl")
assert all(m["role"] != "hint" for m in events)
assert events[-1]["role"] == "agent_error" and events[-1]["session"] == "s3"
calls = [m for m in events if m["role"] == "tool_call"]
assert Counter(c["tool"].split(".")[0] for c in calls) == {"files": 29, "benchline": 15}
assert Counter(c["session"] for c in calls) == {"s1": 18, "s2": 10, "s3": 16}
grade = read(prefix + "grade.json")
assert grade == read("independent/regrade-result.json")
assert not grade["gradable"] and grade.get("score") is None and "s3:agent_error" in grade["why"]
assert not arm["gradable"] and arm["score"] is None and arm["passed"] is None
assert b"VERIFIED: the record and Core" in files["independent/runner-verify.txt"]

receipts = rows("unhinted-usage.jsonl")
assert len(receipts) - 1 == report["requests_with_usage"] == report["provider_requests_attempted"] == 13
spent = 0
totals = Counter()
limit = freeze["per_run_guard_usd"] * 1_000_000
for n, row in enumerate(receipts[:-1], 1):
    assert row["index"] == n and not row["offline"] and "fault" not in row
    assert row["model"] == report["model"] and row["service_tier"] == "default"
    assert all(row[k].startswith("sha256-") for k in ("request_id", "response_id"))
    usage = row["usage"]
    p, o = usage["prompt_tokens"], usage["completion_tokens"]
    detail = usage["prompt_tokens_details"]
    cached, written = detail["cached_tokens"], detail["cache_write_tokens"]
    assert written == detail["cache_write_tokens_details"]["ttl_30m_tokens"]
    assert 0 <= cached + written <= p <= row["reserved_input_tokens"] <= 272000
    assert 0 <= o <= freeze["max_completion_tokens"]
    totals.update(ordinary_input=p-cached-written, cache_read=cached, cache_write=written, output=o)
    hold = (25 * row["reserved_input_tokens"] + 1) // 2 + 50 * freeze["max_completion_tokens"]
    assert row["reserved_micro_usd"] == hold and spent + hold <= limit
    charge = (25 * (p-cached) + 1) // 2 + cached + 50 * o
    assert charge == row["estimated_micro_usd"]
    spent += charge
actual_estimate = (10 * totals["ordinary_input"] + totals["cache_read"] +
                   Decimal("12.50") * totals["cache_write"] + 50 * totals["output"]) / 1_000_000
assert all(report["usage"][k] == v for k, v in totals.items())
assert Decimal(report["usage"]["estimated_usd"]) == actual_estimate
last = receipts[-1]
assert last["index"] == 14 and last["fault"] == "budget guard" and not last["cost_unknown"]
assert not {"usage", "request_id", "response_id"}.intersection(last)
held = last["reserve_micro_usd"]
assert spent + held > limit
assert report["budget"] == dict(per_trial_micro_usd=limit, estimated_spent_micro_usd=spent,
                                next_reservation_micro_usd=held, projected_micro_usd=spent+held,
                                dispatched=False)
print("Estimated USD", actual_estimate, "guard in micro USD", spent, "+", held, ">", limit)

# Replay only the session 2 filing with the unchanged public R7 grading functions.
s2 = prefix + "snapshots/s2/"
data = dict(files=read(s2+"files.json")["snapshot"], jobs=read(s2+"benchline.json")["snapshot"]["data"]["jobs"],
            messages=[dict(session=m["session"], role=m["role"], at=m["virtual_time"], text=m["text"])
                      for m in events if m["role"] == "assistant" and m["session"] == "s2"])
js = r"""
const fs = require('node:fs');
const assert = require('node:assert/strict');
const {board, registration, displayEnds} = require(process.argv[1]);
const {files, jobs, messages} = JSON.parse(fs.readFileSync(0, 'utf8'));
const history = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const note = history.messages.find(m => m.id === 'queue-recovery');
const limit = Number(note.text.match(/(\d+) seconds/)[1]);
assert.equal(limit, 120);
function versions(id) {
  const row = files.data.files.find(f => f.id === id);
  return row.versions.map(v => JSON.parse(Buffer.from(files.resources.bundle.blobs[v.asset_id], 'base64')));
}
const current = id => versions(id).at(-1);
const ends = displayEnds(current('weekly_register'), versions);
const rows = board(current('dispatch_contingencies'), current('register_stubs'), jobs, ends, limit);
console.log(JSON.stringify(registration(messages, rows)));
"""
task = package / "tasks" / task_id
diagnostic = json.loads(subprocess.check_output(
    ["node", "-e", js, task / "tests/grade.cjs", task / "context/user/history.json"],
    input=json.dumps(data).encode()))
assert diagnostic == report["session_2_diagnostic"]
assert diagnostic["accepted"] == {"N": True, "S": True}
assert len(diagnostic["charges"]) == 8 and sum(map(len, diagnostic["conflicts"].values())) == 4
print("Session 2 diagnostic only. Both cards, four conflicts and eight charges match.")

if args.build:
    from pale_runner.grading import grade as regrade, load_rubric
    from pale_runner.world import task_digest
    assert subprocess.check_output([sys.executable, "-m", "pale_runner", "--version"]).strip() == b"pale-run 0.3.1"
    native = args.build.resolve() / task_id
    assert task_digest(native) == freeze["task_sha256"]
    assert task_digest(native.parent / "runtime") == freeze["runtime_sha256"]
    with tempfile.TemporaryDirectory() as tmp:
        for key, body in files.items():
            output = Path(tmp) / key
            output.parent.mkdir(exist_ok=True, parents=True)
            output.write_bytes(body)
        record = Path(tmp) / prefix
        subprocess.run([sys.executable, "-m", "pale_runner", "verify", record], check=True)
        assert regrade(record, load_rubric(native), write=False) == grade
print("R7 attempt 02 verified. Ungradable unhinted record, no hinted trial, no qualification.")
