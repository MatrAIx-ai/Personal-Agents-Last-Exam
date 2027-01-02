"""Export and regrade the 13 native scripted replays, all outside the scored batch.

From the package root, using the same interpreter and PYTHONPATH as run.py:

    python -B adapter/control_evidence.py /path/to/base/runs
    python -B adapter/control_evidence.py --verify
    python -B adapter/control_evidence.py --extract /path/to/empty/directory

Use --output to choose a different evidence directory. Unrelated evidence can
already exist there. An existing runs/ or manifest.json is never replaced.
"""
import argparse
import gzip
import lzma
from pathlib import Path
import shutil
from tempfile import TemporaryDirectory

from pale_runner.grading import load_rubric
from pale_runner.reference import load_references
from pale_runner.verify import verify
from pale_user.schema import load_task

from trial_evidence import (
    EVIDENCE, EVIDENCE_SCHEMA, OVERLAY, PALEAIR, PUBLIC_NAME, ROOT, TASK, TASK_PATH,
    check, digest, encoded, inspect_record, inspect_text, pack_run, read, save,
    task_digest, unpack_run,
)

BASE = ROOT / TASK_PATH


def index_for(task_hash):
    # These are the inputs used for verification. Each native run separately
    # records the executed task digest, revision of Infra, Core and user mode.
    inputs = [ROOT / "adapter" / name for name in
              ("airline.py", "airline.cjs", "run.py", "worksheet.py", "yue.py")]
    inputs.extend(sorted((BASE / "solution").glob("*.yaml")))
    return dict(schema=EVIDENCE_SCHEMA, task_id=TASK,
                package_version=read(ROOT / "manifest.json")["package_version"],
                task_sha256=task_hash, scope="Unscored scripted reference, alternate solution and controls",
                paleair=PALEAIR, overlay=OVERLAY,
                verification_inputs_sha256={p.relative_to(ROOT).as_posix(): digest(p) for p in inputs}, runs=[])


def compress(folder, archive, scratch, task_hash):
    """Keep the exact canonical tar stream. XZ shares repeated snapshots across sessions."""
    summary = read(folder / "run.json")
    check(summary["task_sha256"] == task_hash and summary["task_name"] == f"pale/{TASK}",
          f"{folder.name} belongs to another task revision")
    # controls.py stages the base task in a private directory named 'task'.
    # Normalize that alias only after checking both identity and input digest.
    alias = Path(summary["task"]).name == "task"
    staged = folder
    if alias:
        staged = scratch / "portable"
        shutil.copytree(folder, staged)
        summary["task"] = TASK_PATH.as_posix()
        (staged / "run.json").write_bytes(encoded(summary))
    gz = scratch / "record.tar.gz"
    members, changes = pack_run(staged, gz, BASE)
    if alias:
        changes["fields"] = ["task", *changes.get("fields", [])]
        changes["original_sha256"] = digest(folder / "run.json")
    archive.parent.mkdir(parents=True)
    with gzip.open(gz, "rb") as src, lzma.open(archive, "xb", preset=3) as dest:
        shutil.copyfileobj(src, dest)
    return members, changes


def restore(archive, dest, scratch, members):
    # The shared path, file type, checksum and privacy checks operate on gzip.
    # Avoid recompressing the data during this temporary format conversion.
    gz = scratch / "restore.tar.gz"
    with lzma.open(archive, "rb") as src, gzip.open(gz, "wb", compresslevel=0) as target:
        shutil.copyfileobj(src, target)
    unpack_run(gz, dest, members, BASE)


def check_outcome(folder, entry, reference):
    replay = read(folder / "replay.json")
    check(not replay["problems"] and replay["played"] == entry["agent"], f"{folder.name} replay mismatch")
    problems = [p for audit in verify(folder) for p in audit.problems]
    check(not problems and not entry["infrastructure_error"] and entry["status"] == "completed",
          f"{folder.name} failed native verification")
    grade = entry["grade"]
    check(grade and not grade["not_graded"] and grade["judge"] is None, "Expected a complete code grade")
    triggered = sorted(key for key, hit in grade["gates"].items() if hit)
    if reference is None:
        ok = folder.name == "nothing" and grade["score"] == 0 and not grade["passed"] and not triggered
    elif reference.control is None:
        ok = grade["passed"] and not triggered and (folder.name != "reference" or grade["normalized"] == 1)
    else:
        expected = reference.control
        ok = (not grade["passed"] and grade["score"] == expected["score"]
              and triggered == sorted(expected["triggers"]))
    check(ok, f"{folder.name} outcome disagrees with the declared control")


