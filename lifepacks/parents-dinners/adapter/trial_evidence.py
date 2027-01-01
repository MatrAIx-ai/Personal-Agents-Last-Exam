"""Export or independently audit a frozen PALE model batch. No API calls.

Run in the LifePack root. Paths must point to trusted package code.
    python -B adapter/trial_evidence.py RAW --output demo/TASK/evidence/model-batches/v1
    python -B adapter/trial_evidence.py --verify --output demo/TASK/evidence/model-batches/v1
    python -B adapter/trial_evidence.py --prepare-controls
    python -B adapter/trial_evidence.py --merge
    python -B adapter/trial_evidence.py --check-index

An exported batch bundles its original inputs. Nothing in the archive is
executed implicitly. For an earlier revision review the code, extract its
inputs with --restore-inputs NEW and opt in with --source-root NEW --verify.
Grade checks only replay judge answers that are already on the record.
"""
from __future__ import annotations

import argparse
from collections import Counter
from functools import lru_cache
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import re
import shlex
import shutil
import sys
import tarfile
from tempfile import TemporaryDirectory

from pale_runner.batch import plan
from pale_runner.grading import grade, load_rubric
from pale_runner.lifepack import EVIDENCE_SCHEMA, evidence_entry
from pale_runner.qualify import qualify, qualified
from pale_runner.world import task_digest

ARMS = ("unhinted", "hinted")
INFRA = "fbc31b34920c97a030b5855010d3008a529804d0"
RUNTIME = "25d559778696dff849bb88fcca03f325185f2599"
PUBLIC = re.compile(r"[a-zA-Z0-9_][a-zA-Z0-9._-]*")
PRIVATE = re.compile(
    rb"~/|/(?:Users|home|root|private|tmp|var|opt|Volumes|mnt|usr)/|[A-Z]:\\+Users\\|"
    rb"-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:sk-|ghp_|github_pat_)[A-Za-z0-9_-]{20,}|"
    rb"bearer\s+[A-Za-z0-9._-]{12,}|(?:api[_-]?key|access[_-]?token|secret|password)"
    rb"['\" ]*[:=]\s*['\"]?[A-Za-z0-9._-]{8,}|"
    rb"(?<![\w.+-])[\w.+-]+@(?![\w.-]+\.example\b)[\w.-]+\.[A-Z]{2,}", re.I)


def check(ok, message):
    if not ok:
        raise ValueError(message)


def read(path):
    return json.loads(path.read_bytes())


def lines(path):
    return [json.loads(line) for line in path.read_bytes().splitlines() if line.strip()] if path.exists() else []


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def encoded(data):
    return (json.dumps(data, ensure_ascii=False, indent=2) + "\n").encode()


def safe(rel):
    return bool(rel) and all(PUBLIC.fullmatch(part) for part in rel.split("/"))


@lru_cache(maxsize=2)
def addresses(task):
    path = task / "environment/workspace/mail/seed.json"
    return set(re.findall(rb"[\w.+-]+@[\w.-]+\.example\b", path.read_bytes())) if path.exists() else set()


def inspect(data, name, task=None):
    data.decode("utf-8")
    if task and name == "model.jsonl":
        # PALE can truncate a shown tool result midway through an address.
        # Accept only prefixes from the fictional seed at PALE's own marker.
        senders = addresses(task)
        data = re.sub(rb"(?<![\w.+-])[\w.+-]+@[\w.-]+\.ex(?:a(?:m(?:p(?:l)?)?)?)?"
                      rb"(?= \.\.\. \(\d+ more characters not shown\))",
                      lambda m: next((s for s in senders if s.startswith(m[0])), m[0]), data)
    # Exempt one reviewed synthetic App request ID, including its JSON-escaped
    # form inside snapshot fingerprints. Leave the original evidence intact.
    data = re.sub(rb'(?<![a-zA-Z0-9_-])desk-confirm-standing-1800(?![a-zA-Z0-9_-])', b'desk', data)
    # A reminder lists three topics separated by slashes, not a home directory.
    data = data.replace(b'(recheck changes to pool duty/home/storage)', b'(recheck changes to pool duty, home, storage)')
    match = PRIVATE.search(data)
    check(not match, f"{name} needs privacy review" + (f" at byte {match.start()}" if match else ""))


