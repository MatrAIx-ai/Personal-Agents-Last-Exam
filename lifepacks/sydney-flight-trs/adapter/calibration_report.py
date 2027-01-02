"""Recheck the 5+1 development records offline, then summarize all six."""
import argparse
from pathlib import Path
from tempfile import TemporaryDirectory

from pale_runner.grading import grade, load_rubric
from trial import TASK_PATH, hashes
from trial_evidence import EVIDENCE, OLD_PATCH, ROOT, check, digest, evaluate, read, slots


def report(index, status):
    check(index["trial"]["phase"] == "calibrate" and not index["trial"]["qualified"]
          and not index["trial"]["complete_validation"], "Expected a development batch")
    check(status.get("frozen_inputs_verified") is True and status["phase"] == "calibrate"
          and status["exits"] == {"unhinted": 0, "hinted": 0}, "Batch did not complete cleanly")
    runs = index["runs"]
    expected = [("unhinted", s) for s in range(20, 25)] + [("hinted", 20)]
    check(not index["missing"] and not index["superseded"] and
          [(r["run_type"], r["seed"]) for r in runs] == expected, "Incomplete batch")
    for run in runs:
        g = run["grade"]
        check(not run["scored"] and run["status"] == "completed" and not run["infrastructure_error"]
              and g and not g["not_graded"] and g["total"] == 100 and sum(g["items"].values()) == g["score"],
              "Unusable record " + run["run_id"])
    scores = [r["grade"]["score"] for r in runs[:5]]
    passes = sum(r["grade"]["passed"] for r in runs[:5])
    hint = runs[-1]["grade"]
    mean = sum(scores) / 5
    return (f"Development only. Unhinted {scores}, mean {mean:.1f}/100, passes {passes}/5. "
            f"Hinted {hint['score']}/100, passed {hint['passed']}.")


def compare(index, freeze, records, review_root):
    """A same-transcript review. The original grades remain the evidence."""
    # Reproduce the published historical review with the exact 2.1.0 rules.
    before, after = freeze["sha256"], hashes(review_root)
    after[OLD_PATCH] = digest(review_root / OLD_PATCH)
    check(after == read(EVIDENCE.parent / "studio-calibration-04/freeze.json")["sha256"],
          "Select the frozen 2.1.0 review inputs with --review-root")
    changed = {p for p in set(before) | set(after) if before.get(p) != after.get(p)}
    # The separate user-side edit cannot be simulated by changing a grade.
    # Only the rule checker is used here. Preserve the original reply stream.
    # The running checker sees only the saved deliveries and snapshots.
    # A regrade must not use the new conversations as if they were observed.
    expected = {f"{TASK_PATH}/tests/test_outcomes.py", f"{TASK_PATH}/context/user/history.json"}
    if index["package_version"] in ("2.0.0", "2.0.2"):
        expected.add("adapter/yue.py")
    check(changed == expected, "Unreviewed differences in the calibration inputs")
    rubric = load_rubric(review_root / TASK_PATH)
    results = {}
    for (name, _, path), entry in zip(slots(freeze, review_root / TASK_PATH), index["runs"], strict=True):
        check(name == entry["run_id"], "Wrong order")
        g = grade(records / path, rubric, write=False)
        check(g["gradable"] and not g["not_graded"], "Review incomplete")
        results[name] = dict(original=entry["grade"]["score"], reviewed=g["score"], passed=g["passed"],
                             gates=[f["id"] for f in g["forbidden"] if f["triggered"]],
                             items={item["id"]: item["awarded"] for item in g["expected"]})
    return dict(scope="Offline regrade only. No model was called.", scored=False,
                original_task=freeze["task_sha256"], review_rubric=rubric.sha256, results=results)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("output", nargs="?", type=Path, default=EVIDENCE.parent / "studio-calibration-04")
    cli.add_argument("--source-root", type=Path, default=ROOT)
    cli.add_argument("--review-root", type=Path, help="Reproduce the offline regrade with extracted 2.1.0 inputs")
    args = cli.parse_args()
    with TemporaryDirectory() as tmp:
        index = evaluate(args.output.resolve(), Path(tmp), args.source_root.resolve())
        summary = report(index, read(args.output / "status.json"))
        if args.review_root:
            import json
            result = compare(index, read(args.output / "freeze.json"), Path(tmp), args.review_root.resolve())
            print(json.dumps(result, indent=2))
        else:
            print(summary)
