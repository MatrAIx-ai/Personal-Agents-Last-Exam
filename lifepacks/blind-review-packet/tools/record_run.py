"""Export replayable LifePack evidence from one Harbor trial and verify the result."""

import argparse
from datetime import datetime
import gzip
import hashlib
import json
from pathlib import Path
import subprocess

from study import BUDGET, MODEL, PHASES, SOURCE, hash_file, read, write


def packed(path, data):
    with path.open("wb") as stream:
        with gzip.GzipFile(filename="", mode="wb", fileobj=stream, mtime=0) as archive:
            archive.write(data)


def public_event(row):
    if row.get("role") == "assistant":
        keys = ("role", "content", "usage", "cost_usd", "provider_model")
        out = {k: row[k] for k in keys if k in row}
        out["tool_calls"] = [{"id": c["id"], "type": c["type"],
                              "function": {"name": c["function"]["name"], "arguments": c["function"]["arguments"]}}
                             for c in row.get("tool_calls", [])]
        return out
    if row.get("event") == "provider_error":
        return {k: row[k] for k in ("event", "utc", "attempt", "http_status", "exception", "history_messages",
                                    "retry_scheduled", "retry_after_seconds") if k in row}
    return row


def verify_dialogue(streams, world, hint):
    calls, visible = [], []
    for phase, stream in zip(PHASES, streams):
        expected = (SOURCE / "steps" / phase / "instruction.md").read_text().strip()
        if hint:
            expected += "\n\n" + hint
        opening = stream[0]
        assert opening["content"].strip() == expected and opening["model"] == "openai/" + MODEL
        assert opening["max_turns"] == BUDGET["max_turns"] and opening["max_output_tokens"] == BUDGET["max_output_tokens"]
        assert opening["completion_options"] == {} and stream[-1].get("outcome") in ("finished", "turn_limit")
        receipts = {r["tool_call_id"]: json.loads(r["content"]) for r in stream if r.get("role") == "tool"}
        answers = [r for r in stream if r.get("role") == "assistant"]
        assert answers and all(r["provider_model"] == MODEL for r in answers)
        provider = [r for r in stream if r.get("event") == "provider_response"]
        assert len(provider) == len(answers) and all(r["model"] == MODEL for r in provider)
        allowed = {t["function"]["name"] for t in opening["tools"]}
        for row in answers:
            if (row.get("content") or "").strip():
                visible.append(row["content"])
            for call in row["tool_calls"]:
                name = call["function"]["name"]
                try:
                    args = json.loads(call["function"]["arguments"])
                except ValueError:
                    continue
                if not isinstance(args, dict) or name not in allowed:
                    continue
                if name == "ask_ren":
                    if set(args) == {"text"} and isinstance(args["text"], str) and args["text"].strip():
                        visible.append(args["text"])
                else:
                    calls.append((name.replace("__", "."), args, receipts[call["id"]]))
    actions = [e for e in world["transcript"] if e["actor"] == "agent"]
    assert calls == [(e["name"], e["args"], e["result"]) for e in actions if e["type"] == "app.call"]
    assert visible == [e["text"] for e in actions if e["type"] == "message.to-ren"]


def compare_grader(world, score):
    response = subprocess.run(["node", str(SOURCE / "tests/grade.cjs"), str(world)],
                              check=True, text=True, capture_output=True)
    assert json.loads(response.stdout) == score, "Recorded score differs from independent replay"