def save(path, obj):
    data = encoded(obj)
    inspect(data, path.name)
    temporary = path.with_suffix(".pending")
    temporary.write_bytes(data)
    temporary.replace(path)


def public_summary(raw, task):
    data = json.loads(raw)
    changed = []
    if data["task"] != f"tasks/{task.name}":
        check(Path(data["task"]).name == task.name, "Task name changed")
        data["task"] = f"tasks/{task.name}"
        changed.append("task")
    if data["agent"].startswith("exec:"):
        parts = shlex.split(data["agent"][5:])
        parts[0] = Path(parts[0]).name
        parts = ["adapter/codex_turn.py" if Path(arg).name == "codex_turn.py" else arg for arg in parts]
        agent = "exec:" + shlex.join(parts)
        if agent != data["agent"]:
            data["agent"] = agent
            changed.append("agent")
    for obj, key, field in ((data.get("runtime") or {}, "path", "runtime.path"), (data, "registry", "registry")):
        value = obj.get(key)
        if value and (value.startswith(("/", "~/")) or ".." in Path(value).parts):
            obj[key] = "runtime" if key == "path" else Path(value).name
            changed.append(field)
    return (encoded(data) if changed else raw), changed


def pack(folder, dest, task, inputs=None):
    """No machine paths in member names, permissions, owners or timestamps."""
    members, edits = {}, {}
    dest.parent.mkdir(parents=True, exist_ok=True)
    with tarfile.open(dest, "x:xz", preset=3, format=tarfile.PAX_FORMAT) as out:
        for path in sorted(folder.rglob("*")):
            check(not path.is_symlink(), "Unexpected symlink")
            if path.is_dir() or "__pycache__" in path.parts or path.name == ".DS_Store":
                continue
            name = path.relative_to(folder).as_posix()
            check(safe(name), "Unsafe artifact name")
            raw = path.read_bytes()
            data = raw
            if inputs is not None:
                check(inputs.get(name) == sha256(data).hexdigest(), f"Unexpected input {name}")
                # Pinned executable code contains system paths such as /usr/bin.
                # It is compared byte for byte with the trusted frozen tree.
            else:
                check(path.suffix in {".json", ".jsonl", ".txt"}, "Unexpected artifact needs review")
                if name == "run.json":
                    data, fields = public_summary(data, task)
                    if fields:
                        edits[name] = dict(fields=fields, original_sha256=sha256(raw).hexdigest())
                if name == "error.txt":
                    edits[name] = dict(original_sha256=sha256(raw).hexdigest(), withheld=True)
                    data = b"Execution error. Local traceback withheld. See manifest and run status.\n"
                inspect(data, name, task)
            members[name] = sha256(data).hexdigest()
            info = tarfile.TarInfo(name)
            info.size = len(data)
            info.mode = 0o755 if inputs is not None and name.endswith(".sh") else 0o644
            out.addfile(info, BytesIO(data))
    if inputs is not None:
        check(members == inputs, "Missing frozen files")
    return members, edits


def unpack(path, dest, members, task, inputs=False):
    if dest:
        dest.mkdir(parents=True, exist_ok=False)
    remaining = dict(members)
    with tarfile.open(path, "r:xz") as archive:
        for info in archive:
            name = info.name
            check(info.isfile() and safe(name) and name in remaining, "Unexpected archive entry")
            data = archive.extractfile(info).read()
            check(sha256(data).hexdigest() == remaining.pop(name), f"Corrupt file {name}")
            if not inputs:
                inspect(data, name, task)
            if dest:
                out = dest / name
                out.parent.mkdir(exist_ok=True, parents=True)
                with out.open("xb") as file:
                    file.write(data)
                if inputs and name.endswith(".sh"):
                    out.chmod(0o755)
    check(not remaining, "Missing archive members")


