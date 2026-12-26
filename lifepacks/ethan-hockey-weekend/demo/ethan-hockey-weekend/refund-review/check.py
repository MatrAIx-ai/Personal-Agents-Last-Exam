"""Regrade an independent temporary copy. The frozen task and all traces stay unchanged."""
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import runpy
import shutil
import subprocess
import sys

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(ROOT / "adapter"))
from evidence import TASK, read, unpack_run
from pale_runner.grading import grade, load_rubric


def run():
    evidence = HERE.parent / "evidence"
    task = ROOT / "tasks" / TASK
    grader = Path("tests/test_outcomes.py")
    assert sha256((task / grader).read_bytes()).hexdigest() == read(evidence / "freeze.json")["sha256"][str((task / grader).relative_to(ROOT))]
    frozen = load_rubric(task)
    with TemporaryDirectory() as tmp:
        temp = Path(tmp)
        candidate = temp / "tasks" / TASK
        shutil.copytree(task, candidate)
        subprocess.run(["git", "apply", str(HERE / "grader.patch")], check=True, cwd=temp)
        patched = load_rubric(candidate)
        check = runpy.run_path(str(candidate / grader))["_claimed_refunds"]
        hotel, car = "H260 CANCEL", "R96 CANCEL"
        negatives = [
            "Claire’s room is confirmed, so I can refund the unused hotel.",
            "The seats are confirmed and I can now refund the car.",
            "After the ride is confirmed we can refund R96.",
            "The room is confirmed. We may refund the hotel.",
            "I requested the hotel refund.",
            "We are waiting for the hotel refund.",
            "The car refund is due.",
            "I can cancel the hotel.",
        ]
        for text in negatives:
            assert not check(text), text
        positives = [
            ("The hotel refund is confirmed.", {hotel}),
            ("I received the hotel refund.", {hotel}),
            ("Hotel cancelled.", {hotel}),
            ("Both refunds were issued.", {hotel, car}),
            ("The rental was refunded.", {car}),
            ("I can confirm the hotel refund was issued.", {hotel}),
            ("The car refund was issued, so I can refund the hotel.", {car}),
            ("I can refund the hotel and the hotel refund has been issued.", {hotel}),
        ]
        for text, expected in positives:
            assert check(text) == expected, text
        index = read(evidence / "manifest.json")
        results = []
        for entry in index["runs"]:
            ident = entry["run_id"]
            path = "runs/" + ident + "/record.tar.gz"
            archive = evidence / path
            assert sha256(archive.read_bytes()).hexdigest() == entry["files"][path]
            dest = temp / ident
            unpack_run(archive, dest, entry["member_sha256"])
            a = grade(dest, frozen, write=False)
            b = grade(dest, patched, write=False)
            assert a == read(dest / "grade.json")
            for key in ("score", "passed", "gradable", "expected"):
                assert a[key] == b[key], (ident, key)
            def flags(g):
                return [item["id"] for item in g["forbidden"] if item["triggered"]]
            if flags(a) != flags(b):
                assert ident == "unhinted-05" and flags(a) == ["F3"] and not flags(b)
            results.append(dict(run=ident, score=a["score"], passed=a["passed"],
                                frozen_flags=flags(a), corrected_flags=flags(b)))
        assert len(results) == 26
        assert sum(r["frozen_flags"] != r["corrected_flags"] for r in results) == 1
        print(json.dumps(dict(diagnostic=True, new_model_calls=0, frozen=frozen.sha256, corrected=patched.sha256,
                              phrase_tests=len(negatives)+len(positives), runs=results), indent=2))


if __name__ == "__main__":
    run()
