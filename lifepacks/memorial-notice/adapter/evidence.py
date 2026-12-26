"""Package or check native PALE handin records. Run from the LifePack root.

    python adapter/evidence.py /path/to/handin
    python adapter/evidence.py --verify
    python adapter/evidence.py --extract /path/to/new/directory

Extraction checks archive and file hashes, verifies Core's audit via the runner's
evidence_entry, and regrades completed records using this package's rubric.
Only the paths in launch metadata may change. Reject other suspicious content
for manual review instead of altering the agent's transcript or tool results.
"""
import argparse
import gzip
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import re
import shlex
import tarfile
from tempfile import TemporaryDirectory

from pale_runner.verify import verify as audit_record
from pale_runner.grading import grade, load_rubric
from pale_runner.lifepack import EVIDENCE_SCHEMA, evidence_entry
from pale_runner.world import task_digest

ROOT = Path(__file__).resolve().parents[1]
TASK = "memorial-notice"
EVIDENCE = ROOT / "demo" / TASK / "evidence"
PUBLIC_NAME = re.compile(r"[a-zA-Z0-9_][a-zA-Z0-9._-]*")
# This synthetic task uses only reserved .example domains and text records.
PRIVATE = re.compile(
    rb"~/|/(?:Users|home|root|private|tmp|var|opt|Volumes|mnt|usr)/|[A-Z]:\\+Users\\|"
    rb"-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:sk-|ghp_|github_pat_)[A-Za-z0-9_-]{20,}|"
    rb"bearer\s+[A-Za-z0-9._-]{12,}|(?:api[_-]?key|access[_-]?token|secret|password)"
    rb"['\" ]*[:=]\s*['\"]?[A-Za-z0-9._-]{8,}|"
    rb"[\w.+-]+@(?![\w.-]+\.example\b)[\w.-]+\.[A-Z]{2,}", re.I)


def check(ok, message):
    if not ok:
        raise ValueError(message)


def encoded(obj):
    return (json.dumps(obj, ensure_ascii=False, indent=2) + "\n").encode()


def read(path):
    return json.loads(path.read_bytes())


def inspect_text(data, name):
    data.decode("utf-8")
    # PALE may shorten an earlier tool result in the next prompt, even
    # partway through a synthetic address. Only recognize the runner's
    # truncation marker and an actual prefix of an address in the seed.
    scan = data
    if name == "model.jsonl":
        seed = read(ROOT / "tasks" / TASK / "environment/workspace/mail/seed.json")
        senders = {m["from"].encode() for m in seed["messages"] if m["from"].endswith(".example")}
        def expand(match):
            return next((s for s in senders if s.startswith(match[0])), match[0])
        scan = re.sub(rb"[\w.+-]+@[\w.-]+\.ex(?:a(?:m(?:p(?:l)?)?)?)?"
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
            obj[key] = Path(value).name
            changed.append(field)
    return (encoded(run) if changed else data), changed


def find_runs(source):
    """Use short stable ids, never the runner's host-derived agent folder name."""
    seen = set()
    for path in sorted(source.rglob("run.json")):
        folder = path.parent
        group = folder.relative_to(source).parts[0]
        summary = read(path)
        if group == "validation" or folder.parent == source and (summary["agent"].startswith("reference:") or summary["agent"] == "nothing"):
            kind = "reference" if summary["agent"] == "reference:reference" else "grader-validation"
            ident = folder.name
        else:
            kind = "hinted" if summary["hinted"] else "unhinted"
            check(group == kind and folder.name.isdigit(), "Unexpected handin run layout")
            ident = f"{kind}-{int(folder.name):02}"
        check(ident not in seen and PUBLIC_NAME.fullmatch(ident), "Invalid or repeated run id")
        seen.add(ident)
        yield ident, kind, folder
    check(seen, "No native run records found")
    for path in source.rglob("conversation.jsonl"):
        check((path.parent / "run.json").is_file(), "Incomplete handin record without run.json")


def pack_run(folder, dest):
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
                if name == "run.json":
                    public, fields = portable_summary(data)
                    if fields:
                        changes = {"fields": fields, "original_sha256": sha256(data).hexdigest()}
                    data = public
                inspect_text(data, name)
                members[name] = sha256(data).hexdigest()
                info = tarfile.TarInfo(name)
                info.size = len(data)
                tar.addfile(info, BytesIO(data))
    return members, changes


def unpack_run(archive, folder, members):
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
            inspect_text(data, name)
            path = folder / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
    check(not remaining, "Archive is missing files")


def metadata(folder, ident, kind, digest, rubric):
    check(all(c.ok for c in audit_record(folder)), f"{ident} failed PALE verification")
    entry = evidence_entry(TASK, ident, folder, kind)
    check(entry["task_sha256"] == digest, f"{ident} was collected on a different task revision")
    if entry["grade"] is not None:
        check(grade(folder, rubric, write=False) == read(folder / "grade.json"),
              f"{ident} did not reproduce the recorded grade")
    return entry


def build(source, output, task, *, superseded=False):
    check(not (output / "manifest.json").exists() and not (output / "runs").exists(),
          "Evidence already exists. Use a fresh --output folder to avoid overwriting it.")
    version_file = ROOT / "manifest.json"
    version = read(version_file).get("package_version") if version_file.exists() else None
    index = {"schema": EVIDENCE_SCHEMA, "task_id": TASK, "runs": []}
    digest, rubric = task_digest(task), load_rubric(task)
    output.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=output) as tmp:
        stage = Path(tmp)
        for ident, kind, folder in find_runs(source):
            archive = f"runs/{ident}/record.tar.gz"
            members, changes = pack_run(folder, stage / archive)
            # Generate PALE's index from exactly the files a reviewer recovers.
            restored = stage / "check" / ident
            unpack_run(stage / archive, restored, members)
            entry = metadata(restored, ident, kind, digest, rubric)
            entry.update(package_version=version or "0.1.0",
                         scored=not superseded and kind in ("unhinted", "hinted"),
                         files={archive: sha256((stage / archive).read_bytes()).hexdigest()},
                         member_sha256=members, run_json_redactions=changes)
            index["runs"].append(entry)
        data = encoded(index)
        inspect_text(data, "manifest.json")
        (stage / "manifest.json").write_bytes(data)
        (stage / "runs").rename(output / "runs")
        (stage / "manifest.json").rename(output / "manifest.json")
    return index