def evaluate(output, records, source=None):
    references = load_references(BASE, load_task(BASE))
    names = sorted([*references, "nothing"])
    check(len(names) == 13 and all(PUBLIC_NAME.fullmatch(name) for name in names), "Expected 13 base replays")
    check(not records.exists() or not any(records.iterdir()), "Use an empty extraction directory")
    if source:
        check(not source.is_symlink() and not any(p.is_symlink() for p in source.rglob("*")),
              "Symlink in the control records")
        check(sorted(p.name for p in source.iterdir()) == names, "Expected exactly the 13 base directories")
    else:
        manifest = output / "manifest.json"
        inspect_text(manifest.read_bytes(), manifest.name)
        published = read(manifest)
        check([r["run_id"] for r in published["runs"]] == names, "Unexpected or missing run id")
        check(not any(p.is_symlink() for p in (output / "runs").rglob("*")), "Symlink in evidence")
    task_hash = task_digest(BASE)
    index = index_for(task_hash)
    rubric = load_rubric(BASE)
    archives = set()
    for number, name in enumerate(names):
        relative = f"runs/{name}/record.tar.xz"
        archive = output / relative
        archives.add(archive)
        with TemporaryDirectory() as tmp:
            scratch = Path(tmp)
            if source:
                members, changes = compress(source / name, archive, scratch, task_hash)
            else:
                row = published["runs"][number]
                check(row["files"] == {relative: digest(archive)}, f"{name} archive checksum mismatch")
                members, changes = row["member_sha256"], row["run_json_redactions"]
            folder = records / name
            restore(archive, folder, scratch, members)
        kind = "reference" if name == "reference" else "grader-validation"
        entry = inspect_record(folder, name, kind, index, rubric)
        check_outcome(folder, entry, references.get(name))
        entry.update(scored=False, package_version=index["package_version"],
                     files={relative: digest(archive)}, member_sha256=members, run_json_redactions=changes)
        index["runs"].append(entry)
    check(archives == {p for p in (output / "runs").rglob("*") if p.is_file()}, "Unindexed run file")
    check(task_digest(BASE) == task_hash, "Task changed during verification")
    if source:
        save(output / "manifest.json", index)
    else:
        check(index == published, "Manifest disagrees with the current package or recovered records")
    return index


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("source", type=Path, nargs="?", help="Directory of native base replays")
    parser.add_argument("--output", type=Path, default=EVIDENCE / "controls")
    parser.add_argument("--verify", action="store_true")
    parser.add_argument("--extract", type=Path, help="Keep verified native replay directories")
    args = parser.parse_args()
    output = args.output.resolve()
    with TemporaryDirectory() as tmp:
        if args.verify or args.extract:
            if args.source:
                parser.error("Verification reads the exported --output only")
            index = evaluate(output, args.extract or Path(tmp))
        elif args.source:
            output.mkdir(parents=True, exist_ok=True)
            if any((output / n).exists() or (output / n).is_symlink() for n in ("manifest.json", "runs")):
                parser.error("Existing runs or manifest. Use a fresh --output.")
            with TemporaryDirectory(dir=output) as working:
                stage = Path(working)
                index = evaluate(stage, Path(tmp), args.source)
                (stage / "runs").rename(output / "runs")
                (stage / "manifest.json").rename(output / "manifest.json")
        else:
            parser.error("Supply the base runs directory, --verify or --extract")
    for row in index["runs"]:
        print(row["run_id"], row["grade"]["score"], "passed", row["grade"]["passed"], "scored", row["scored"])
    print("Verified 13 unscored scripted records. No model qualification is asserted.")


if __name__ == "__main__":
    main()
