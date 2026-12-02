#!/usr/bin/env python3
"""Store each picture once. layout_compare.py writes each report page with its own copy of every picture it shows
(<report>/shots/<side>-<hash>.jpg). After it has run, this points the `shot` of the facts files in DIR at the report's
copy and removes the capture folders, which would otherwise hold a second copy of the same files:

    reference.json, candidate.json              -> report/shots/        (removes shots-ref/, shots-app/)
    reference.phone.json, candidate.phone.json  -> report-phone/shots/  (removes shots-ref-phone/, shots-app-phone/)

Only `shot` changes: the measured facts, and so the layout-compare*.txt files, stay as they are. A pair the report
does not show, because its other side could not be measured (watch-blackout until its page is added), keeps no
picture: its `shot` is removed. The before files (candidate.before*.json) were measured without pictures and are left
alone.

    python3 finish.py DIR          # after slim.sh and the layout_compare.py commands of ../README.md

A later run of layout_compare.py on these facts should write its report elsewhere (--report DIR2) or not at all
(--no-report): its text output does not depend on the pictures.
"""
import hashlib
import json
import os
import shutil
import sys

SETS = [
    ("report", (("reference.json", "ref"), ("candidate.json", "app")), ("shots-ref", "shots-app")),
    ("report-phone", (("reference.phone.json", "ref"), ("candidate.phone.json", "app")), ("shots-ref-phone", "shots-app-phone")),
]


def main(d):
    for report, files, folders in SETS:
        facts = {name: json.load(open(os.path.join(d, name))) for name, side in files}
        scored = {p for p in facts[files[0][0]] if all("measurement_error" not in facts[n].get(p, {"measurement_error": 1}) for n, s in files)}
        moved, dropped = 0, []
        for name, side in files:
            for page, f in facts[name].items():
                if not f.get("shot"):
                    continue
                if page not in scored:
                    del f["shot"]
                    dropped.append(f"{name} {page}")
                    continue
                # The name layout_report.py gives its copy: shots/<side>-sha256(page + NUL + shot)<ext>, in the report.
                key = hashlib.sha256((page + "\0" + f["shot"]).encode("utf-8")).hexdigest()
                copy = os.path.join(report, "shots", f"{side}-{key}{os.path.splitext(f['shot'])[1][:10]}")
                if not os.path.exists(os.path.join(d, copy)):
                    raise SystemExit(f"{name} {page}: the report has no copy {copy}; run layout_compare.py first")
                f["shot"] = copy
                moved += 1
        for name, side in files:
            with open(os.path.join(d, name), "w") as fh:
                json.dump(facts[name], fh, indent=1)
                fh.write("\n")
        for folder in folders:
            shutil.rmtree(os.path.join(d, folder), ignore_errors=True)
        print(f"{report}: {moved} pictures now stored once, in {report}/shots"
              + (f"; no picture kept for the unscored {', '.join(dropped)}" if dropped else ""))


if __name__ == "__main__":
    main(sys.argv[1])