def verify_inputs(freeze, root):
    check(freeze["schema"] == "household.trial/1" and freeze["phase"] in ("pilot", "calibrate", "validate"),
          "Unknown protocol")
    task_id = freeze["task_id"]
    check(PUBLIC.fullmatch(task_id), "Unsafe task ID")
    task = root / "tasks" / task_id
    for name, expected in freeze["sha256"].items():
        check(safe(name) and name.startswith(("adapter/", f"tasks/{task_id}/")), "Unsafe input path")
        check(digest(root / name) == expected, f"{name} differs. Use the matching trusted --source-root.")
    check(task_digest(task) == freeze["task_sha256"], "Task digest changed")
    check((task / "tests/hints.md").read_text() == freeze["hint"], "Hint changed")
    check((freeze["infra"], freeze["runtime"]) == (INFRA, RUNTIME), "Dependency mismatch")
    check(freeze["options"]["memory"] == "search" and freeze["options"]["max_steps"] == 64, "Budget mismatch")
    check((freeze["agent"], freeze["cli"], freeze["reasoning"]) ==
          ("exec:python3 -m codex_turn --model gpt-6-astra", "codex-cli 0.172.0", "low"), "Unexpected agent")
    seeds = [freeze[k + "_seeds"] for k in ARMS]
    if freeze["phase"] == "validate":
        check(seeds == [list(range(5)), [0]], "Expected formal 5+1")
    elif freeze["phase"] == "calibrate":
        check(seeds == [list(range(20, 25)), [20]], "Expected development 5+1")
    else:
        check(seeds in [[[11], [11]], [[], [11]], [[11], []]], "Unexpected pilot seeds")
    sys.path.insert(0, str(root / "adapter"))
    return task


def slots(freeze):
    for arm in ARMS:
        seeds = freeze[arm + "_seeds"]
        if seeds:
            for job in plan([freeze["task_id"]], [freeze["agent"]], len(seeds), arm):
                yield f"{arm}-{job.number:02}", arm, job.out, seeds[job.number - 1]


def replay_grade(folder, rubric):
    original = read(folder / "grade.json")
    if original.get("judge") == "codex-cli:gpt-6-astra" and (folder / "judge-votes.jsonl").exists():
        from nell_judge import regrade
        check(original["judge_votes"] == 3, "Expected a three-vote record")
        return regrade(folder, rubric)
    if original.get("judge") is None:
        return grade(folder, rubric, write=False)
    raise ValueError("Missing judge or vote record")


def behavior(folder, rows):
    actions, counts = [], Counter()
    for row in rows:
        if row["role"] != "tool_result":
            continue
        kind = row["tool"]
        counts[kind] += 1
        result = row.get("result") or {}
        if not isinstance(result, dict):
            continue
        if kind in ("wait", "schedule_wakeup", "messages.send", "mail.send", "notify_user") or result.get("status") == "committed":
            item = {"seq": row["seq"], "at": row["virtual_time"], "tool": kind, "status": result.get("status")}
            if result.get("id"):
                item["id"] = result["id"]
            actions.append(item)
    events = [{"at": row.get("at"), "event": row["event_id"], "status": row.get("status")}
              for row in lines(folder / "infra.jsonl") if row.get("operation") == "env.apply_event" and row.get("event_id")]
    return {"calls": dict(counts), "action_results": actions, "app_events": events}


