#!/usr/bin/env python3
"""Measure Kitewatch again against the same reference pictures, keeping them byte for byte.

    python3 reuse_refs.py DIR        # DIR holds reference.json and report/shots/ref-*.jpg, after finish.py

finish.py points each reference page's `shot` at the report's copy, report/shots/ref-<hash>.jpg, where <hash> is
sha256(page + NUL + the path the capture gave it). This puts each picture back at that capture path,
shots/ref/<shot_name(page)>, and points `shot` at it again. layout_compare.py then gives the picture the same
report name, and finish.py restores reference.json exactly as it was. It stops if a name does not match. Then:
remove report/, measure Kitewatch into candidate.json with kitewatch.py, run layout_compare.py, then finish.py.
"""
import hashlib
import json
import os
import re
import shutil
import sys


def shot_name(name):  # as layout_facts.shot_name
    return re.sub(r"[^A-Za-z0-9._-]", "_", name)[:80] + "-" + hashlib.sha256(name.encode("utf-8")).hexdigest() + ".jpg"


def main(d):
    path = os.path.join(d, "reference.json")
    ref = json.load(open(path))
    for page, f in ref.items():
        orig = os.path.join("shots", "ref", shot_name(page))
        want = "report/shots/ref-" + hashlib.sha256((page + "\0" + orig).encode("utf-8")).hexdigest() + ".jpg"
        if f.get("shot") != want:
            raise SystemExit(f"{page}: {f.get('shot')} is not the report copy of {orig}")
        os.makedirs(os.path.join(d, "shots", "ref"), exist_ok=True)
        shutil.copyfile(os.path.join(d, want), os.path.join(d, orig))
        f["shot"] = orig
    with open(path, "w") as fh:
        json.dump(ref, fh, indent=1)
        fh.write("\n")
    print(f"{len(ref)} reference pictures back at shots/ref/")


if __name__ == "__main__":
    main(sys.argv[1])
