"""Resume interrupted judge calls. Keep every vote, including the failed requests.

Invoke on a completed raw batch after the original adjudicator has stopped.
A vote may be retried only when it produced no usable answer. Every available
vote must replay under the same question, sequence, prompt and schema hashes.
"""
import argparse
import json
from pathlib import Path
import subprocess
import sys

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("batch", type=Path)
parser.add_argument("--allow-judge", action="store_true", required=True)
args = parser.parse_args()
base = args.batch.resolve()
frozen = base / "inputs"
sys.path.insert(0, str(frozen / "adapter"))
import rosa_judge as judge
from pale_runner.grading import load_rubric

freeze = judge.read(base / "freeze.json")
assert judge.read(base / "status.json")["frozen_inputs_verified"]
assert subprocess.check_output(["codex", "--version"], text=True).strip() == freeze['cli'] == judge.CLI
from hashlib import sha256
for name, expected in freeze["sha256"].items():
    assert sha256((frozen / name).read_bytes()).hexdigest() == expected
submit = judge.Ballots.submit


def resume(self, key, prompt):
    # Only the failed question itself is resubmitted. Replayed replies are
    # also validated by the pinned Ballots.complete implementation.
    if self.cursor < len(previous):
        known = previous[self.cursor]
        judge.check(all(known[k] == v for k, v in key.items()), "Input changed")
        if "error" not in known:
            with self.path.open("a", encoding="utf-8") as out:
                out.write(judge.encoded(known) + "\n")
            return known
    return submit(self, key, prompt)


judge.Ballots.submit = resume
for path in sorted((base / "batch").rglob(judge.LOG)):
    where = path.parent
    if (where / 'grade.prejudge.json').exists():
        continue
    previous = [json.loads(line) for line in path.read_text().splitlines()]
    judge.check(previous and "error" in previous[-1] and "answer" not in previous[-1],
                "Retry requires a missing vote")
    saved = where / f'judge-interruption-{len(list(where.glob("judge-interruption-*.jsonl"))) + 1}.jsonl'
    path.rename(saved)
    result = judge.adjudicate(where, judge.TASK, load_rubric(judge.TASK))
    print(where.name, result["score"], result["passed"])