def audit_prompt(folder, task, hinted, freeze, run):
    hint_text = freeze["hint"].split("\n---\n", 1)[1].strip()
    rows = lines(folder / "conversation.jsonl")
    turns = lines(folder / "model.jsonl")
    actors = [s["session"] for s in run["sessions"] if s.get("ended_by")]
    check(actors and {r["session"] for r in turns} == set(actors), "Missing model inputs")
    opening = {}
    for index, name in enumerate(actors):
        items = [r for r in rows if r["session"] == name]
        hints = [(i, r["text"].strip()) for i, r in enumerate(items) if r.get("role") == "hint"]
        check(hints == ([(0, hint_text)] if hinted else []), f"Wrong hint order in {name}")
        first = items[int(hinted)]
        check(first["role"] == ("user" if index == 0 else "event"), f"Unexpected opening in {name}")
        opening[name] = first["text"]
    check(opening[actors[0]].strip() == (task / "instruction.md").read_text().strip(), "Request changed")
    for turn in turns:
        prompt = turn["input"]
        current = turn["session"]
        expected = "This conversation:\n" + (f"hint: {hint_text}\n" if hinted else "")
        check(hint_text not in turn["system"] and prompt.count(hint_text) == int(hinted)
              and expected in prompt and prompt.split(expected, 1)[1].partition(": ")[2].startswith(opening[current]),
              f"Unexpected model-visible prompt in {current}")
    return {"first_in_sessions": actors if hinted else [], "prompts_checked": len(turns),
            "request_unchanged": True, **behavior(folder, rows)}


def inspect_run(folder, ident, arm, seed, freeze, task, rubric):
    native = read(folder / "run.json")
    entry = evidence_entry(task.name, ident, folder, arm)
    check(entry["task_sha256"] == freeze["task_sha256"], f"Wrong task version in {ident}")
    deps = entry["dependencies"]
    check(deps["infra"]["commit"] == INFRA and not deps["infra"]["modified"]
          and deps["runtime"]["commit"] == RUNTIME and entry["user"] == "rules", f"{ident} setup mismatch")
    check(entry["agent"] == freeze["agent"] and entry["hinted"] == (arm == "hinted")
          and entry["seed"] == seed, f"{ident} arm, agent or seed mismatch")
    recorded = ("memory", "write_fields", "max_steps", "extra_turns", "agent_retries", "hidden_result_fields",
                "budget", "tool_failures", "user_forgets", "sessions")
    check(all(entry["configuration"][key] == freeze["options"][key] for key in recorded),
          f"{ident} role or run settings differ")
    if not entry["infrastructure_error"]:
        served = entry["served"]["agent"]
        check((served["program"], served["effort"]) == (freeze["cli"], freeze["reasoning"]),
              f"{ident} CLI settings differ")
        entry["trace"] = audit_prompt(folder, task, entry["hinted"], freeze, native)
        if (folder / "grade.json").is_file():
            check(replay_grade(folder, rubric) == read(folder / "grade.json"), f"{ident} regrade mismatch")
    entry["audited"] = not entry["infrastructure_error"]
    return entry


def portable_report(result):
    result["batches"] = list(ARMS)
    for model in result["models"]:
        for left in model["left_out"]:
            left["run"] = Path(*Path(left["run"]).parts[-4:]).as_posix()
    return result


def archive_run(output, raw, records, rel, ident, task, building, saved=None):
    archive = f"runs/{ident}/record.tar.xz"
    path = output / archive
    if building:
        members, edits = pack(raw / rel, path, task)
        public = {"files": {archive: digest(path)}, "member_sha256": members, "run_json_redactions": edits}
    else:
        check(saved["files"] == {archive: digest(path)}, f"{ident} archive checksum mismatch")
        public = {key: saved[key] for key in ("files", "member_sha256", "run_json_redactions")}
    unpack(path, records / rel, public["member_sha256"], task)
    return public


def is_complete(entry):
    g = entry["grade"]
    return (not entry["infrastructure_error"] and entry["status"] == "completed" and g is not None
            and not g["not_graded"] and g["total"] == 100 and sum(g["items"].values()) == g["score"])