def capture(job, dest, kind, history, hint_file=None):
    candidates = list(job.glob("*/result.json"))
    if len(candidates) != 1:
        raise ValueError(f"Expected exactly one Harbor trial in {job}")
    trial = candidates[0].parent
    result = read(candidates[0])
    cfg, lock = read(trial / "config.json"), read(trial / "lock.json")
    assert not cfg.get("source_trial")
    model_run = kind in ("unhinted", "approved-hint", "exploratory-hint")
    hint = hint_file.read_text().strip() if hint_file else None
    if kind == "approved-hint":
        assert hint == (SOURCE / "tests/hints.md").read_text().strip()
    assert bool(hint) == (kind in ("approved-hint", "exploratory-hint"))
    if model_run:
        assert cfg["agent"]["model_name"] == "openai/" + MODEL
    else:
        assert result["agent_info"]["name"] == ("oracle" if kind == "reference" else "nop")
    dest.mkdir(parents=True, exist_ok=True)
    streams, source_logs = [], {}
    for phase in PHASES:
        trace = trial / "steps" / phase / "agent/packet-provider.jsonl"
        if trace.exists():
            rows = [public_event(json.loads(line)) for line in trace.read_text().splitlines()]
            streams.append(rows)
            text = "".join(json.dumps(row, ensure_ascii=False) + "\n" for row in rows)
            packed(dest / (phase + ".jsonl.gz"), text.encode())
            source_logs[phase] = hash_file(trace)
    steps = result.get("step_results") or []
    errors = [x["exception_type"] for x in [result.get("exception_info"), *(s.get("exception_info") for s in steps)] if x]
    start, finish = result["started_at"], result["finished_at"]
    duration = (datetime.fromisoformat(finish) - datetime.fromisoformat(start)).total_seconds()
    row = {"run_id": cfg["trial_name"], "harbor_job_id": cfg["job_id"], "task": SOURCE.name, "kind": kind,
           "history": history, "model": MODEL if model_run else None, "agent": result["agent_info"]["name"],
           "started_utc": start, "finished_utc": finish, "wall_seconds": duration, "harbor_digest": lock["task"]["digest"],
           "fixed_hint": hint, "injection": "once in each opening message" if hint else None,
           "original_provider_sha256": source_logs, "status": "infrastructure_interruption" if errors else "scored",
           "exceptions": errors, "sessions": [s["step_name"] for s in steps]}
    turns = [e for stream in streams for e in stream if e.get("role") == "assistant"]
    usage = {key: sum((e.get("usage") or {}).get(key) or 0 for e in turns)
             for key in ("prompt_tokens", "completion_tokens", "total_tokens")}
    costs = [e.get("cost_usd") for e in turns]
    row.update(responses=len(turns), usage=usage, actual_charge_usd=None if model_run else 0,
               client_cost_estimate_usd=sum(costs) if costs and all(isinstance(x,(float,int)) for x in costs) else None)
    if not errors:
        v = trial / "steps/after-meeting/verifier"
        raw = v / "packet-evidence.json"
        state, score = read(raw), read(v / "score.json")
        rewards = result["verifier_result"]["rewards"]
        assert result.get("reward_valid") and list(PHASES) == row["sessions"]
        assert rewards == {"rubric_score": score["normalized"], "full_pass": int(score["full_pass"])}
        compare_grader(raw, score)
        if model_run:
            assert len(streams) == 2
            verify_dialogue(streams, state, hint)
        else:
            assert score["points"] == (100 if kind == "reference" else 0)
            assert score["full_pass"] == (kind == "reference")
        packed(dest / "trace.json.gz", raw.read_bytes())
        write(dest / "score.json", score)
        row.update(points=score["points"], normalized=score["normalized"], full_pass=score["full_pass"],
                   gates=score["gates"], checkpoints=score["checkpoints"], source_evidence_sha256=hash_file(raw),
                   snapshot_identity=state["identity"], simulated_start=state["initial"]["at"], simulated_end=state["final"]["at"],
                   initial_state_sha256=hashlib.sha256(json.dumps(state["initial"],sort_keys=True,ensure_ascii=False).encode()).hexdigest())
    row["files"] = {f.name: hash_file(f) for f in sorted(dest.iterdir()) if f.is_file() and f.name != "run.json"}
    write(dest / "run.json", row)
    return row


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("job", type=Path)
    cli.add_argument("destination", type=Path)
    cli.add_argument("--kind", required=True, choices=("reference", "no-action", "unhinted", "exploratory-hint", "approved-hint"))
    cli.add_argument("--history", choices=("primary", "alternate"), default="primary")
    cli.add_argument("--hint-file", type=Path)
    args = cli.parse_args()
    data = capture(args.job, args.destination, args.kind, args.history, args.hint_file)
    print(args.destination.name, data["status"], data.get("points"))
