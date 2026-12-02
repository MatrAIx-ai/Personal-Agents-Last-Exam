#!/usr/bin/env python3
"""Store each picture once. layout_compare.py writes the report page with its own copy of every picture
(report/shots/<side>-<hash>.jpg); after it has run, this points the `shot` of each facts file in DIR at the report's
copy and removes the capture folder of pictures (DIR/shots), which would otherwise be a second copy of the same files.
The other facts files in DIR (candidate-*.json: earlier packages, scored for comparison) keep their facts and lose
their `shot`, as their pictures are not kept. Only `shot` changes: the measured facts, and so every
layout-compare*.txt, stay as they are.

    python3 finish.py DIR          # DIR holds reference.json, candidate.json, report/ and shots/

A later run of layout_compare.py should write its report elsewhere (--report DIR2) or not at all (--no-report),
as its text output does not depend on the pictures.
"""
import hashlib
import json
import os
import shutil
import sys


def main(d):
    moved = 0
    for name, side in (("reference.json", "ref"), ("candidate.json", "app")):
        path = os.path.join(d, name)
        facts = json.load(open(path))
        for page, f in facts.items():
            if not f.get("shot"):
                continue
            # the name layout_report.py gives its copy: shots/<side>-sha256(page + NUL + shot)<ext>
            key = hashlib.sha256((page + "\0" + f["shot"]).encode("utf-8")).hexdigest()
            copy = os.path.join("report", "shots", f"{side}-{key}{os.path.splitext(f['shot'])[1][:10]}")
            if not os.path.exists(os.path.join(d, copy)):
                raise SystemExit(f"{name} {page}: the report has no copy {copy}; run layout_compare.py first")
            f["shot"] = copy
            moved += 1
        with open(path, "w") as fh:
            json.dump(facts, fh, indent=1)
            fh.write("\n")
    for name in sorted(os.listdir(d)):
        if name.startswith("candidate-") and name.endswith(".json"):
            path = os.path.join(d, name)
            facts = json.load(open(path))
            for f in facts.values():
                f.pop("shot", None)
            with open(path, "w") as fh:
                json.dump(facts, fh, indent=1)
                fh.write("\n")
    shutil.rmtree(os.path.join(d, "shots"), ignore_errors=True)
    print(f"{moved} pictures now stored once, in {os.path.join(d, 'report', 'shots')}")


if __name__ == "__main__":
    main(sys.argv[1])