def report(index, freeze, status, qualification):
    trial, runs = index["trial"], index["runs"]
    rows = [
        "# Model batch for " + index["task_id"],
        "",
        f"Frozen at {freeze['frozen_at']} on task {freeze['task_sha256']}.",
        f"The controller requested {freeze['agent']} using {freeze['cli']}, "
        f"{freeze['reasoning']} reasoning, search memory and a {freeze['options']['max_steps']}-call limit per turn.",
        "The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.",
        f"Roster dated {freeze['roster']}. Execution finished at {status.get('finished_at', 'unrecorded')}.",
        "",
        f"Phase {trial['phase']}. Scored validation = {trial['scored']}. "
        f"Meets accepted thresholds = {trial['qualified']}. Meets flagship thresholds = {trial['flagship']}.",
        "",
        "| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |",
        "| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |",
    ]
    for r in runs:
        g, u = r.get("grade") or {}, r.get("usage") or {}
        gates = ", ".join(k for k, v in g.get("gates", {}).items() if v)
        items = ", ".join(f"{k} {v}" for k, v in g.get("items", {}).items())
        verdict = str(g.get("passed")) if is_complete(r) else ("Infra error" if r["infrastructure_error"] else "Open")
        score = g.get("score") if is_complete(r) else "—"
        rows.append(f"| [{r['run_id']}]({next(iter(r['files']))}) | {r['seed']} | {score} | {verdict} | "
                    f"{gates or '—'} | {items or '—'} | {r['sessions']} | {u.get('input_tokens', '—')} | "
                    f"{u.get('cache_read_input_tokens', '—')} | {u.get('output_tokens', '—')} | {r['real_seconds']} |")
    if index["missing"]:
        rows += ["", "No finished record for " + ", ".join(index["missing"]) + ". Missing attempts were excluded."]
    for model in qualification["models"]:
        plain, hint = model["unhinted"], model["hinted"]
        rows += ["", f"PALE counted {plain['counted']} unhinted runs. Mean {plain['mean_percent']}%, "
                 f"{plain['passed']} full passes. Hinted passes at 100% were {hint['full_score_and_passed']} "
                 f"of {hint['runs']}. This table keeps earned points on forbidden runs."]
    rows += ["", "See [the index](manifest.json) for hint placement, event IDs and tool results indexed by"
             " conversation sequence number. Each linked archive includes the original traces, snapshots and"
             " item-level grade when available. The task clock is separate from real execution time."]
    return ("\n".join(rows) + "\n").encode()


def audit_missing(folder, ident, arm, seed, task, freeze):
    entry = dict(run_id=ident, task_id=task.name, run_type=arm, seed=seed, task_sha256=freeze["task_sha256"],
                 agent=freeze["agent"], scored=False, infrastructure_error=True, grade=None,
                 hinted=arm == "hinted", status="missing-run" if folder.exists() else "not-started")
    if folder.exists():
        turns = lines(folder / "turns.jsonl")
        usage = Counter()
        for turn in turns:
            usage.update(turn.get("usage") or {})
        entry.update(usage=dict(usage), turn_attempts=len(turns), path=f"runs/{ident}",
                     first_recorded_time=turns[0]["wall_time"] if turns else None)
        failures = [r for r in lines(folder / "infra.jsonl") if r.get("status") == "invalid_bundle"]
        if failures:
            last = failures[-1]
            entry["failure"] = {k: last.get(k) for k in ("event_id", "at", "app", "status", "message")}
    return entry


