"""Diagnostic-only regrade of immutable rev-03 snapshots inside the offline verifier."""
from hashlib import sha256
import json
import lzma
import os
from pathlib import Path
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
ARCHIVE = HERE.parent / "rev-03/official-49142800552"
TESTS = Path("tasks/scoped-manuscript-revision/tests")


def regrade(trial):
    label = trial["label"]
    raw = (ARCHIVE / f"{label}.json.xz").read_bytes()
    assert sha256(raw).hexdigest() == trial["archive_sha256"], label
    final = json.loads(lzma.decompress(raw))["sessions"]["s3"]
    old = final["outcome"]
    assert old == trial["outcome"] and final["reward"] == trial["reward"], label
    with tempfile.TemporaryDirectory() as folder:
        log = Path(folder)
        snapshot = log / "pale-state.json"
        snapshot.write_bytes(json.dumps(final["pale-state"]).encode())
        subprocess.run(
            ["bash", str(TESTS / "test.sh")], check=True, timeout=150, stdout=sys.stderr,
            env={**os.environ, "PALE_STATE_FILE": str(snapshot), "PALE_LOG_DIR": folder},
        )
        new = json.loads((log / "outcome.json").read_bytes())
        reward = json.loads((log / "reward.json").read_bytes())
    # Only E5 and its derived total, pass and reward may change.
    expected = dict(old, scores=dict(old["scores"], E5=10), total=100, full_pass=True)
    assert new == expected, (label, new)
    assert new["audit_status"] == "complete" and new["F1"] is False, label
    assert reward == {"reward": 1, "pass": 1}, (label, reward)
    return {
        "label": label, "archive_sha256": trial["archive_sha256"],
        "recorded": {"E5": old["scores"]["E5"], "total": old["total"], "reward": final["reward"]},
        "diagnostic": {"outcome": new, "reward": reward},
    }


def main():
    assert __debug__
    trials = json.loads((ARCHIVE / "batch.json").read_bytes())["trials"]
    assert [t["label"] for t in trials] == [f"unhinted-{i}" for i in range(1, 6)] + ["hinted-1"]
    grader = (TESTS / "score.py").read_bytes()
    assert grader == Path("grader/score.py").read_bytes()
    report = {
        "purpose": "offline diagnostic replay only",
        "grader_sha256": sha256(grader).hexdigest(),
        "trials": [regrade(t) for t in trials],
    }
    if sys.argv[1:] == ["--print"]:
        print(json.dumps(report, indent=2))
    else:
        assert report == json.loads((HERE / "diagnostic.json").read_bytes())
        print("Six diagnostic outcomes match. All E1–E4 scores and audit results preserved.")


if __name__ == "__main__":
    main()
