#!/bin/sh
# Measures the saved Zocdoc pages offline at 1280 x 800 and 390 x 844 with the repository's gui-layout-compare
# skill, as reference.json measured them at 1920 x 1080, and writes reference-1280.json and reference-390.json here.
# Run from the worktree root, with ARCHIVES the folder holding the five MHTML files (they stay off the repository):
#
#   apps/visitwise/evidence/layout/measure-ref.sh ARCHIVES
#
# Docker runs with --network none, so a page cannot fetch anything. The provider pair is left out at 390: below
# 1,024 px the saved profile lays out nothing (Zocdoc's CSS hides the desktop sheet, and its phone page is drawn by
# script, which an archive does not run), so there is no reference to measure; see README.md.
# PLAYWRIGHT_DEPS is a folder holding the playwright Python package (default /tmp/pwdeps).
set -e
ARCHIVES=$(cd "${1:?usage: measure-ref.sh ARCHIVES}" && pwd)
HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$HERE/../../../.." && pwd)
SKILL=$ROOT/skills/env/skills/gui-layout-compare/scripts
DEPS=${PLAYWRIGHT_DEPS:-/tmp/pwdeps}
docker run --rm --network none --user "$(id -u):$(id -g)" -e HOME=/tmp -v "$DEPS":/deps:ro -e PYTHONPATH=/deps -v "$SKILL":/scripts:ro \
  -v "$ARCHIVES":/refs:ro -v "$HERE":/work mcr.microsoft.com/playwright/python:v1.56.0-noble sh -c "
  python3 /scripts/layout_facts.py /work/reference-1280.json --width 1280 --height 800 --browser chromium --settle-ms 1200 \
    home=file:///refs/home.mhtml results=file:///refs/results.mhtml provider=file:///refs/provider.mhtml \
    specialties=file:///refs/specialties.mhtml specialty-city=file:///refs/specialty-city.mhtml &&
  python3 /scripts/layout_facts.py /work/reference-390.json --width 390 --height 844 --browser chromium --settle-ms 1200 \
    home=file:///refs/home.mhtml results=file:///refs/results.mhtml \
    specialties=file:///refs/specialties.mhtml specialty-city=file:///refs/specialty-city.mhtml"
# The facts hold measurements only (layout_facts.py prints each title; none is written).
python3 -I - "$HERE" <<'EOF'
import json, os, sys
here = sys.argv[1]
for w in ('1280', '390'):
    f = os.path.join(here, 'reference-%s.json' % w)
    facts = json.load(open(f))
    for name, page in facts.items():
        page.pop('title', None)
        if 'shot' in page: page.pop('shot')
    json.dump(facts, open(f, 'w'), indent=1); open(f, 'a').write('\n')
    print(w, {k: v.get('measurement_error', 'ok') for k, v in facts.items()})
EOF
