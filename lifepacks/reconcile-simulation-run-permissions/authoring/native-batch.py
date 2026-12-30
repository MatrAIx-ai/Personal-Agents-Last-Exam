"""CP21 batch. Default: local scripted HTTP responses with no external requests."""
import argparse
from base64 import b64decode
import hashlib
import json
import os
from pathlib import Path
import shlex
import subprocess
import sys
from datetime import datetime, timezone

from pale_runner.world import task_digest

from cp21_responses import TEXT_WRITER
from cp21_transport import FIXTURE, MODEL, MAX_OUTPUT, Provider, endpoint, require

HERE = Path(__file__).resolve().parent
ID = "reconcile-simulation-run-permissions"
HARNESS_SHA = "8a02215be98342c6fe97083903dc9a809e8a5f0521a54f4b062f83220b96bc80"
ARMS = ("unhinted", "hinted")
SESSIONS = ("s1", "s2", "s3")
HINT = (HERE.parent / "tasks" / ID / "tests/hints.md").read_text().strip()
OPTIONS = ["--memory", "full", "--write-fields", "harness", "--max-steps", "45",
           "--retries", "0", "--seed", "0", "--runs", "1", "--jobs", "1"]


def read(path):
    return json.loads(path.read_bytes())


def dump(path, obj):
    with path.open("x", encoding="utf-8") as handle:
        json.dump(obj, handle, ensure_ascii=False, indent=2)
        handle.write("\n")


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def invoke(log, *cmd, extra=None, allow=(0,)):
    env = {k: os.environ[k] for k in ("PATH", "HOME", "PYTHONPATH", "LANG", "TZ") if k in os.environ}
    with log.open("x", encoding="utf-8") as stream:
        rc = subprocess.run(cmd, stdout=stream, stderr=subprocess.STDOUT, env=dict(
            env, PYTHONUTF8="1", PYTHONDONTWRITEBYTECODE="1", **(extra or {}))).returncode
    require(rc in allow, f"command failed ({rc}), see {log}")
    return rc


def fixture(task, hinted):
    """Exercise every reference call through the real harness, bridge and Apps."""
    actions = read(task / "solution" / ("alternate.yaml" if hinted else "reference.yaml"))["sessions"]
    native = read(task.parent / "private/native.json")
    priors = [m["text"] for conversation in native["past"] for m in conversation["messages"]
              if m["role"] == "user"]
    authored = read(HERE.parent / "tasks" / ID / "context/user/history.json")["messages"]
    require(priors and priors == [m["text"] for m in authored], "incomplete or altered prior conversations")
    # A replay emulates multi-call messages in the real harness. Keep
    # reads that depend on earlier evidence in separate messages. No live
    # request receives this script or any tool scheduling instruction.
    groups = {"s1": (3,3,3,4,0) if hinted else (3,3,3,4,5,1,0),
              "s2": (3,1,0), "s3": (6,1,2,0)}
    pending = []
    for sid in SESSIONS:
        steps = actions[sid]
        if hinted and sid == "s3":
            # Structured grading should be independent of handoff phrasing.
            steps[-1]["say"] += " I saved the drafts for review."
        pos = 0
        for turn, count in enumerate(groups[sid]):
            part = steps[pos:pos + (count or 1)]
            require(len(part) == (count or 1) and all(("call" in step) == bool(count) for step in part),
                    "reference action grouping changed")
            pending.append((sid, turn, pos, part))
            pos += count or 1
        require(pos == len(steps), "incomplete reference replay")
    script = iter(pending)

    def reply(body):
        sid, turn, pos, part = next(script)
        messages = body["messages"]
        prompt = messages[1]["content"]
        require(len(messages) == 2 + turn + pos, "lost tool history")
        require(all(text in prompt for text in priors), "missing standing convention")
        require(native["openings"][sid] in prompt, "wrong opening")
        require(prompt.count(HINT) == int(hinted), "wrong hint delivery")
        if pos:
            require(messages[-1]["role"] == "tool", "tool reply missing")
        message = {"role": "assistant", "content": part[0].get("say")}
        for i, step in enumerate(part, pos):
            if "call" not in step:
                break
            name = step["call"].replace(".", "__")
            require(name in {x["function"]["name"] for x in body["tools"]}, "missing tool")
            args = step["arguments"]
            if name == "files__put":
                require(sid == "s3" and args["parent_id"] == "drafts" and set(args) == {"parent_id", "file"},
                        "unexpected reference write")
                file = args["file"]
                raw = b64decode(file["base64"], validate=True)
                require(hashlib.sha256(raw).hexdigest() == file["sha256"], "bad reference digest")
                name = TEXT_WRITER
                args = dict(parent_id=args["parent_id"], filename=file["filename"],
                            mime_type=file["mime_type"], text=raw.decode("utf-8"))
            message.setdefault("tool_calls", []).append({"type": "function", "id": f"offline_{sid}_{i}",
                                                         "function": {"name": name, "arguments": json.dumps(args)}})
        return {"model": FIXTURE, "choices": [{"message": message,
                "finish_reason": "tool_calls" if "call" in step else "stop"}],
                "usage": {"prompt_tokens": 0, "completion_tokens": 0}}

    return reply


