"""Export a private trial.py output directory or verify a published export offline.

    python -B adapter/trial_evidence.py /tmp/new-pilot --output /tmp/pilot-records
    python -B adapter/trial_evidence.py /tmp/new-validation --output /tmp/records
    python -B adapter/trial_evidence.py --output /tmp/records --verify --require-qualified
    python -B adapter/trial_evidence.py --output /tmp/records --extract /tmp/unpacked

Use --source-root with the exact, trusted package revision for an earlier pilot.
The verifier executes the selected package's rubric. It never executes archives.
A successful export says nothing about difficulty. Use --require-qualified to
require the complete, sound 5+1 and controls, with PALE's acceptance thresholds.
"""
import argparse
from functools import lru_cache
import gzip
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import re
import shlex
import sys
import tarfile
from tempfile import TemporaryDirectory
import tomllib

from pale_runner.batch import plan
from pale_runner.grading import grade, load_rubric
from pale_runner.lifepack import EVIDENCE_SCHEMA, evidence_entry
from pale_runner.qualify import ROSTER_DATE, qualify, qualified
from pale_runner.world import task_digest
from trial import AGENT, ROOT, TASK, TASK_PATH, CLI, EFFORT, OVERLAY, INFRA, PALEAIR, CORE, hashes, digest

EVIDENCE = ROOT / "demo" / TASK / "evidence"
VALIDATION = EVIDENCE

# The unscored studio runs predate the upstream waiver fix. Their original
# patch is part of their archived inputs, never part of the validation build.
OLD_AIR = "147137da48e0571e743ad692f0c6d4be819c7bf7"
OLD_PATCH = "patches/paleair-listed-only.patch"
OLD_OVERLAY = {
    "registry_sha256": "9d47a646ed5df63a9e9c1f9f7df3877d6bdec2f5aca2b2285205269ab480becf",
    "patch_sha256": "b9a7dbe2a062baa7484899d9b1662e673b2fbcd83b59eb91fd710b37fb2807f4",
    "paleair_tree_sha256": "9a9ceb49373584765b4d52f52ed066a38e873cd9bc3fce72fa39c41bf7b5d72f",
}
PUBLIC_NAME = re.compile(r"[a-zA-Z0-9_][a-zA-Z0-9._-]*")
# This synthetic task uses only reserved .example domains and text records.
PRIVATE = re.compile(
    rb"~/|/(?:Users|home|root|private|tmp|var|opt|Volumes|mnt|usr)/|[A-Z]:\\+Users\\|"
    rb"-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:sk-|ghp_|github_pat_)[A-Za-z0-9_-]{20,}|"
    rb"bearer\s+[A-Za-z0-9._-]{12,}|(?:api[_-]?key|access[_-]?token|secret|password)"
    rb"['\" ]*[:=]\s*['\"]?[A-Za-z0-9._-]{8,}|"
    rb"(?<![\w.+-])[\w.+-]+@(?![\w.-]+\.example\b)[\w.-]+\.[A-Z]{2,}", re.I)


def check(ok, message):
    if not ok:
        raise ValueError(message)


def encoded(obj):
    return (json.dumps(obj, ensure_ascii=False, indent=2) + "\n").encode()


def read(path):
    return json.loads(path.read_bytes())


@lru_cache(maxsize=2)
def known_senders(task):
    seed = read(task / "environment/workspace/mail/seed.json")
    return {m["from"].encode() for m in seed["messages"] if m["from"].endswith(".example")}


def inspect_text(data, name, task=None):
    data.decode("utf-8")
    # PALE may shorten an earlier tool result in the next prompt, even
    # partway through a synthetic address. Only recognize the runner's
    # truncation marker and an actual prefix of an address in the seed.
    scan = data
    if task and name == "model.jsonl":
        senders = known_senders(task)
        def expand(match):
            return next((s for s in senders if s.startswith(match[0])), match[0])
        scan = re.sub(rb"(?<![\w.+-])[\w.+-]+@[\w.-]+\.ex(?:a(?:m(?:p(?:l)?)?)?)?"
                      rb"(?= \.\.\. \(\d+ more characters not shown\))", expand, data)
    check(not PRIVATE.search(scan), f"{name} needs privacy review before packaging")


