#!/bin/bash
# The layout run, end to end. Run in a fresh copy of the repository, it reproduces the committed facts files,
# capture/blur-regions.json, the blurred reference pictures and the layout-compare.txt files byte for byte; Dayline's
# pictures can differ slightly inside an image, and report/index.html differs in its build time. From the repository root:
#   PY=... MHTML=... BEFORE=... apps/dayline/evidence/layout/capture/measure.sh
# PY: Python with Playwright 1.56 (pip install playwright==1.56.0); Google Chrome installed (--browser chrome, the
#   skill's default). The skill's scripts are used unmodified.
# MHTML: the folder holding section.mhtml, full-coverage.mhtml and save-menu.mhtml, saved by the contributor from
#   Google News (never published; see ../README.md).
# BEFORE: a copy of the repository at db11a25 (package 69c0e26, the package pushed before this round), made with
#   git archive db11a25 runtime apps/dayline package.json | tar -x -C "$BEFORE"
# Uses ports 4400-4401 and 4403-4404, and temporary directories for the runs' state.
set -eu
L=apps/dayline/evidence/layout
SKILL=$PWD/skills/env/skills/gui-layout-compare/scripts
: "${PY:?set PY}" "${MHTML:?set MHTML}" "${BEFORE:?set BEFORE}"
TMP=$(mktemp -d) HOSTS=
trap '[ -z "$HOSTS" ] || kill $HOSTS' EXIT
facts() { (cd "$L/$1" && shift && "$PY" "$SKILL/layout_facts.py" "$@"); }
compare() { (cd "$L" && "$PY" "$SKILL/layout_compare.py" "$@"); }
start() { node $L/capture/dayline-hosts.cjs "$@" & HOSTS=$!; until [ -s "$1" ]; do sleep 1; done; }
stop() { kill $HOSTS; wait $HOSTS || true; HOSTS=; }
(cd $L && rm -rf shots-ref shots-app report before/candidate.json before/shots sports/candidate.json sports/shots && mkdir -p before sports)

# 1. The reference pages: the saved Google News pages, rendered by Chrome at 1360x900.
facts . reference.json --width 1360 --height 900 --shots shots-ref \
  section="file://$MHTML/section.mhtml" full-coverage="file://$MHTML/full-coverage.mhtml" save-menu="file://$MHTML/save-menu.mhtml"

# 2. Blur the account, other people's posts, bylines and news photos in the reference pictures, and drop local paths
#    from reference.json (the facts are unchanged).
(cd $L && "$PY" capture/prepare_reference.py reference.json "$MHTML" capture/blur-regions.json)

# 3. Dayline at this commit, run A of capture/dayline-hosts.cjs: the Valley front page for section and save-menu
#    (with the lead edition's More actions menu open), the Gulls story group for full-coverage. Then the Sports front
#    page in the same pairs, kept as context in sports/.
start "$TMP/after.json" 4400 4401
A=$(node -p "require('$TMP/after.json').a")
facts . candidate.json --width 1360 --height 900 --shots shots-app --first "$A" \
  section="http://127.0.0.1:4400/#/front/local" full-coverage="http://127.0.0.1:4400/#/story/gulls-owls" \
  save-menu="http://127.0.0.1:4400/#/front/local" --click "save-menu=More actions for “Valley libraries"
facts sports candidate.json --width 1360 --height 900 --shots shots --first "$A" \
  section="http://127.0.0.1:4400/#/front/sports" full-coverage="http://127.0.0.1:4400/#/story/gulls-owls" \
  save-menu="http://127.0.0.1:4400/#/front/sports" --click "save-menu=More actions for “Ortega"
stop

# 4. Before: package 69c0e26 in the same states. It had no edition menu, so save-menu is the same lead edition open
#    in its reading pane, with "Save to reading list"; full-coverage is the story group with an edition open.
start "$TMP/before.json" 4403 4404 "$BEFORE"
B=$(node -p "require('$TMP/before.json').a")
facts before candidate.json --width 1360 --height 900 --shots shots --first "$B" \
  section="http://127.0.0.1:4403/#/front/local" full-coverage="http://127.0.0.1:4403/#/story/gulls-owls/gulls-recap-1" \
  save-menu="http://127.0.0.1:4403/#/front/local/library-1"
stop

# 5. Scores and the report page; the same references against "before" and against the Sports context.
compare reference.json candidate.json --title "Dayline and Google News" > $L/layout-compare.txt
compare reference.json before/candidate.json --title "Dayline before this round and Google News" --no-report > $L/before/layout-compare.txt
compare reference.json sports/candidate.json --title "Dayline's Sports front page and Google News (context)" --no-report > $L/sports/layout-compare.txt
