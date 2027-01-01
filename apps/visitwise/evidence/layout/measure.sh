#!/bin/sh
# Measures Visitwise's pages on a running PALE Web Host and compares them with reference.json (the reference
# archives measured offline, facts version 9), with the repository's gui-layout-compare skill. Run from the
# worktree root:
#
#   apps/visitwise/evidence/layout/measure.sh ACCESS_URL [PROVIDER_ID] [SPECIALTY_ID] [REPORT_DIR]
#
# ACCESS_URL is the link the Host prints (http://127.0.0.1:PORT/#access=...). PROVIDER_ID (default prv-z12637, the
# pediatrician whose Zocdoc profile is the reference) is the profile measured as "provider"; SPECIALTY_ID (default
# pediatricians) is the specialty of "results" and
# "specialty-city", as in the reference. Writes candidate.json, layout-compare.txt and the Visitwise pictures
# (shots-app/) here, and the report page index.html to REPORT_DIR (default report/ here). The reference side shows
# the redacted pictures in shots-ref/ that reference.json names (drawn by redact-ref-shots.py). layout_report.py
# copies both sides' pictures into REPORT_DIR/shots/; the last step points index.html at the pictures in shots-ref/
# and shots-app/ instead and deletes the copies, so each picture is in the checkout once. It also deletes pictures
# in shots-app/ that candidate.json no longer names. Then the same pages at 1280 x 800 and 390 x 844: candidate-1280.json
# and candidate-390.json, compared with reference-1280.json and reference-390.json (measure-ref.sh) in
# layout-compare-1280.txt and layout-compare-390.txt (the provider pair has no reference at 390; see README.md), and
# app-shots.py draws every page whole at the three widths in shots-app-full/ and measures how wide each is laid out
# in widths-app.json. Last, the report's Visitwise side is pointed at shots-app-full/<pair>.jpg, so both sides show
# whole pages. app-shots.py covers reviewers' names and review texts with grey boxes, as the reference pictures are
# covered; the tool's own pictures in shots-app/ have no boxes, so after the report is built they are deleted and
# candidate.json's shot keys name shots-app-full/<pair>.jpg. Uses docker with Playwright 1.56 (Python), on the host
# network so it reaches the Host on
# 127.0.0.1. At the end log-out.py logs the account out and the home page is measured once more at the three widths, as
# the reference was saved by somebody not signed in: candidate-logged-out.json and layout-compare-logged-out.txt, with
# its pictures shots-app-full/home-logged-out*.jpg. ../shrink-pictures.sh then makes all pictures WebP. PLAYWRIGHT_DEPS is a folder holding the playwright Python package (default /tmp/pwdeps).
set -e
ACCESS=${1:?usage: measure.sh ACCESS_URL [PROVIDER_ID] [SPECIALTY_ID] [REPORT_DIR]}
PROVIDER=${2:-prv-z12637}
SPECIALTY=${3:-pediatricians}
HERE=$(cd "$(dirname "$0")" && pwd)
REPORT=${4:-$HERE/report}
ROOT=$(cd "$HERE/../../../.." && pwd)
SKILL=$ROOT/skills/env/skills/gui-layout-compare/scripts
DEPS=${PLAYWRIGHT_DEPS:-/tmp/pwdeps}
BASE=${ACCESS%%/#*}
mkdir -p "$REPORT" "$HERE/shots-app"
docker run --rm --network host --user "$(id -u):$(id -g)" -e HOME=/tmp -v "$DEPS":/deps:ro -e PYTHONPATH=/deps -v "$SKILL":/scripts:ro -v "$HERE":/work \
  -v "$REPORT":/report mcr.microsoft.com/playwright/python:v1.56.0-noble sh -c "
  python3 /scripts/layout_facts.py /work/candidate.json --width 1920 --height 1080 --browser chromium --settle-ms 1200 \
    --shots /work/shots-app --first '$ACCESS' \
    home='$BASE/' results='$BASE/search?specialty=$SPECIALTY' provider='$BASE/doctor/$PROVIDER' \
    specialties='$BASE/specialties' specialty-city='$BASE/specialties/$SPECIALTY' &&
  python3 /scripts/layout_compare.py /work/reference.json /work/candidate.json --report /report \
    --title 'Visitwise and the reference pages'" > "$HERE/layout-compare.txt"
python3 -I - "$HERE" "$REPORT" <<'EOF'
import hashlib, json, os, re, shutil, sys
here, report = sys.argv[1:3]
digest = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest()
named = {os.path.basename(p['shot']) for p in json.load(open(os.path.join(here, 'candidate.json'))).values() if p.get('shot')}
for f in os.listdir(os.path.join(here, 'shots-app')):
    if f not in named: os.remove(os.path.join(here, 'shots-app', f))
by_bytes = {}
for d in ('shots-ref', 'shots-app'):
    for f in sorted(os.listdir(os.path.join(here, d))): by_bytes[digest(os.path.join(here, d, f))] = os.path.join(here, d, f)
index, copies = os.path.join(report, 'index.html'), os.path.join(report, 'shots')
html = open(index).read()
for f in sorted(os.listdir(copies)):
    src = by_bytes.get(digest(os.path.join(copies, f)))
    if not src: sys.exit('measure.sh: report/shots/' + f + ' matches no picture in shots-ref/ or shots-app/; copies kept')
    html = html.replace('shots/' + f, os.path.relpath(src, report))
if re.search(r'["(]shots/', html): sys.exit('measure.sh: index.html still names report/shots/; copies kept')
open(index, 'w').write(html)
shutil.rmtree(copies)
EOF
PAGES4="home='$BASE/' results='$BASE/search?specialty=$SPECIALTY' specialties='$BASE/specialties' specialty-city='$BASE/specialties/$SPECIALTY'"
docker run --rm --network host --user "$(id -u):$(id -g)" -e HOME=/tmp -v "$DEPS":/deps:ro -e PYTHONPATH=/deps -v "$SKILL":/scripts:ro -v "$HERE":/work \
  mcr.microsoft.com/playwright/python:v1.56.0-noble sh -c "
  python3 /scripts/layout_facts.py /work/candidate-1280.json --width 1280 --height 800 --browser chromium --settle-ms 1200 \
    --first '$ACCESS' $PAGES4 provider='$BASE/doctor/$PROVIDER' > /dev/null &&
  python3 /scripts/layout_compare.py /work/reference-1280.json /work/candidate-1280.json --no-report \
    --title 'Visitwise and the reference pages at 1280 px' > /work/layout-compare-1280.txt &&
  python3 /scripts/layout_facts.py /work/candidate-390.json --width 390 --height 844 --browser chromium --settle-ms 1200 \
    --first '$ACCESS' $PAGES4 > /dev/null &&
  python3 /scripts/layout_compare.py /work/reference-390.json /work/candidate-390.json --no-report \
    --title 'Visitwise and the reference pages at 390 px' > /work/layout-compare-390.txt &&
  python3 /work/app-shots.py '$ACCESS' /work/shots-app-full /work/widths-app.json home=/ 'results=/search?specialty=$SPECIALTY' \
    provider=/doctor/$PROVIDER specialties=/specialties specialty-city=/specialties/$SPECIALTY > /dev/null"
# The reference pictures are whole pages, so the report shows Visitwise's whole pages too (shots-app-full/<pair>.jpg,
# 1920 px wide) in place of the tool's first 2,400 px.
python3 -I - "$HERE" "$REPORT" <<'EOF'
import os, re, sys
here, report = sys.argv[1:3]
index = os.path.join(report, 'index.html')
html, n = re.subn(r'"[^"]*shots-app/([a-z-]+)-[0-9a-f]{64}\.jpg"',
                  lambda m: '"' + os.path.relpath(os.path.join(here, 'shots-app-full', m.group(1) + '.jpg'), report) + '"',
                  open(index).read())
for name in re.findall(r'shots-app-full/([a-z-]+)\.jpg', html):
    if not os.path.exists(os.path.join(here, 'shots-app-full', name + '.jpg')): sys.exit('measure.sh: no shots-app-full/' + name + '.jpg')
if n != 5: sys.exit('measure.sh: expected 5 Visitwise pictures in index.html, found %d' % n)
open(index, 'w').write(html)
EOF
# The tool's own pictures (shots-app/, the first 2,400 px) have no boxes over reviewers' names and review texts, and
# the report no longer shows them: they are deleted, and candidate.json's shot keys name the redacted whole pages.
python3 -I - "$HERE" <<'EOF'
import json, os, shutil, sys
here = sys.argv[1]
path = os.path.join(here, 'candidate.json')
cand = json.load(open(path))
for name, page in cand.items():
    if isinstance(page, dict) and page.get('shot'):
        page['shot'] = 'shots-app-full/' + name + '.jpg'
        if not os.path.exists(os.path.join(here, page['shot'])): sys.exit('measure.sh: no ' + page['shot'])
with open(path, 'w') as f:
    json.dump(cand, f, indent=1)
    f.write('\n')
shutil.rmtree(os.path.join(here, 'shots-app'), ignore_errors=True)
EOF
# The home page again, logged out.
docker run --rm --network host --user "$(id -u):$(id -g)" -e HOME=/tmp -v "$DEPS":/deps:ro -e PYTHONPATH=/deps -v "$SKILL":/scripts:ro -v "$HERE":/work \
  mcr.microsoft.com/playwright/python:v1.56.0-noble sh -c "
  python3 /work/log-out.py '$ACCESS' && mkdir -p /tmp/o && : > /work/layout-compare-logged-out.txt &&
  for s in '1920 1080 -' '1280 800 -1280' '390 844 -390'; do set -- \$s; x=\$3; [ \$x = - ] && x=
    python3 /scripts/layout_facts.py /tmp/o/c\$1.json --width \$1 --height \$2 --browser chromium --settle-ms 1200 --first '$ACCESS' home='$BASE/' > /dev/null &&
    python3 -c \"import json; json.dump({'home': json.load(open('/work/reference\$x.json'))['home']}, open('/tmp/o/r.json', 'w'))\" &&
    python3 /scripts/layout_compare.py /tmp/o/r.json /tmp/o/c\$1.json --no-report --title 'Home page, logged out, at '\$1' px' >> /work/layout-compare-logged-out.txt || exit 1
  done
  python3 -c \"import json; json.dump({w: json.load(open('/tmp/o/c' + w + '.json'))['home'] for w in ('1920', '1280', '390')}, open('/work/candidate-logged-out.json', 'w'), indent=1)\" &&
  python3 /work/app-shots.py '$ACCESS' /work/shots-app-full /tmp/o/w.json home-logged-out=/ > /dev/null"
tail -n 1 "$HERE/layout-compare.txt" "$HERE/layout-compare-1280.txt" "$HERE/layout-compare-390.txt"; grep average "$HERE/layout-compare-logged-out.txt"