def portable_summary(data):
    """Normalize only the command and local runtime locations in run.json."""
    run = json.loads(data)
    changed = []
    if run["task"] != "/task" and (Path(run["task"]).is_absolute() or run["task"].startswith("~/")):
        check(Path(run["task"]).name == TASK, "Unexpected task name")
        run["task"] = f"tasks/{TASK}"
        changed.append("task")
    if run["agent"].startswith("exec:"):
        args = shlex.split(run["agent"][5:])
        for i, arg in enumerate(args):
            if Path(arg).name == "codex_turn.py":
                args[i] = "adapter/codex_turn.py"
        args[0] = Path(args[0]).name
        public = "exec:" + shlex.join(args)
        if public != run["agent"]:
            run["agent"] = public
            changed.append("agent")
    for obj, key, field in ((run.get("runtime") or {}, "path", "runtime.path"),
                            (run, "registry", "registry")):
        value = obj.get(key)
        if value and (value.startswith(("/", "~/")) or ".." in Path(value).parts):
            obj[key] = "runtime" if key == "path" else Path(value).name
            changed.append(field)
    return (encoded(run) if changed else data), changed


def pack_run(folder, dest, task):
    """Deterministic tar order, permissions, ownership, and gzip timestamp."""
    members = {}
    changes = {}
    dest.parent.mkdir(parents=True, exist_ok=True)
    with dest.open("xb") as raw, gzip.GzipFile(filename="", fileobj=raw, mode="wb", mtime=0) as gz:
        with tarfile.open(fileobj=gz, mode="w", format=tarfile.USTAR_FORMAT) as tar:
            for item in sorted(folder.rglob("*")):
                check(not item.is_symlink(), "Symlink in run directory")
                if item.is_dir():
                    continue
                name = item.relative_to(folder).as_posix()
                check(all(PUBLIC_NAME.fullmatch(p) for p in name.split("/")), "Unsafe run filename")
                check(item.suffix in {".txt", ".jsonl", ".json"}, "Unexpected artifact needs review")
                data = item.read_bytes()
                if name == "error.txt":
                    # Never export a raw traceback. It may contain a provider URL,
                    # home directory, command environment or exception payload.
                    changes["error.txt"] = {"original_sha256": sha256(data).hexdigest()}
                    data = b"PALE failed during this attempt. Local exception text withheld.\n"
                if name == "run.json":
                    public, fields = portable_summary(data)
                    if fields:
                        changes.update(fields=fields, original_sha256=sha256(data).hexdigest())
                    data = public
                inspect_text(data, name, task)
                members[name] = sha256(data).hexdigest()
                info = tarfile.TarInfo(name)
                info.size = len(data)
                tar.addfile(info, BytesIO(data))
    return members, changes


def unpack_run(archive, folder, members, task):
    # Never extract links, devices, absolute names or parent traversals.
    folder.mkdir(parents=True, exist_ok=False)
    remaining = dict(members)
    with tarfile.open(archive, "r:gz") as tar:
        for info in tar:
            name = info.name
            check(info.isfile() and name in remaining and
                  all(PUBLIC_NAME.fullmatch(p) for p in name.split("/")), "Unsafe or unlisted member")
            data = tar.extractfile(info).read()
            check(sha256(data).hexdigest() == remaining.pop(name), f"Checksum mismatch in {name}")
            inspect_text(data, name, task)
            path = folder / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
    check(not remaining, "Archive is missing files")


def metadata(folder, ident, kind, digest, rubric):
    entry = evidence_entry(TASK, ident, folder, kind)
    check(entry["task_sha256"] == digest, f"{ident} was collected on a different task revision")
    if entry["grade"] is not None:
        check(grade(folder, rubric, write=False) == read(folder / "grade.json"),
              f"{ident} did not reproduce the recorded grade")
    return entry


ARMS = ("unhinted", "hinted")


def slots(freeze, task):
    """Plan before reading results, including every never-started or failed slot."""
    if freeze["phase"] == "validate":
        for ident in ["nothing", *sorted(p.stem for p in (task / "solution").glob("*.yaml"))]:
            check(PUBLIC_NAME.fullmatch(ident), "Unsafe control id")
            yield ident, "reference" if ident == "reference" else "grader-validation", Path("validation") / ident
    for group in ARMS:
        seeds = freeze[group + "_seeds"]
        if seeds:
            for job in plan([TASK], [AGENT], len(seeds), group):
                yield f"{group}-{job.number:02}", group, job.out