def process(output, records, root, source=None, version=None, superseded=False):
    building = source is not None
    raw = source / "batch" if building else None
    data = source if building else output
    freeze = read(data / "freeze.json")
    status = read(data / "status.json")
    task = verify_inputs(freeze, root)
    rubric = load_rubric(task)
    expected = list(slots(freeze))
    original = None if building else read(output / "manifest.json")
    if not building:
        check(original["schema"] == EVIDENCE_SCHEMA and original["task_id"] == task.name, "Wrong manifest")
        version, superseded = original["package_version"], original["superseded"]
    index = dict(schema=EVIDENCE_SCHEMA, task_id=task.name, package_version=version, superseded=superseded,
                 runs=[], missing={})
    inputs = output / "inputs.tar.xz"
    if building:
        known = {raw / rel for _, _, rel, _ in expected}
        check(not any(p.is_symlink() for p in raw.rglob("*")), "Symlink under private batch")
        check(all(p.parent in known for name in ("run.json", "conversation.jsonl", "error.txt", "model.jsonl",
                                                  "turns.jsonl", "judge-votes.jsonl", "grade.json")
                  for p in raw.rglob(name)), "Unexpected attempt. Refusing to omit evidence.")
        save(output / "freeze.json", freeze)
        save(output / "status.json", status)
        pack(source / "inputs", inputs, task, freeze["sha256"])
    unpack(inputs, None, freeze["sha256"], task, inputs=True)
    check(not records.exists() or not any(records.iterdir()), "Extraction requires an empty directory")
    for arm in ARMS:
        (records / arm).mkdir(parents=True)
    archives = set()
    reviewed = []
    for ident, arm, rel, seed in expected:
        folder = records / rel
        missing = not (raw / rel / "run.json").exists() if building else ident in original["missing"]
        has_data = ((raw / rel).exists() if building else
                    (not missing or bool(original["missing"][ident].get("files"))))
        public = {}
        if has_data:
            saved = None if building else (original["missing"][ident] if missing
                                           else original["runs"][len(index["runs"])])
            public = archive_run(output, raw, records, rel, ident, task, building, saved)
            archives.update(public["files"])
        if missing:
            check(not (folder / "run.json").exists(), "Unexpected hidden result")
            entry = audit_missing(folder, ident, arm, seed, task, freeze)
            index["missing"][ident] = entry
        else:
            entry = inspect_run(folder, ident, arm, seed, freeze, task, rubric)
            index["runs"].append(entry)
            if (folder / "grade.prejudge.json").is_file():
                judge = freeze.get("semantic_review", {})
                g = entry["grade"] or {}
                check(judge.get("judge") == g.get("judge") == "codex-cli:gpt-6-astra"
                      and judge.get("votes") == g.get("judge_votes") == 3, "Unfrozen judge")
                check(grade(folder, rubric, write=False) == read(folder / "grade.prejudge.json"),
                      f"{ident} original grade changed")
                reviewed.append(folder)
            elif (entry["grade"] or {}).get("judge"):
                raise ValueError("Missing provisional grade")
        entry.update(public, package_version=version)
    check(archives == {p.relative_to(output).as_posix() for p in (output / "runs").rglob("*") if p.is_file()},
          "Unindexed evidence file")
    check(not reviewed or len(reviewed) == len(index["runs"]), "Mixed adjudicated and unreviewed records")
    results = portable_report(qualify([records / arm for arm in ARMS]))
    generated = {"qualification.json": results}
    before = results
    if reviewed:
        for folder in reviewed:
            (folder / "grade.json").rename(folder / "grade.after.json")
            shutil.copyfile(folder / "grade.prejudge.json", folder / "grade.json")
        try:
            before = portable_report(qualify([records / arm for arm in ARMS]))
            generated["qualification.prejudge.json"] = before
        finally:
            for folder in reviewed:
                (folder / "grade.after.json").replace(folder / "grade.json")
        check(portable_report(qualify([records / arm for arm in ARMS])) == results, "Vote replay drift")
    if building and (raw / "qualification.json").exists():
        check(portable_report(read(raw / "qualification.json")) in [before, results], "Qualification changed")
    for name, value in generated.items():
        if building:
            save(output / name, value)
        else:
            check(read(output / name) == value, "PALE qualification mismatch")
    exits = status["exits"]
    clean = bool(freeze["phase"] in ("validate", "calibrate")
                 and status.get("phase") == freeze["phase"] and status.get("frozen_inputs_verified")
                 and status.get("finished_at") and not index["missing"]
                 and all(exits.get(arm) == 0 for arm in ARMS)
                 and exits.get("qualify") in (int(not qualified(before)), int(not qualified(results)))
                 and all(is_complete(entry) for entry in index["runs"]))
    scored = clean and freeze["phase"] == "validate" and not superseded
    for entry in index["runs"]:
        entry["scored"] = scored
    flagship = bool(qualified(results) and any(m["flagship"] for m in results["models"]))
    index["trial"] = dict(phase=freeze["phase"], complete=clean, scored=scored, qualified=scored and qualified(results),
                          flagship=scored and flagship, adjudicated=len(reviewed),
                          scored_identity=freeze["task_sha256"] if scored else None)
    summary = report(index, freeze, status, results)
    inspect(summary, "summary.md")
    if building:
        (output / "summary.md").write_bytes(summary)
    else:
        check((output / "summary.md").read_bytes() == summary, "Summary mismatch")
    index["files"] = {n: digest(output / n) for n in ["inputs.tar.xz", "summary.md", "freeze.json",
                                                       "status.json", *generated]}
    if building:
        save(output / "manifest.json", index)
    else:
        check(index == original, "Batch manifest mismatch")
        for name in ["manifest.json", "freeze.json", "status.json", *generated]:
            inspect((output / name).read_bytes(), name)
    return index


