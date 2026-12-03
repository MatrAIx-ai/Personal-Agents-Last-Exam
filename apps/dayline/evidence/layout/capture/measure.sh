#!/bin/bash
# The layout run, end to end. Run in a fresh copy of the repository, it reproduces the committed facts files,
# capture/blur-regions.json, the blurred reference pictures and the layout-compare.txt files byte for byte; Dayline's
# pictures can differ slightly inside an image, and report/index.html differs in its build time. From the repository root:
#   PY=... MHTML=... BEFORE=... apps/dayline/evidence/layout/capture/measure.sh
# PY: Python with Playwright 1.56 (pip install playwright==1.56.0); Google Chrome installed (--browser chrome, the
#   skill's default). The skill's scripts are used unmodified.
# MHTML: the folder holding section.mhtml, full-coverage.mhtml, save-menu.mhtml, saved.mhtml and saved-empty.mhtml,
#   saved by the contributor from Google News (never published; see ../README.md).
# BEFORE: a copy of the repository at db11a25 (package 69c0e26, the package pushed before this round), made with
#   git archive db11a25 runtime apps/dayline package.json | tar -x -C "$BEFORE"
# Uses ports 4400-4402 and 4403-4405, and temporary directories for the runs' state.
set -eu
L=apps/dayline/evidence/layout
SKILL=$PWD/skills/env/skills/gui-layout-compare/scripts
: "${PY:?set PY}" "${MHTML:?set MHTML}" "${BEFORE:?set BEFORE}"
TMP=$(mktemp -d) HOSTS=
trap '[ -z "$HOSTS" ] || kill $HOSTS' EXIT
facts() { (cd "$L/$1" && shift && "$PY" "$SKILL/layout_facts.py" "$@"); }
merge() { (cd "$L" && "$PY" capture/merge_facts.py "$@"); }
compare() { (cd "$L" && "$PY" "$SKILL/layout_compare.py" "$@"); }
start() { node $L/capture/dayline-hosts.cjs "$@" & HOSTS=$!; until [ -s "$1" ]; do sleep 1; done; }
stop() { kill $HOSTS; wait $HOSTS || true; HOSTS=; }
link() { node -p "require('$1').$2"; }
(cd $L && rm -rf shots-ref shots-app report before/candidate.json before/shots sports/candidate.json sports/reference.json sports/shots saved-empty .part-*.json before/.part-*.json && mkdir -p before sports saved-empty)
W="--width 1360 --height 900"

# 1. The reference pages: the Google News pages saved by hand in the contributor's Brave browser (Chromium), rendered
#    by installed Google Chrome at 1360x900. The empty Saved stories page
#    is measured on its own, in saved-empty/: the skill cannot score an empty page, so it is left out of both lists.
facts . reference.json $W --shots shots-ref \
  section="file://$MHTML/section.mhtml" full-coverage="file://$MHTML/full-coverage.mhtml" save-menu="file://$MHTML/save-menu.mhtml" \
  saved="file://$MHTML/saved.mhtml"
facts saved-empty reference.json $W --shots shots-ref saved-empty="file://$MHTML/saved-empty.mhtml"

# 2. Blur the account, other people's posts, bylines, news photos and the contributor's saved stories in the reference
#    pictures, and drop local paths from the facts (the facts are unchanged).
(cd $L && "$PY" capture/prepare_reference.py "$MHTML" capture/blur-regions.json reference.json saved-empty/reference.json)

# 3. Dayline at this commit (capture/dayline-hosts.cjs). Run A: the Valley front page for section and save-menu (with
#    the lead edition's More actions menu open), the Gulls story group for full-coverage; run B: the reading list after
#    saving the recap. Each run is measured in its own session, then the parts are joined in pair order. Run C: the
#    empty reading list, in saved-empty/. Then the Sports front page in the section and save-menu pairs, kept as
#    context in sports/.
start "$TMP/after.json" 4400 4401 4402
facts . .part-a.json $W --shots shots-app --first "$(link $TMP/after.json a)" \
  section="http://127.0.0.1:4400/#/front/local" full-coverage="http://127.0.0.1:4400/#/story/gulls-owls" \
  save-menu="http://127.0.0.1:4400/#/front/local" --click "save-menu=More actions for “Valley libraries"
facts . .part-b.json $W --shots shots-app --first "$(link $TMP/after.json b)" saved="http://127.0.0.1:4401/#/saved"
merge candidate.json .part-a.json .part-b.json --dedupe
facts saved-empty candidate.json $W --shots shots-app --first "$(link $TMP/after.json c)" saved-empty="http://127.0.0.1:4402/#/saved"
facts sports candidate.json $W --shots shots --first "$(link $TMP/after.json a)" \
  section="http://127.0.0.1:4400/#/front/sports" save-menu="http://127.0.0.1:4400/#/front/sports" --click "save-menu=More actions for “Ortega"
stop

# 4. Before: package 69c0e26 in the same states. It had no edition menu, so save-menu is the same lead edition open
#    in its reading pane, with "Save to reading list"; full-coverage is the story group with an edition open.
start "$TMP/before.json" 4403 4404 4405 "$BEFORE"
facts before .part-a.json $W --shots shots --first "$(link $TMP/before.json a)" \
  section="http://127.0.0.1:4403/#/front/local" full-coverage="http://127.0.0.1:4403/#/story/gulls-owls/gulls-recap-1" \
  save-menu="http://127.0.0.1:4403/#/front/local/library-1"
facts before .part-b.json $W --shots shots --first "$(link $TMP/before.json b)" saved="http://127.0.0.1:4404/#/saved"
merge before/candidate.json before/.part-a.json before/.part-b.json --dedupe
stop
(cd $L && rm -f .part-*.json before/.part-*.json)

# 5. Scores and the report page; the same references against "before", and the Sports context against the section
#    and save-menu references only (sports/reference.json, the same facts and pictures).
merge sports/reference.json reference.json --only section,save-menu
compare reference.json candidate.json --title "Dayline and Google News" > $L/layout-compare.txt
compare reference.json before/candidate.json --title "Dayline before this round and Google News" --no-report > $L/before/layout-compare.txt
compare sports/reference.json sports/candidate.json --title "Dayline's Sports front page and Google News (context)" --no-report > $L/sports/layout-compare.txt
compare saved-empty/reference.json saved-empty/candidate.json --title "Empty Saved stories (not scored)" --no-report > $L/saved-empty/layout-compare.txt
