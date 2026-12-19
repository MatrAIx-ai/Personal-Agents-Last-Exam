"""Recheck the independent Harbor oracle and verifier without running Docker."""
from hashlib import sha256
import json
from pathlib import Path
import shutil
import tarfile
import tempfile

from pale_runner.grading import grade, load_rubric
from pale_runner.verify import verify
from pale_runner.world import task_digest

ROOT = Path(__file__).resolve().parents[1]
NAME = "grandmas-camping-page"
TASK = ROOT / "tasks" / NAME
PROOF = ROOT / "demo" / NAME / "harbor"


def check(value, message):
    if not value:
        raise ValueError(message)


def read(path):
    return json.loads(path.read_bytes())


def main():
    trial = read(PROOF / "trial.json")
    for rel, digest in trial["inputs"].items():
        check(sha256((ROOT / rel).read_bytes()).hexdigest() == digest, rel)
    record = PROOF / "oracle.tar.gz"
    check(sha256(record.read_bytes()).hexdigest() == trial["record_sha256"], "Archive checksum")
    with tempfile.TemporaryDirectory() as temp:
        run = Path(temp) / "run"
        with tarfile.open(record, "r:gz") as archive:
            for part in archive:
                check(part.isfile() and not Path(part.name).is_absolute() and ".." not in Path(part.name).parts,
                      "Unexpected archive entry")
                dest = run / part.name
                dest.parent.mkdir(parents=True, exist_ok=True)
                with dest.open("xb") as out:
                    shutil.copyfileobj(archive.extractfile(part), out)
        # Harbor exposes solution and tests through separate mounts. At oracle
        # time only the environment, context, instruction and task file are present.
        staged = Path(temp) / "inputs"
        shutil.copytree(TASK, staged, ignore=shutil.ignore_patterns("tests", "solution", "__pycache__"))
        check(task_digest(staged) == read(run / "run.json")["task_sha256"], "Oracle input checksum")
        checks = verify(run)
        check(all(c.ok for c in checks), "PALE audit")
        result = grade(run, load_rubric(TASK), write=False)
        check(result == read(PROOF / "grade.json"), "Independent score")
        reward = {"score": result["score"] / result["total"], "pass": int(result["passed"])}
        check(reward == trial["verifier_result"]["rewards"] == read(PROOF / "reward.json"), "Reward mismatch")
        print(NAME, "Harbor", trial["harbor"], reward)


if __name__ == "__main__":
    main()