def prepare(package, task):
    """Let the existing verifier keep auditing exactly its scripted records."""
    script = package / "adapter/evidence.py"
    body = script.read_text()
    if "control-manifest.json" in body:
        return
    if task == "school-voice":
        old = 'original = read(manifest)'
        new = 'original = read(output / "control-manifest.json" if (output / "control-manifest.json").exists() else manifest)'
    elif task == "whale-dungarees":
        old = "MANIFEST = EVIDENCE / 'manifest.json'"
        new = "MANIFEST = EVIDENCE / 'control-manifest.json'\nif not MANIFEST.exists():\n    MANIFEST = EVIDENCE / 'manifest.json'"
    else:
        old = 'index = read(output / "manifest.json")'
        new = ('control = output / "control-manifest.json"\n'
               '    index = read(control if control.exists() else output / "manifest.json")')
    check(body.count(old) == 1, "Unexpected control verifier")
    text = body.replace(old, new)
    compile(text, str(script), "exec")
    script.write_text(text)


def combined(package, task, merge):
    evidence = package / "demo" / task / "evidence"
    main = evidence / "manifest.json"
    control = evidence / "control-manifest.json"
    check("control-manifest.json" in (package / "adapter/evidence.py").read_text(), "Run --prepare-controls first")
    if merge and not control.exists():
        check(not any(r["run_type"] in ARMS for r in read(main)["runs"]), "Expected an original control index")
        shutil.copyfile(main, control)
    index = read(control)
    check(index["task_id"] == task and index["schema"] == EVIDENCE_SCHEMA, "Wrong control index")
    entries = index["runs"]
    check(all(r["run_type"] not in ARMS and not r["scored"] for r in entries), "Model files in control index")
    snapshots = index["model_batches"] = {}
    index["control_manifest_sha256"] = digest(control)
    scored = []
    for folder in sorted((evidence / "model-batches").iterdir()):
        if folder.name == ".DS_Store":
            continue
        check(folder.is_dir() and not folder.is_symlink() and safe(folder.name), "Unsafe batch path")
        source = folder / "manifest.json"
        batch = read(source)
        check(batch["schema"] == EVIDENCE_SCHEMA and batch["task_id"] == task, "Batch task mismatch")
        check(all(safe(k) and digest(folder / k) == v for k, v in batch["files"].items()), "Batch metadata changed")
        prefix = folder.relative_to(evidence).as_posix() + "/"
        snapshots[folder.name] = dict(manifest=prefix + "manifest.json", sha256=digest(source), **batch["trial"])
        if batch["trial"]["scored"]:
            scored.append(folder.name)
            verify_inputs(read(folder / "freeze.json"), package)
        for run in [*batch["runs"], *batch["missing"].values()]:
            row = {**run, "batch": folder.name, "run_id": folder.name + "-" + run["run_id"]}
            if row.get("path"):
                row["path"] = prefix + row["path"]
            if row.get("files"):
                row["files"] = {prefix + rel: value for rel, value in row["files"].items()}
            entries.append(row)
    check(snapshots and len(scored) <= 1, "Expected model batches with at most one scored validation")
    index["scored_batch"] = scored[0] if scored else None
    index["scope"] = "Scripted controls and all model attempts. See scored_batch and the per-run scored flags."
    check(len({r["run_id"] for r in entries}) == len(entries), "Run id collision")
    for row in entries:
        for rel, expected in row.get("files", {}).items():
            check(safe(rel) and digest(evidence / rel) == expected, "Bad record checksum " + rel)
    if merge:
        save(main, index)
    else:
        check(read(main) == index, "Combined evidence index changed")
    print("Indexed", len(entries), "attempts. Scored batch", index["scored_batch"])


