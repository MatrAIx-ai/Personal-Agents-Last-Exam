#!/usr/bin/env python3
"""Materialize a personalization control with the same task ID and prompts."""
import argparse
import hashlib
import json
import shutil
import subprocess
import sys
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1]
REPO = PACKAGE.parents[1]
TASK = Path("tasks") / "breakfast-journal-coop"
MANIFEST = REPO / "scripts/lifepack/manifest.cjs"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="A new directory outside the source package")
    args = parser.parse_args()
    root = args.output.resolve()
    if root.exists() or root.is_relative_to(PACKAGE):
        parser.error("Choose an unused output directory outside the source package.")
    subprocess.run(["node", MANIFEST, PACKAGE, "--check"], check=True)
    # Copy only package inputs from the verified index. The paired version has
    # its own hash index. Workspaces are never overlaid on a used container.
    index = json.loads((PACKAGE / "manifest.json").read_text())
    for name in ["manifest.json", *index["files"]]:
        if name.startswith(f"{TASK}/environment/workspace/"):
            continue
        (root / name).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(PACKAGE / name, root / name)
    workspace = root / TASK / "environment/workspace"
    subprocess.run([sys.executable, PACKAGE / "authoring/generate.py",
                    "--history", "paired", "--out", workspace], check=True)
    report = json.loads((PACKAGE / "authoring/history-report.json").read_text())
    for name, digest in report["paired"]["seed_sha256"].items():
        if hashlib.sha256((workspace / name).read_bytes()).hexdigest() != digest:
            raise ValueError(f"Unrecorded change to paired seed {name}")
    rubric = root / TASK / "tests/rubrics.yaml"
    primary = rubric.read_text()
    if primary.count("history: primary\n") != 1:
        raise ValueError("Expected primary history in the source package")
    rubric.write_text(primary.replace("history: primary\n", "history: paired\n"))
    solution = root / TASK / "solution"
    shutil.copy2(solution / "variants-paired.json", solution / "variants.json")
    subprocess.run(["node", MANIFEST, root], check=True)


if __name__ == "__main__":
    main()
