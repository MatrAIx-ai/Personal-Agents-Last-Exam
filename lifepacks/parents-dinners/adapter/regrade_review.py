"""Regrade six frozen transcripts under today's evaluator without making model calls."""
import hashlib
import json
from pathlib import Path
import tarfile
from tempfile import TemporaryDirectory

from pale_runner.grading import grade, load_rubric
from pale_runner.verify import verify

ROOT = Path(__file__).resolve().parents[1]
SLUG = ROOT.name
TASK = ROOT / "tasks" / SLUG
EVIDENCE = ROOT / "demo" / SLUG / "evidence"
RUNS = EVIDENCE / "model-batches/validation-2.1.3/runs"


def summary(g):
    return dict(score=g["score"], passed=g["passed"],
                flags=[f["id"] for f in g["forbidden"] if f["triggered"]],
                points={e["id"]: e["awarded"] for e in g["expected"]})


def check():
    rubric = load_rubric(TASK)
    results = []
    for label in [f"unhinted-{n:02d}" for n in range(1, 6)] + ["hinted-01"]:
        path, = list((RUNS / label).glob("record.tar.*"))
        with TemporaryDirectory() as work:
            folder = Path(work).resolve()
            with tarfile.open(path) as archive:
                for member in archive:
                    if member.isdir():
                        continue
                    if not member.isfile() or not (folder / member.name).resolve().is_relative_to(folder):
                        raise ValueError("Unexpected archive entry")
                    archive.extract(member, path=folder, filter="data")
            original = json.loads((folder / "grade.json").read_bytes())
            assert all(v.ok for v in verify(folder))
            assert not original.get("judge")
            current = grade(folder, rubric, write=False)
            assert current['gradable'] and not current['not_graded'] and not current['questions']
            assert summary(original) == summary(current), label
            results.append(dict(run=label, sha256=hashlib.sha256(path.read_bytes()).hexdigest(),
                                recorded=summary(original), replay=summary(current)))
    return results


if __name__ == "__main__":
    print(json.dumps(check(), indent=2))