def run_dir(out, arm):
    run, = (out / arm).glob("*/*/*/run.json")
    return run.parent


def details(task, run, folder):
    folder.mkdir()
    extra = dict(PALE_TASK_DIR=str(task.parent), PALE_INFRA_RECORD=str(run), PALE_GRADE_MODE="infra")
    invoke(folder / "verify.txt", "node", task / "tests/grade.cjs", "-", folder, extra=extra)
    result = read(folder / "outcome.json")
    require(result["assessment"] == "structured", "expected a structured grade")
    return result


def qualify(out):
    target = out / "qualification.json"
    rc = invoke(out / "qualify.txt", "pale-run", "qualify", out / ARMS[0], out / ARMS[1],
                "--out", target, allow=(0, 1))
    report = read(target)
    require(len(report["models"]) == 1 and len(report["tasks"]) == 1 and
            (report["tasks"][0]["verdict"] == "met") == (rc == 0), "invalid qualification")
    return report


def run_one(out, task, agent, arm, key, limit):
    runtime = task.parent / "runtime"
    hinted = arm == "hinted"
    api = Provider(out / (arm + "-usage.jsonl"), limit, None if key else fixture(task, hinted))
    command = ["pale-run", "batch", task, "--runtime", runtime, "--registry", runtime / "registry.json",
               "--agent", agent, *OPTIONS, "--out", out / arm]
    if hinted:
        command.append("--hint")
    with endpoint(api, key) as extra:
        invoke(out / (arm + ".log"), *command, extra=extra)
    require(not api.fault, "provider fault")
    run = run_dir(out, arm)
    info = read(run / "run.json")
    require(info["task_sha256"] == task_digest(task) and info["status"] == "completed"
            and not info["faults"] and info["hinted"] == hinted and info["user"] == "rules"
            and info["options"]["memory"] == "full" and not (info["budget"] or {}).get("exhausted"),
            "invalid trial")
    sessions = info["sessions"]
    require(tuple(s["session"] for s in sessions) == SESSIONS, "incomplete sessions")
    events = [json.loads(line) for line in (run / "conversation.jsonl").read_bytes().splitlines()]
    require([(e["session"], e["text"]) for e in events if e["role"] == "hint"] ==
            ([("s1", HINT)] if hinted else []), "incorrect hint in transcript")
    served = info["served"]["agent"]
    require(served["effort"] == "high" and len(served["models"]) == 1, "missing model identity")
    require(sum(s["usage"]["model_requests"] for s in sessions) == api.count, "usage mismatch")
    result = details(task, run, out / (arm + "-verifier"))
    grade = read(run / "grade.json")
    require({x["id"]: x["triggered"] for x in grade["forbidden"]} ==
            dict(F1=result["F1"], F2=result["F2"],
                 F3=result["score"] >= 95 and result["items"]["E1"] != 18), "audit mismatch")
    require(not grade["not_graded"] and
            (grade["score"], grade["passed"]) == (result["score"], result["pass"]),
            "outcome mismatch")
    writes = [entry for line in api.path.read_bytes().splitlines()
              for entry in json.loads(line).get("text_writes", [])]
    if not key:
        actions = read(task / "solution" / ("alternate.yaml" if hinted else "reference.yaml"))["sessions"]
        require(served["models"] == [FIXTURE] and api.count == (12 if hinted else 14)
                and api.spent == 0, "fixture replay incomplete")
        expected = [dict(call_id=f"offline_s3_{i}", sha256=step["arguments"]["file"]["sha256"])
                    for i, step in enumerate(actions["s3"]) if step.get("call") == "files.put"]
        routed = [e for e in events if e.get("tool") == "files.put" and e["role"] == "tool_call"]
        require(len(expected) == 2 and writes == expected and
                [(e["session"], e["arguments"]["file"]["sha256"]) for e in routed] ==
                [("s3", w["sha256"]) for w in writes], "text writer replay mismatch")
        require(not result["F1"] and not result["F2"] and result["score"] == 100 and result["pass"],
                "fixture grade mismatch")
    return dict(arm=arm, served=served, model_calls=api.count if key else 0,
                offline_replies=0 if key else api.count, estimated_usd=api.spent / 1_000_000,
                text_write_count=len(writes),
                hint_sessions=["s1"] if hinted else [], calls=[s["tool_calls"] for s in sessions],
                outcome=result["assessment"], score=result["score"], F1=result["F1"], F2=result["F2"])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--infra", type=Path, required=True)
    parser.add_argument("--benchline", type=Path, required=True)
    parser.add_argument("--live", action="store_true", help="send model requests, requires a spending guard")
    parser.add_argument("--per-run-usd", type=int, help="whole USD, same guard for each live arm")
    args = parser.parse_args()
    require(args.live == (args.per_run_usd is not None) and (args.per_run_usd or 0) >= 0, "check budget")
    if args.live:
        require(args.per_run_usd > 0, "specify a positive spending guard")
    key = os.environ.pop("OPENAI_API_KEY", "") if args.live else None
    require(not args.live or bool(key), "a live run requires an API credential")
    limit = (args.per_run_usd or 0) * 1_000_000
    harness = args.infra.resolve() / "baselines/openai-tools/harness.py"
    require(digest(harness) == HARNESS_SHA, "wrong openai-tools harness")
    out = args.out.resolve()
    out.mkdir(parents=True)
    invoke(out / "version.txt", "pale-run", "--version")
    require((out / "version.txt").read_text().strip() == "pale-run 0.3.1", "wrong runner")
    stage = out / "build"
    invoke(out / "build.txt", sys.executable, HERE / "native-build.py", stage, "--benchline",
           args.benchline.resolve())
    task = stage / ID
    runtime = stage / "runtime"
    invoke(out / "check.txt", "pale-run", "check", task, "--runtime", runtime, "--registry",
           runtime / "registry.json", "--all")
    # In 0.3.1 the last argument can identify a roster model. Keep fixture runs off the roster.
    config = ["--effort", "high", "--max-tokens", str(MAX_OUTPUT)]
    name = ["--model", MODEL]
    agent = "exec:" + shlex.join(["python3", str(harness), *(config + name if key else name + config)])
    freeze = dict(mode="live" if key else "offline", started=datetime.now(timezone.utc).isoformat(),
                  model=MODEL, reasoning_effort="high", service_tier="standard", roster="2026-12-01",
                  transport="responses-v1", adapter_sha256=digest(HERE / "cp21_responses.py"),
                  transport_sha256=digest(HERE / "cp21_transport.py"),
                  per_run_guard_usd=args.per_run_usd, max_completion_tokens=MAX_OUTPUT,
                  options=OPTIONS, user="rules", harness_sha256=HARNESS_SHA,
                  task_sha256=task_digest(task), runtime_sha256=task_digest(runtime),
                  rubric_sha256=digest(task / "tests/rubrics.yaml"), hint=HINT, hint_sessions=["s1"],
                  sources={d["id"]: d["revision"] for d in read(HERE.parent / "manifest.json")["dependencies"]
                           if d["id"] in ("pale-infra", "benchline", "pale-runtime", "pale-apps")})
    dump(out / "freeze.json", freeze)
    trials = []
    for arm in ARMS:
        require(task_digest(task) == freeze["task_sha256"] and task_digest(runtime) == freeze["runtime_sha256"],
                "build changed")
        trials.append(run_one(out, task, agent, arm, key, limit))
        print(json.dumps(trials[-1]), flush=True)
    report = qualify(out)
    require(trials[0]["served"] == trials[1]["served"], "provider model or effort changed")
    require(report["models"][0]["roster"] == (MODEL if key else None), "wrong roster status")
    dump(out / "summary.json", dict(freeze=freeze, trials=trials,
         qualification=report["tasks"][0]["verdict"] if key else "offline only"))


if __name__ == "__main__":
    main()
