#!/usr/bin/env python3
"""Store each picture once. layout_compare.py writes each report page with its own copy of every picture it shows
(<report>/shots/<side>-<hash>.jpg). After it has run, this points the `shot` of the facts files in DIR at the report's
copy and removes the capture folders, which would otherwise hold a second copy of the same files:

    reference.json, candidate.json              -> report/shots/        (removes shots-ref/, shots-app/)

Only `shot` changes: the measured facts, and so the layout-compare*.txt files, stay as they are. A pair the report
does not show, because its other side could not be measured, keeps no picture: its `shot` is removed. 
    python3 finish.py DIR          # after slim.sh and the layout_compare.py commands of ../README.md

It can run again after pairs are added (measure.py --only): pictures stored by an earlier run keep their names; the
duplicate copies a new report run makes of them are removed and the report page points back at the stored files. A set
whose report was not made again (no pair added) is left as it is.
"""
import hashlib
import json
import os
import shutil
import sys

SETS = [
    ("report", (("reference.json", "ref"), ("candidate.json", "app")), ("shots-ref", "shots-app")),
]


def show_unscored(d, report, files):
    """The skill's report gives an unscored pair a card with its reason and no pictures. Both sides of such a pair were
    measured and have pictures, so copy them into report/shots (under the skill's own names) and put them in the card,
    beside the reason, as the other cards show them."""
    facts = {name: json.load(open(os.path.join(d, name))) for name, side in files}
    page_path = os.path.join(d, report, "index.html")
    html = open(page_path).read()
    for page, f in facts[files[0][0]].items():
        g = facts[files[1][0]].get(page, {})
        head = f'<h3>{page}</h3><span class="chip plain">unscored:'
        if head not in html or not f.get("shot") or not g.get("shot") or "measurement_error" in f or "measurement_error" in g:
            continue
        start = html.index(head)
        end = html.index("</section>", start)
        if 'class="pair"' in html[start:end]:
            continue
        panes = []
        for (name, side), fa, label in ((files[0], f, "Reference"), (files[1], g, "Candidate")):
            src = os.path.join(d, fa["shot"])
            key = hashlib.sha256((page + "\0" + fa["shot"]).encode("utf-8")).hexdigest()
            dest = f"shots/{side}-{key}{os.path.splitext(fa['shot'])[1][:10]}"
            if not fa["shot"].startswith(report + "/shots/"):
                shutil.copyfile(src, os.path.join(d, report, dest))
            else:
                dest = os.path.relpath(fa["shot"], report)
            url = fa["url"]
            where = "file " + os.path.basename(url) if url.endswith(".mhtml") else url
            panes.append(f'<div class="pane"><div class="cap"><b>{label}</b><span title="{where}">{where}</span></div>'
                         f'<div class="scroll"><img src="{dest}" loading="lazy" alt="{label} page"></div></div>')
        html = html[:end] + '<div class="pair">' + "".join(panes) + "</div>" + html[end:]
    open(page_path, "w").write(html)


def main(d):
    for report, files, folders in SETS:
        show_unscored(d, report, files)
        facts = {name: json.load(open(os.path.join(d, name))) for name, side in files}
        scored = {p for p in facts[files[0][0]] if all("measurement_error" not in facts[n].get(p, {"measurement_error": 1}) for n, s in files)}
        moved, dropped, renamed = 0, [], []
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
                if f["shot"].startswith(report + "/shots/"):
                    # Stored once already (an earlier run). If the report was made again, its new copy is a
                    # duplicate: keep the stored picture, after checking the copy is the same bytes, and point the
                    # report page back at it. A report that was not made again has no new copy.
                    if os.path.exists(os.path.join(d, copy)):
                        if open(os.path.join(d, copy), "rb").read() != open(os.path.join(d, f["shot"]), "rb").read():
                            raise SystemExit(f"{name} {page}: the report's copy differs from the stored picture")
                        os.remove(os.path.join(d, copy))
                        renamed.append((os.path.relpath(copy, report), os.path.relpath(f["shot"], report)))
                    continue
                if not os.path.exists(os.path.join(d, copy)):
                    raise SystemExit(f"{name} {page}: the report has no copy {copy}; run layout_compare.py first")
                f["shot"] = copy
                moved += 1
        for name, side in files:
            with open(os.path.join(d, name), "w") as fh:
                json.dump(facts[name], fh, indent=1)
                fh.write("\n")
        if renamed:
            page_path = os.path.join(d, report, "index.html")
            html = open(page_path).read()
            for new, old in renamed:
                html = html.replace(new, old)
            open(page_path, "w").write(html)
        used = {os.path.basename(f["shot"]) for name, side in files for f in facts[name].values() if f.get("shot")}
        extra = sorted(set(os.listdir(os.path.join(d, report, "shots"))) - used)
        if extra:
            raise SystemExit(f"{report}/shots holds pictures no facts file names: {', '.join(extra)}")
        for folder in folders:
            shutil.rmtree(os.path.join(d, folder), ignore_errors=True)
        print(f"{report}: {moved} pictures now stored once, in {report}/shots; {len(renamed)} kept as stored"
              + (f"; no picture kept for the unscored {', '.join(dropped)}" if dropped else ""))


if __name__ == "__main__":
    main(sys.argv[1])
