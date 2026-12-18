#!/bin/sh
# Measures Visitwise's pages on a running PALE Web Host and compares them with reference.json (the reference
# archives measured offline, facts version 9), with the repository's gui-layout-compare skill. Run from the
# worktree root:
#
#   apps/visitwise/evidence/layout/measure.sh ACCESS_URL [PROVIDER_ID] [SPECIALTY_ID] [REPORT_DIR]
#
# ACCESS_URL is the link the Host prints (http://127.0.0.1:PORT/#access=...). PROVIDER_ID (default prv-001) is the
# profile measured as "provider"; SPECIALTY_ID (default pediatrics) is the specialty of "results" and
# "specialty-city", as in the reference. Writes candidate.json, layout-compare.txt and the Visitwise pictures
# (shots-app/) here, and the report page index.html to REPORT_DIR (default report/ here). The reference side shows
# the redacted pictures in shots-ref/ that reference.json names (drawn by redact-ref-shots.py). layout_report.py
# copies both sides' pictures into REPORT_DIR/shots/; the last step points index.html at the pictures in shots-ref/
# and shots-app/ instead and deletes the copies, so each picture is in the checkout once. It also deletes pictures
# in shots-app/ that candidate.json no longer names. Uses docker with Playwright 1.56 (Python), on the host network so it reaches the
# Host on 127.0.0.1; PLAYWRIGHT_DEPS is a folder holding the playwright Python package (default /tmp/pwdeps).
set -e
ACCESS=${1:?usage: measure.sh ACCESS_URL [PROVIDER_ID] [SPECIALTY_ID] [REPORT_DIR]}
PROVIDER=${2:-prv-001}
SPECIALTY=${3:-pediatrics}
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
tail -n 1 "$HERE/layout-compare.txt"
