#!/bin/bash
# The layout run, end to end. A fresh run does not reproduce the committed files byte for byte: the committed
# candidate facts were captured on ports 8845-8849 by a copy of steps 3 and 5 (2026-12-14), and this script serves on 4400-4404, so
# the page addresses recorded in them differ; pictures can differ slightly inside an image, and the report pages differ
# in their build time. The measured scores and flags are what a re-run is compared against. From the repository root:
#   PY=... MHTML=... BEFORE=... apps/dayline/evidence/layout/capture/measure.sh
# PY: Python with Playwright 1.56 (pip install playwright==1.56.0); Google Chrome installed (--browser chrome, the
#   skill's default). The skill's scripts are used unmodified.
# MHTML: the folder of Google News pages saved by hand, signed in, in the contributor's Brave browser (Chromium); never
#   published (see ../README.md). Its subfolder 2026-12-03/ holds the pages of the 2026-12-03 round (sports, sports-menu,
#   full-coverage, saved-4 and saved-3, each -desktop and -phone); the folder itself holds saved-empty.mhtml (2026-12-02).
# BEFORE: a copy of the repository at db11a25 (package 69c0e26, the package pushed before the GUI iteration), made with
#   git archive db11a25 runtime apps/dayline package.json | tar -x -C "$BEFORE"
# Uses ports 4400-4404 and 4405-4409, and temporary directories for the runs' state.
set -eu
L=apps/dayline/evidence/layout
SKILL=$PWD/skills/env/skills/gui-layout-compare/scripts
: "${PY:?set PY}" "${MHTML:?set MHTML}" "${BEFORE:?set BEFORE}"
NEW=$MHTML/2026-12-03
TMP=$(mktemp -d) HOSTS=
trap '[ -z "$HOSTS" ] || kill $HOSTS' EXIT
facts() { (cd "$L/$1" && shift && "$PY" "$SKILL/layout_facts.py" "$@"); }
merge() { (cd "$L" && "$PY" capture/merge_facts.py "$@"); }
compare() { (cd "$L" && "$PY" "$SKILL/layout_compare.py" "$@"); }
start() { node $L/capture/dayline-hosts.cjs "$@" & HOSTS=$!; until [ -s "$1" ]; do sleep 1; done; }
stop() { kill $HOSTS; wait $HOSTS || true; HOSTS=; }
link() { node -p "require('$1').$2"; }
(cd $L && rm -rf shots-ref shots-app report before phone valley sports saved-empty .part-*.json && mkdir -p before phone valley saved-empty)
D="--width 1360 --height 900" P="--width 390 --height 844"

# 1. The reference pages, rendered by installed Google Chrome from the saved files: at 1360x900 the Sports section,
#    Full Coverage of its lead story, and Saved stories with four and then three stories saved; at 390x844 the same
#    pages from the phone markup (saved with the DevTools device toolbar, iPhone 12 Pro), plus the Sports section with
#    the lead story's More menu open, and Saved stories with five and then three. The desktop page with the menu open
#    is not measured: the menu is placed by script and does not appear when the saved page is rendered. The empty Saved
#    stories page (2026-12-02) is measured on its own, in saved-empty/: the skill cannot score an empty page.
#    The Home page (2026-12-11, desktop only: folder $MHTML/2026-12-11/home-desktop.mhtml, saved signed in) is the `home`
#    pair: its Local news, Picks for you, For you and Your topics sections, the weather chip and the account button are
#    blurred by step 2 as well.
facts . reference.json $D --shots shots-ref \
  section="file://$NEW/sports-desktop.mhtml" full-coverage="file://$NEW/full-coverage-desktop.mhtml" \
  saved="file://$NEW/saved-4-desktop.mhtml" saved-after-remove="file://$NEW/saved-3-desktop.mhtml"
facts phone reference.json $P --shots shots-ref \
  section="file://$NEW/sports-phone.mhtml" save-menu="file://$NEW/sports-menu-phone.mhtml" full-coverage="file://$NEW/full-coverage-phone.mhtml" \
  saved="file://$NEW/saved-4-phone.mhtml" saved-after-remove="file://$NEW/saved-3-phone.mhtml"
facts . .part-home-ref.json $D --shots shots-ref home="file://$MHTML/2026-12-11/home-desktop.mhtml"
(cd $L && "$PY" capture/merge_facts.py reference.json reference.json .part-home-ref.json && rm .part-home-ref.json)
facts saved-empty reference.json $D --shots shots-ref saved-empty="file://$MHTML/saved-empty.mhtml"

