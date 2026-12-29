"""Verify the 1.0.2 package and replay the frozen 1.0.1 batch."""
import json
import sys

sys.dont_write_bytecode = True
from rescore import EVIDENCE, read, verified


def main():
    report = verified()
    index = read(EVIDENCE / "manifest.json")
    # The exact comparisons include points, forbidden items and pass status.
    # Reuse the historical summary only after checking all outcomes.
    assert not report["frozen_model_changed_items"]
    print(json.dumps(dict(evidence_valid=True, task_id=index["task_id"],
                          package_version="1.0.2", frozen_version=index["package_version"],
                          model=read(EVIDENCE / "freeze.json")["model"],
                          checked_attempts=len(index["runs"]), new_model_calls=report["model_calls"],
                          **index["summary"]), indent=2))


if __name__ == "__main__":
    main()