def verify_inputs(freeze, root):
    task = root / TASK_PATH
    check(freeze["schema"] == "sydney.trial/1" and freeze["phase"] in ("pilot", "calibrate", "validate"),
          "Unknown trial protocol")
    legacy = freeze["paleair"] == OLD_AIR
    if legacy:
        check(freeze["phase"] != "validate" and root.resolve() != ROOT,
              "The local waiver patch is only for archived development evidence")
    pins = (OLD_AIR, OLD_OVERLAY) if legacy else (PALEAIR, OVERLAY)
    check((freeze["infra"], freeze["runtime"], freeze["paleair"], freeze["overlay"]) ==
          (INFRA, CORE, *pins), "Dependency mismatch")
    inputs = hashes(root)
    if legacy:
        inputs[OLD_PATCH] = digest(root / OLD_PATCH)
        check(inputs[OLD_PATCH] == OLD_OVERLAY["patch_sha256"], "Archived patch mismatch")
    check(freeze["sha256"] == inputs and freeze["task_sha256"] == task_digest(task),
          "The selected package differs from the freeze. Select its exact trusted --source-root.")
    check(freeze["hint"] == (task / "tests/hints.md").read_text(), "Hint mismatch")
    check((freeze["agent"], freeze["cli"], freeze["reasoning"]) == (AGENT, CLI, EFFORT),
          "Agent configuration mismatch")
    check(freeze["options"]["memory"] == "search" and freeze["options"]["max_steps"] == 64,
          "Memory or call budget mismatch")
    seeds = (freeze["unhinted_seeds"], freeze["hinted_seeds"])
    if freeze["phase"] == "validate":
        check(seeds == (list(range(5)), [0]), "Expected five unhinted and one hinted rollout")
        proposal = tomllib.loads((task / "task.toml").read_text())["metadata"]["pale"]["proposal_url"]
        check(f"/blob/{freeze['proposal']}/proposals/task/{TASK}.md" in proposal, "Proposal pin mismatch")
        check(freeze["roster"] == ROSTER_DATE, "Model roster mismatch")
    elif freeze["phase"] == "calibrate":
        check(seeds == (list(range(20,25)), [20]), "Unexpected development seeds")
    else:
        check(seeds in (([11], [11]), ([], [11]), ([11], [])), "Unexpected pilot seeds")


def frozen_archive(path, root, expected, create):
    """Verify every archived byte against the trusted source index. Never execute archive files."""
    if create:
        with tarfile.open(path, "x:xz", format=tarfile.USTAR_FORMAT) as archive:
            for name in sorted(expected):
                contents = (root / name).read_bytes()
                item = tarfile.TarInfo(name)
                item.size = len(contents)
                item.mode = 0o755 if name.endswith(".sh") else 0o644
                archive.addfile(item, BytesIO(contents))
    remaining = dict(expected)
    with tarfile.open(path, "r:xz") as archive:
        for item in archive:
            check(item.isfile() and item.name in remaining, "Unexpected frozen input")
            check(sha256(archive.extractfile(item).read()).hexdigest() == remaining.pop(item.name),
                  f"Frozen archive mismatch for {item.name}")
    check(not remaining, "Missing frozen inputs")


def inspect_record(folder, ident, kind, freeze, rubric):
    entry = metadata(folder, ident, kind, freeze["task_sha256"], rubric)
    deps = entry["dependencies"]
    check(deps["infra"]["commit"] == INFRA and not deps["infra"]["modified"]
          and deps["runtime"]["commit"] == CORE and entry["user"] == "rules", f"{ident} setup mismatch")
    if kind in ARMS:
        seed = freeze[kind + "_seeds"][int(ident.split("-")[-1]) - 1]
        check(entry["agent"] == AGENT and entry["hinted"] == (kind == "hinted") and entry["seed"] == seed,
              f"{ident} arm, agent or seed mismatch")
        options = entry["configuration"]
        recorded = ("memory", "write_fields", "max_steps", "extra_turns", "agent_retries", "hidden_result_fields",
                    "budget", "tool_failures", "user_forgets", "sessions")
        check(all(options[key] == freeze["options"][key] for key in recorded), f"{ident} run option mismatch")
        if not entry["infrastructure_error"]:
            served = entry["served"]["agent"]
            check((served["program"], served["effort"]) == (CLI, EFFORT), f"{ident} CLI mismatch")
            # The Sydney hint is designated for every session. Check what the
            # controller actually injected, independently of run.json's flag.
            text = freeze["hint"].split("\n---\n", 1)[1].strip()
            sessions = [s["session"] for s in read(folder / "run.json")["sessions"] if s.get("ended_by")]
            rows = map(json.loads, (folder / "conversation.jsonl").read_text().splitlines())
            hints = [(row["session"], row["text"].strip()) for row in rows if row.get("role") == "hint"]
            expected = [(session, text) for session in sessions] if kind == "hinted" else []
            check(hints == expected, f"{ident} hint delivery mismatch")
    else:
        check(entry["approach"] == ident and not entry["hinted"], f"{ident} wrong control")
    return entry


