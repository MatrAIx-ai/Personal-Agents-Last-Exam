"""Cross-check the two archived transport failures without network calls or extraction."""
import hashlib
import json
import tarfile
from pathlib import Path

HERE = Path(__file__).resolve().parent


def read(name):
    return json.loads((HERE / name).read_bytes())


def check(row, settings):
    run = str(row["workflow_run"])
    with tarfile.open(HERE / row["archive"]) as tar:
        files = {m.name.removeprefix(run + "/"): tar.extractfile(m).read() for m in tar if m.isfile()}
    prefix, = [s.removesuffix("run.json") for s in files if s.endswith("/01/run.json")]

    def stream(name):
        return [json.loads(line) for line in files[prefix + name + ".jsonl"].splitlines()]

    freeze = json.loads(files["batch/freeze.json"])
    freeze.pop("started")
    assert freeze == settings
    record = json.loads(files[prefix + "run.json"])
    grade = json.loads(files[prefix + "grade.json"])
    assert record["task_sha256"] == settings["task_sha256"]
    assert record["wall_started"] == row["started"] and record["wall_finished"] == row["finished"]
    assert record["infra"]["version"] == "0.3.1" and record["user"] == "rules"
    assert record["options"]["memory"] == "full" and not record["hinted"]
    assert record["served"]["agent"]["models"] == row["served_models"] == []
    assert record["faults"] == row["faults"] == [f"s{i}:agent_error" for i in range(1, 4)]
    assert not grade["gradable"] and not row["gradable"] and row["score"] is None
    assert sum(s["agent_messages"] for s in record["sessions"]) == row["agent_messages"] == 0
    assert sum(s["tool_calls"] for s in record["sessions"]) == row["tool_calls"] == 0
    assert [x["role"] for x in stream("conversation")] == ["user", "agent_error"] * 3
    assert len(stream("turns")) == len(stream("model")) == 3
    assert all(not t["retried"] and t["usage"] is None for t in stream("turns"))
    assert all("failed 3 tries, each with 503" in t["error"] for t in stream("model"))
    assert row["harness_attempts_per_session"] == [3, 3, 3]
    assert not any(name.startswith("batch/hinted/") for name in files)
    fault = json.loads(files["batch/unhinted-usage.jsonl"])
    assert fault == row["controller_fault"] == {"fault": "HTTPError HTTP 400", "index": 1, "cost_unknown": True}
    assert row["upstream_requests"] == 1 and row["cost_usd"] is None and row["usage"] is None
    if "provider_error" in row:
        error = json.loads(files["batch/unhinted-usage.error.json"])
        assert error == row["provider_error"] == read("provider-error.json")
        assert error["status"] == 400 and error["param"] == "reasoning_effort" and error["ordinal"] == 1
    else:
        assert "batch/unhinted-usage.error.json" not in files
    print(run, "HTTP 400 on first upstream request, ungradable, no model output")


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Use Python without -O")
    for line in (HERE / "SHA256SUMS").read_text(encoding="utf-8").splitlines():
        checksum, name = line.split()
        assert hashlib.sha256((HERE / name).read_bytes()).hexdigest() == checksum
    summary = read("summary.json")
    assert [a["workflow_run"] for a in summary["attempts"]] == [49691634540, 49692270228]
    assert summary["valid_unhinted"] == summary["valid_hinted"] == 0
    assert summary["qualification"] is None and summary["unhinted_mean"] is None
    for attempt in summary["attempts"]:
        check(attempt, read("settings.json"))