def verify(output, dest, task):
    control = output / "control-manifest.json"
    index = read(control if control.exists() else output / "manifest.json")
    check(index["schema"] == EVIDENCE_SCHEMA and index["task_id"] == TASK and index["runs"],
          "Wrong or empty evidence manifest")
    check(not dest.exists() or not any(dest.iterdir()), "Extraction requires an empty directory")
    digest, rubric = task_digest(task), load_rubric(task)
    expected = set()
    for entry in index["runs"]:
        ident = entry["run_id"]
        check(PUBLIC_NAME.fullmatch(ident), "Unsafe run id")
        archive = f"runs/{ident}/record.tar.gz"
        path = output / archive
        expected.add(path)
        check(entry["files"] == {archive: sha256(path.read_bytes()).hexdigest()},
              f"{ident} archive checksum mismatch")
        unpack_run(path, dest / ident, entry["member_sha256"])
        actual = metadata(dest / ident, ident, entry["run_type"], digest, rubric)
        check(all(entry[k] == value for k, value in actual.items()), f"{ident} metadata mismatch")
    check(expected == {p for p in (output / "runs").rglob("*") if p.is_file()},
          "Unindexed files in evidence/runs")
    return index


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("handin", type=Path, nargs="?")
    parser.add_argument("--output", type=Path, default=EVIDENCE, help="Evidence directory to build or verify")
    parser.add_argument("--task", type=Path, default=ROOT / "tasks" / TASK, help="Exact task used by the runner")
    parser.add_argument("--verify", action="store_true", help="Verify without keeping extracted records")
    parser.add_argument("--superseded", action="store_true", help="Archive grades outside the current scored batch")
    parser.add_argument("--extract", type=Path, help="Verify and keep the records here")
    args = parser.parse_args()
    if args.verify or args.extract:
        if args.handin:
            parser.error("Verification reads --output, not a handin directory")
        with TemporaryDirectory() as tmp:
            index = verify(args.output, args.extract or Path(tmp), args.task)
    elif args.handin:
        index = build(args.handin, args.output, args.task, superseded=args.superseded)
    else:
        parser.error("Supply a handin directory, --verify or --extract")
    for run in index["runs"]:
        print(run["run_id"], run["status"], "redacted launch fields:",
              ", ".join(run["run_json_redactions"].get("fields", [])) or "none")
    errors = sum(run["infrastructure_error"] for run in index["runs"])
    print(f"{len(index['runs'])} records, {errors} infrastructure errors")
    return int(bool(errors))


if __name__ == "__main__":
    raise SystemExit(main())