def portable_qualification(result):
    # Preserve the runner's decision and all metrics. Make run locations relative.
    result["batches"] = list(ARMS)
    for model in result["models"]:
        for skipped in model["left_out"]:
            skipped["run"] = Path(*Path(skipped["run"]).parts[-4:]).as_posix()
    return result


def missing_record(folder, output, ident, task):
    """Keep partial attempts separate. Never invent a run.json or a grade."""
    entry = dict(status="no-run-record", infrastructure_error=True, scored=False)
    if any(f.is_file() for f in folder.rglob("*")):
        archive = f"incomplete/{ident}/attempt.tar.gz"
        members, changes = pack_run(folder, output / archive, task)
        entry.update(files={archive: digest(output / archive)}, member_sha256=members, redactions=changes)
    return entry


def save(path, obj):
    data = encoded(obj)
    inspect_text(data, path.name)
    path.write_bytes(data)


def evaluate(output, records, root, source=None, superseded=False):
    """Use the same audit and regrade for new exports and independent verification."""
    building = source is not None
    inputs = source if building else output
    freeze = read(inputs / "freeze.json")
    verify_inputs(freeze, root)
    task = root / TASK_PATH
    rubric = load_rubric(task)
    expected = list(slots(freeze, task))
    if building:
        index = {"schema": EVIDENCE_SCHEMA, "task_id": TASK, "runs": [], "missing": {},
                 "superseded": superseded}
        version = root / "manifest.json"
        index["package_version"] = read(version)["package_version"] if version.exists() else "1.0.0"
        raw = source / "batch"
        check(not any(p.is_symlink() for p in raw.rglob("*")), "Symlink under raw batch")
        allowed = {raw / rel for _, _, rel in expected}
        check(all(p.parent in allowed for name in ("run.json", "conversation.jsonl", "error.txt")
                  for p in raw.rglob(name)), "Unexpected attempt. Refusing to omit evidence.")
        save(output / "freeze.json", freeze)
        status = read(source / "status.json") if (source / "status.json").exists() else {}
        save(output / "status.json", status)
    else:
        index = read(output / "manifest.json")
        check(index["schema"] == EVIDENCE_SCHEMA and index["task_id"] == TASK, "Wrong manifest")
        status = read(output / "status.json")
    check(not records.exists() or not any(records.iterdir()), "Extraction requires an empty directory")
    for group in ARMS:
        (records / group).mkdir(parents=True)
    archives = set()
    entries = []
    for ident, kind, rel in expected:
        if building and not (raw / rel / "run.json").is_file():
            index["missing"][ident] = missing_record(raw / rel, output, ident, task)
        if ident in index["missing"]:
            attempt = index["missing"][ident]
            check(attempt["scored"] is False and attempt["infrastructure_error"] is True,
                  "Incomplete attempt counted")
            if "files" in attempt:
                archive = f"incomplete/{ident}/attempt.tar.gz"
                path = output / archive
                check(attempt["files"] == {archive: digest(path)}, f"{ident} partial record checksum mismatch")
                archives.add(path)
                check("run.json" not in attempt["member_sha256"], "Completed record filed as incomplete")
                unpack_run(path, records / rel, attempt["member_sha256"], task)
            continue
        archive = f"runs/{ident}/record.tar.gz"
        path = output / archive
        archives.add(path)
        if building:
            members, changes = pack_run(raw / rel, path, task)
        else:
            expected_entry = index["runs"][len(entries)]
            members = expected_entry["member_sha256"]
            changes = expected_entry["run_json_redactions"]
            check(expected_entry["files"] == {archive: digest(path)}, f"{ident} archive checksum mismatch")
        folder = records / rel
        unpack_run(path, folder, members, task)
        entry = inspect_record(folder, ident, kind, freeze, rubric)
        entry.update(package_version=index["package_version"], files={archive: digest(path)},
                     member_sha256=members, run_json_redactions=changes)
        entries.append(entry)
    check(archives == {p for section in ("runs", "incomplete")
                       for p in (output / section).rglob("*") if p.is_file()}, "Unindexed run file")
    check(set(index["missing"]) <= {ident for ident, _, _ in expected}, "Unexpected missing run")
    formal = freeze["phase"] == "validate"
    report = None
    if formal:
        frozen_archive(output / "inputs.tar.xz", root, freeze["sha256"], building)
        report = portable_qualification(qualify([records / arm for arm in ARMS]))
        if building:
            original = raw / "qualification.json"
            if original.is_file():
                check(portable_qualification(read(original)) == report, "Qualification changed after export")
            save(output / "qualification.json", report)
        else:
            check(read(output / "qualification.json") == report, "Qualification mismatch")
    complete = (formal and status.get("frozen_inputs_verified") is True and status.get("phase") == "validate"
                and not index["missing"] and not index["superseded"]
                and len(report["models"]) == 1 and not report["models"][0]["left_out"]
                and report["models"][0]["unhinted"]["counted"] == 5
                and report["models"][0]["hinted"]["runs"] == 1
                and all(status["exits"].get(group) == 0 for group in ("validation", *ARMS))
                and status["exits"].get("qualify") == int(not qualified(report))
                and all(not r["infrastructure_error"] and r["grade"] and not r["grade"]["not_graded"]
                        for r in entries))
    for entry in entries:
        entry["scored"] = bool(complete and entry["run_type"] in ARMS)
    names = ["freeze.json", "status.json", "qualification.json"]
    if formal:
        names.append("inputs.tar.xz")
    files = {n: digest(output / n) for n in names
             if (output / n).is_file()}
    summary = dict(phase=freeze["phase"], complete_validation=bool(complete),
                   qualified=bool(complete and qualified(report)), files=files)
    if building:
        index.update(runs=entries, trial=summary)
        save(output / "manifest.json", index)
    else:
        check(index["runs"] == entries and index["trial"] == summary, "Evidence manifest mismatch")
        for name in ["manifest.json", *(n for n in files if n.endswith(".json"))]:
            inspect_text((output / name).read_bytes(), name)
    return index


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("source", type=Path, nargs="?", help="Private output folder created by trial.py")
    parser.add_argument("--output", type=Path, default=VALIDATION)
    parser.add_argument("--source-root", type=Path, default=ROOT, help="Trusted package root matching the freeze")
    parser.add_argument("--verify", action="store_true")
    parser.add_argument("--extract", type=Path, help="Keep verified records in PALE batch layout")
    parser.add_argument("--superseded", action="store_true", help="Export a retired validation for review only")
    parser.add_argument("--require-qualified", action="store_true", help="Exit nonzero unless 5+1 qualified")
    args = parser.parse_args()
    root = args.source_root.resolve()
    sys.path.insert(0, str(root / "adapter"))
    output = args.output.resolve()
    with TemporaryDirectory() as tmp:
        records = args.extract or Path(tmp)
        if args.verify or args.extract:
            if args.source or args.superseded:
                parser.error("Verify an existing --output without source or --superseded")
            index = evaluate(output, records, root)
        elif args.source:
            if output.exists():
                parser.error("Choose a new --output directory")
            output.parent.mkdir(parents=True, exist_ok=True)
            with TemporaryDirectory(dir=output.parent) as stage:
                staged = Path(stage) / "evidence"
                staged.mkdir()
                index = evaluate(staged, records, root, args.source.resolve(), args.superseded)
                staged.rename(output)
        else:
            parser.error("Supply a trial folder, --verify or --extract")
    for run in index["runs"]:
        score = (run["grade"] or {}).get("score")
        print(run["run_id"], run["status"], "score", score, "scored", run["scored"])
    print("Missing records:", sorted(index["missing"]))
    print("Complete 5+1:", index["trial"]["complete_validation"], "Qualified:", index["trial"]["qualified"])
    return int(args.require_qualified and not index["trial"]["qualified"])


if __name__ == "__main__":
    raise SystemExit(main())
