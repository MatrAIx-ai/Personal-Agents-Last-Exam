"""Compare the pending-status rule on recorded trajectories. Never edit an archived grade."""

from pathlib import Path
import json
import sys
from pale_runner.grading import grade, load_rubric
from pale_runner.verify import verify

TASK = Path(__file__).resolve().parents[1] / "tasks/golf-pair"


def main(folder):
    summary = {}
    rubric = load_rubric(TASK)
    for file in sorted(folder.rglob("grade.json")):
        record = file.parent
        values = json.loads(file.read_text())
        assert all(q.ok for q in verify(record))
        reviewed = grade(record, rubric, write=False)
        key = record.relative_to(folder).as_posix()
        summary[key] = dict(original=values["score"], with_current_grader=reviewed["score"])
        assert values["passed"] == reviewed["passed"]
        assert [g["triggered"] for g in values["forbidden"]] == [
            g["triggered"] for g in reviewed["forbidden"]
        ]
    assert len(summary) == 6
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main(Path(sys.argv[1]))