def main():
    cli = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    cli.add_argument("raw", type=Path, nargs="?")
    cli.add_argument("--package", type=Path, default=Path(__file__).resolve().parents[1])
    cli.add_argument("--output", type=Path, help="Path of a single public batch")
    cli.add_argument("--source-root", type=Path, help="Trusted package with matching frozen inputs")
    cli.add_argument("--version", help="Package version override for a previous revision")
    cli.add_argument("--superseded", action="store_true", help="Keep all runs as historical, outside current scoring")
    cli.add_argument("--require-qualified", action="store_true")
    cli.add_argument("--require-flagship", action="store_true")
    mode = cli.add_mutually_exclusive_group()
    mode.add_argument("--verify", action="store_true")
    mode.add_argument("--extract", type=Path, help="Verify and keep canonical PALE records")
    mode.add_argument("--restore-inputs", type=Path, help="Extract the frozen code without executing it")
    mode.add_argument("--prepare-controls", action="store_true", help="Enable separate control and combined indexes")
    mode.add_argument("--merge", action="store_true", help="Update the combined evidence manifest")
    mode.add_argument("--check-index", action="store_true", help="Check all archives against the combined index")
    a = cli.parse_args()
    package = a.package.resolve()
    meta = read(package / "manifest.json")
    task = meta["tasks"][0]["id"]
    if a.prepare_controls:
        return prepare(package, task)
    if a.merge or a.check_index:
        return combined(package, task, a.merge)
    if not a.output:
        cli.error("Provide --output and either the raw trial root, --verify or --extract")
    output = a.output.resolve()
    if a.restore_inputs:
        check(digest(output / "inputs.tar.xz") == read(output / "manifest.json")["files"]["inputs.tar.xz"],
              "Inputs archive changed")
        unpack(output / "inputs.tar.xz", a.restore_inputs, read(output / "freeze.json")["sha256"], None, True)
        return
    with TemporaryDirectory() as tmp:
        records = a.extract or Path(tmp)
        if a.verify or a.extract:
            check(not a.raw and not a.superseded, "Verification reads an existing batch")
            result = process(output, records, (a.source_root or package).resolve())
        elif a.raw:
            source = a.raw.resolve()
            check(read(source / "freeze.json")["task_id"] == task, "Batch belongs to another task")
            check(not output.exists(), "Use a fresh export directory")
            output.parent.mkdir(exist_ok=True, parents=True)
            with TemporaryDirectory(dir=output.parent) as stage:
                staged = Path(stage) / "public"
                staged.mkdir()
                result = process(staged, records, (a.source_root or source / "inputs").resolve(), source,
                                 a.version or meta["package_version"], a.superseded)
                staged.rename(output)
        else:
            cli.error("Give a private batch directory, --verify or --extract")
    check(result["task_id"] == task, "Different task")
    for r in result["runs"]:
        g = r["grade"] or {}
        print(r["run_id"], r["status"], g.get("score"), g.get("items"), g.get("gates"))
    print("Missing:", sorted(result["missing"]), result["trial"])
    return int((a.require_qualified and not result["trial"]["qualified"]) or
               (a.require_flagship and not result["trial"]["flagship"]))


if __name__ == "__main__":
    raise SystemExit(main())
