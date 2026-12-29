"""Offline integrity checks for this release, using only the Python standard library."""
import gzip
import hashlib
import json
from pathlib import Path

if not __debug__:
    raise RuntimeError("Use Python without -O")
pack = Path(__file__).resolve().parents[1]
base = pack / "demo" / pack.name / "evidence"
task = pack / "tasks" / pack.name


def read(path):
    return json.loads(path.read_bytes())


def sha(data):
    return hashlib.sha256(data).hexdigest()


index = read(base / "manifest.json")
summary = read(base / "summary.json")
lock = read(base / "batch/model-lock.json")
receipts = read(base / "receipts.json")
assert len(receipts) == len({x["response"] for x in receipts}) == 98
assert sha((base / "batch/manifest.json").read_bytes()) == index["frozen_package_sha256"]
assert lock == read(pack / "authoring/runtime/model-lock.json")
for path in ["design-after.sha256", "runtime.sha256"]:
    for line in (base / "batch" / path).read_text().splitlines():
        checksum, key = line.split("  ", 1)
        # Keep the original batch checksum immutable and pin the reviewed F1 change separately.
        if key == f"tasks/{pack.name}/tests/test_outcomes.cjs":
            assert checksum == "36ab1bb090be1ec12d21d43a0b9aa59cfb2cd93310989ebd4cd275b307ad4f48"
            checksum = "4c176c73a93fbfb08fee7796f321aaddb1e117c873289ef7d4763884c3127012"
        assert sha((pack / key).read_bytes()) == checksum, key
for row in receipts:
    route = row["routing"]
    assert route["model"] == route["name"] == route["group"] == lock["route"]["route"]
    assert route["deployment_sha256"] == lock["route"]["id_sha256"]
    assert route["base_sha256"] == lock["api_base_sha256"]
    assert route["lite_version"] == lock["litellm_version"]
    assert route["fallbacks"] == "0" and str(row["cache_hit"]).lower() not in {"true", "1"}

ids = [f"plain-{n}" for n in range(1, 6)] + ["hinted-1"]
assert ids == index["scored_run_ids"] == [x["id"] for x in summary["runs"]]
assert len(index["runs"]) == 9
consumed = set()
initial = set()
baseline = None
hint = (task / "tests/hints.md").read_text().strip()
opening = (task / "instruction.md").read_text().strip()
for row in index["runs"]:
    tag = row["run_id"]
    root = base / "runs" / tag
    for obj in row["artifacts"].values():
        assert sha((base / obj["path"]).read_bytes()) == obj["sha256"]
    raw = gzip.decompress((root / "snapshot.json.gz").read_bytes())
    assert sha(raw) == row["snapshot_sha256"]
    state = json.loads(raw)
    assert state["session"]["opened"] == ["s1"]
    apps = state["apps"]
    assert set(apps) == {"mail", "files", "messages"}
    seeds = {name: [a["initial_data"], a["initial_resources"], a["initial_virtual_now"]]
             for name, a in apps.items()}
    initial.add(sha(json.dumps(seeds, sort_keys=True).encode()))
    mail = apps["mail"]["audit"]
    events = [e["input"]["event_id"] for e in mail if e["tool"] == "env.apply_event"]
    assert events == ["evt-desk", "evt-bea", "evt-omar", "evt-mina", "evt-dan"]
    assert all(e["actor"] == "infra" for e in mail[:6])
    assert read(root / "reward.json") == row["reward"]
    if not row["scored"]:
        assert tag in ["oracle", "nop", "probe"]
        continue
    assert row["reward"] == next(s["reward"] for s in summary["runs"] if s["id"] == tag)
    calls = list(map(json.loads, gzip.open(root / "calls.jsonl.gz", "rt")))
    system, user = calls[0]["messages"]
    assert user["content"].strip() == opening
    assert system["content"].count(hint) == int(tag == "hinted-1")
    normalized = (system["content"].replace(hint + "\n\n", ""), user, calls[0]["tools"])
    if baseline is None:
        baseline = normalized
    assert normalized == baseline
    replies = [x["reply"] for x in calls if "reply" in x]
    actions = [call for r in replies for call in r["choices"][0]["message"].get("tool_calls") or []]
    assert [a["id"] for a in actions] == [x["tool_call_id"] for x in calls if "observation" in x]
    assert len(actions) == row["actions"]
    judges = [obj["reply"] for obj in read(root / "judge.json").values()]
    for role, responses in (("agent", replies), ("judge", judges)):
        reported = [x for x in receipts if x["run"] == tag and x["role"] == role]
        expected = {sha(r["id"].encode()) for r in responses}
        assert expected == {x["response"] for x in reported}
        consumed.update(expected)
        assert round(sum(x["usage"]["usd"] for x in reported), 8) == row[role]["usd"]
    print(tag, "verified", len(actions), "actions and", len(judges), "judge calls")
assert len(initial) == 1
for i in range(13):
    c = read(base / "calibration" / f"{i}.json")
    consumed.add(sha(c["reply"]["id"].encode()))
assert consumed == {x["response"] for x in receipts}
for control in ("oracle", "nop"):
    fixture = base / "runs" / ("control-" + control) / "trace.json.gz"
    assert json.loads(gzip.decompress(fixture.read_bytes()))["steps"] == [
        read(base / "runs" / control / "judge.json")
    ]
print("Verified 9 snapshots, initial state, 5 opening events, 98 receipts and 2 replay inputs")
