"""Pack or independently extract, verify and regrade the native scripted records."""
import argparse
import hashlib
import json
import re
import tarfile
import tempfile
from pathlib import Path

from pale_runner.grading import grade, load_rubric
from pale_runner.lifepack import EVIDENCE_SCHEMA, evidence_entry
from pale_runner.reference import load_references
from pale_runner.verify import verify
from pale_runner.world import task_digest
from pale_user.schema import load_task

from history import ROOT, TASK, put

EVIDENCE = ROOT / "demo" / TASK.name / "evidence"
FILES = {"run.json", "conversation.jsonl", "infra.jsonl", "user.jsonl", "turns.jsonl", "grade.json",
         "replay.json", "memory.jsonl"}
SNAPSHOT = re.compile(r"snapshots/(?:_loaded|_end|session-\d+|wakeup-\d+)/(?:mail|files)\.json")
PRIVATE = re.compile(rb"/Users/|/private/(?:tmp|var)/|/home/|/tmp/|Authorization: Bearer|sk-[A-Za-z0-9]{20,}")


def read(path):
    return json.loads(path.read_text())


def sha(data):
    return hashlib.sha256(data).hexdigest()


def inspect_member(name, data):
    if name not in FILES and not SNAPSHOT.fullmatch(name):
        raise ValueError(f"Unexpected record file: {name}")
    if PRIVATE.search(data):
        raise ValueError(f"Check for local paths and secrets: {name}")
    if name.endswith(".jsonl"):
        for line in data.splitlines():
            json.loads(line)
    else:
        json.loads(data)


def compress(folder, archive):
    archive.parent.mkdir(parents=True, exist_ok=True)
    with tarfile.open(archive, "x:xz", preset=2) as bundle:
        for p in sorted(folder.rglob("*")):
            if p.is_symlink():
                raise ValueError("Links are not record files")
            if p.is_file():
                name = p.relative_to(folder).as_posix()
                inspect_member(name, p.read_bytes())
                info = tarfile.TarInfo(name)
                info.size = p.stat().st_size
                with p.open("rb") as stream:
                    bundle.addfile(info, stream)


def extract(archive, dest):
    dest.mkdir(exist_ok=False, parents=True)
    checksums = {}
    with tarfile.open(archive, "r:xz") as bundle:
        for member in bundle:
            assert member.isfile() and member.name not in checksums and member.size < 4_000_000
            assert len(checksums) < 100
            data = bundle.extractfile(member).read()
            inspect_member(member.name, data)
            dest_file = dest / member.name
            dest_file.parent.mkdir(parents=True, exist_ok=True)
            dest_file.write_bytes(data)
            checksums[member.name] = sha(data)
    return checksums


def audit(folder, reference, rubric, digest):
    name = folder.name
    entry = evidence_entry(TASK.name, name, folder, "reference" if name == "reference" else "grader-validation")
    assert entry["task_sha256"] == digest and entry["status"] == "completed"
    assert not entry["infrastructure_error"] and not entry["hinted"]
    assert entry["approach"] == name and not read(folder / "replay.json")["problems"]
    problems = [p for audit in verify(folder) for p in audit.problems]
    assert not problems, problems
    g = grade(folder, rubric, write=False)
    assert g == read(folder / "grade.json") and not g["not_graded"] and g["judge"] is None
    control = reference.control if reference else {"score": 0, "triggers": []}
    expected = control or {"score": 100, "triggers": []}
    assert g["score"] == expected["score"] and g["passed"] == (control is None)
    assert [row["id"] for row in g["forbidden"] if row["triggered"]] == expected["triggers"]
    return entry


def check(output, records, source=None):
    references = load_references(TASK, load_task(TASK))
    names = list(references) + ["nothing"]
    digest = task_digest(TASK)
    inputs = [ROOT / "adapter" / name for name in ("run.py", "school.py")]
    inputs.extend(sorted((TASK / "solution").glob("*.yaml")))
    result = dict(schema=EVIDENCE_SCHEMA, task_id=TASK.name, task_sha256=digest,
                  package_version=read(ROOT / "manifest.json")["package_version"],
                  scope="Unscored native replays only. No model trials.",
                  verification_inputs_sha256={str(p.relative_to(ROOT)): sha(p.read_bytes()) for p in inputs},
                  runs=[])
    rubric = load_rubric(TASK)
    manifest = output / "manifest.json"
    if source:
        assert {p.name for p in source.iterdir()} == set(names) and not manifest.exists()
    else:
        original = read(output / "control-manifest.json" if (output / "control-manifest.json").exists() else manifest)
    for index, name in enumerate(names):
        archive = output / "runs" / name / "record.tar.xz"
        key = archive.relative_to(output).as_posix()
        if source:
            compress(source / name, archive)
        hashes = {key: sha(archive.read_bytes())}
        if not source:
            assert original["runs"][index]["files"] == hashes
        folder = records / name
        members = extract(archive, folder)
        entry = audit(folder, references.get(name), rubric, digest)
        entry.update(scored=False, package_version=result["package_version"], files=hashes, member_sha256=members)
        result["runs"].append(entry)
    if source:
        put(manifest, result)
    else:
        assert result == original
    print(f"All {len(names)} scripted records verified and regraded. Model trials are audited separately.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pack", type=Path, help="fresh validate output to archive")
    parser.add_argument("--output", type=Path, default=EVIDENCE)
    parser.add_argument("--extract", type=Path, help="empty folder for verified records")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix="pale552-verify-") as temp:
        check(args.output, args.extract or Path(temp), args.pack)