# 2. Blur the account, other people's posts, bylines, news photos and the contributor's saved stories in the reference
#    pictures, and drop local paths from the facts (the facts are unchanged).
(cd $L && "$PY" capture/prepare_reference.py "$NEW:$MHTML/2026-12-11:$MHTML" capture/blur-regions.json reference.json phone/reference.json saved-empty/reference.json)

# 3. Dayline at this commit, each page in the state its Google News counterpart was saved in (capture/dayline-hosts.cjs):
#    run A as shipped, for the Sports front page (and its lead edition's More actions menu on a phone) and the Gulls story
#    group; runs S4 and S5 with four and five Sports editions saved; run S3 with those four saved and the first removed
#    again; run C with none. Each run is measured in its own session; the parts are joined in pair order. The Valley
#    front page is kept as context in valley/.
start "$TMP/after.json" 4400 4401 4402 4403 4404
facts . .part-a.json $D --shots shots-app --first "$(link $TMP/after.json a)" \
  section="http://127.0.0.1:4400/#/front/sports" full-coverage="http://127.0.0.1:4400/#/story/gulls-owls" home="http://127.0.0.1:4400/#/front"
facts . .part-s4.json $D --shots shots-app --first "$(link $TMP/after.json s4)" saved="http://127.0.0.1:4401/#/saved"
facts . .part-s3.json $D --shots shots-app --first "$(link $TMP/after.json s3)" saved-after-remove="http://127.0.0.1:4403/#/saved"
merge candidate.json .part-a.json .part-s4.json .part-s3.json --dedupe
facts phone .part-a.json $P --shots shots-app --first "$(link $TMP/after.json a)" \
  section="http://127.0.0.1:4400/#/front/sports" save-menu="http://127.0.0.1:4400/#/front/sports" full-coverage="http://127.0.0.1:4400/#/story/gulls-owls" \
  --click "save-menu=More actions for “Ortega"
facts phone .part-s5.json $P --shots shots-app --first "$(link $TMP/after.json s5)" saved="http://127.0.0.1:4402/#/saved"
facts phone .part-s3.json $P --shots shots-app --first "$(link $TMP/after.json s3)" saved-after-remove="http://127.0.0.1:4403/#/saved"
merge phone/candidate.json phone/.part-a.json phone/.part-s5.json phone/.part-s3.json --dedupe
facts saved-empty candidate.json $D --shots shots-app --first "$(link $TMP/after.json c)" saved-empty="http://127.0.0.1:4404/#/saved"
facts valley candidate.json $D --shots shots --first "$(link $TMP/after.json a)" section="http://127.0.0.1:4400/#/front/local"
stop

# 4. Before: package 69c0e26 in the same states at 1360x900 (its Sports front page holds two stories; its story group
#    opens with an edition in a reading pane).
start "$TMP/before.json" 4405 4406 4407 4408 4409 "$BEFORE"
facts before .part-a.json $D --shots shots --first "$(link $TMP/before.json a)" \
  section="http://127.0.0.1:4405/#/front/sports" full-coverage="http://127.0.0.1:4405/#/story/gulls-owls/gulls-recap-1"
facts before .part-s4.json $D --shots shots --first "$(link $TMP/before.json s4)" saved="http://127.0.0.1:4406/#/saved"
facts before .part-s3.json $D --shots shots --first "$(link $TMP/before.json s3)" saved-after-remove="http://127.0.0.1:4408/#/saved"
merge before/candidate.json before/.part-a.json before/.part-s4.json before/.part-s3.json --dedupe
stop
(cd $L && rm -f .part-*.json phone/.part-*.json before/.part-*.json)

# 5. Scores and the report pages (report/ and phone/report/); the desktop references against "before"; the Valley front
#    page against the Sports section (valley/reference.json, the same facts and picture), as context.
merge valley/reference.json reference.json --only section
compare reference.json candidate.json --title "Dayline and Google News at 1360x900" > $L/layout-compare.txt
compare phone/reference.json phone/candidate.json --title "Dayline and Google News at 390x844" > $L/phone/layout-compare.txt
merge before/reference.json reference.json --only section,full-coverage,saved,saved-after-remove
compare before/reference.json before/candidate.json --title "Dayline before the GUI iteration and Google News" --no-report > $L/before/layout-compare.txt
compare valley/reference.json valley/candidate.json --title "Dayline's Valley front page and Google News's Sports section (context)" --no-report > $L/valley/layout-compare.txt
compare saved-empty/reference.json saved-empty/candidate.json --title "Empty Saved stories (not scored)" --no-report > $L/saved-empty/layout-compare.txt
