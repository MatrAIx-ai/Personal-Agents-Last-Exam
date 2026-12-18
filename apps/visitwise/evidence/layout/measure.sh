#!/bin/sh
# Measures Visitwise's pages on a running PALE Web Host and compares them with reference.json (the reference
# archives measured offline, facts version 9), with the repository's gui-layout-compare skill. Run from the
# worktree root:
#
#   apps/visitwise/evidence/layout/measure.sh ACCESS_URL [PROVIDER_ID] [SPECIALTY_ID] [REPORT_DIR]
#
# ACCESS_URL is the link the Host prints (http://127.0.0.1:PORT/#access=...). PROVIDER_ID (default prv-001) is the
# profile measured as "provider"; SPECIALTY_ID (default pediatrics) is the specialty of "results" and
# "specialty-city", as in the reference. Writes candidate.json and layout-compare.txt here; the report page goes to
# REPORT_DIR (default /tmp/visitwise-gui-layout/report), outside the repository, because it shows the reference
# pictures. Uses docker with Playwright 1.56 (Python), on the host network so it reaches the Host on 127.0.0.1;
# PLAYWRIGHT_DEPS is a folder holding the playwright Python package (default /tmp/pwdeps).
set -e
ACCESS=${1:?usage: measure.sh ACCESS_URL [PROVIDER_ID] [SPECIALTY_ID] [REPORT_DIR]}
PROVIDER=${2:-prv-001}
SPECIALTY=${3:-pediatrics}
REPORT=${4:-/tmp/visitwise-gui-layout/report}
HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$HERE/../../../.." && pwd)
SKILL=$ROOT/skills/env/skills/gui-layout-compare/scripts
DEPS=${PLAYWRIGHT_DEPS:-/tmp/pwdeps}
BASE=${ACCESS%%/#*}
mkdir -p "$REPORT"
docker run --rm --network host -v "$DEPS":/deps:ro -e PYTHONPATH=/deps -v "$SKILL":/scripts:ro -v "$HERE":/work \
  -v "$REPORT":/report mcr.microsoft.com/playwright/python:v1.56.0-noble sh -c "
  python3 /scripts/layout_facts.py /work/candidate.json --width 1920 --height 1080 --browser chromium --settle-ms 1200 \
    --shots /report/shots-app --first '$ACCESS' \
    home='$BASE/' results='$BASE/search?specialty=$SPECIALTY' provider='$BASE/doctor/$PROVIDER' \
    specialties='$BASE/specialties' specialty-city='$BASE/specialties/$SPECIALTY' &&
  python3 /scripts/layout_compare.py /work/reference.json /work/candidate.json --report /report \
    --title 'Visitwise and the reference pages'" > "$HERE/layout-compare.txt"
tail -n 1 "$HERE/layout-compare.txt"
