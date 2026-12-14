#!/bin/bash
# The real-news layout run (real-news/): Dayline's landing front in the real-news run against Google News's Home page, at
# 1360x900 and at 390x844. The earlier pairs (../reference.json, ../phone/) are not measured again here. From the
# repository root:
#   PY=... MHTML=... PORT=8841 apps/dayline/evidence/layout/capture/measure-real-news.sh
# PY: Python with Playwright 1.56 (pip install playwright==1.56.0); Google Chrome installed (--browser chrome, the skill's
#   default). The skill's scripts are used unmodified.
# MHTML: the folder of Google News pages saved by hand, signed in, by the contributor; never published (see ../README.md).
#   It holds 2026-12-11/home-desktop.mhtml (the desktop Home page, saved 2026-12-11 in Brave) and 2026-12-13/home-phone.mhtml
#   (the Home page at phone width, saved 2026-12-14 01:25:09 UTC, the evening of 2026-12-13 in the contributor's zone, in
#   Google Chrome's DevTools device mode with the iPhone 16 preset, about 393 px wide; measured at 390x844).
# PORT: a free port for Dayline's Host (default 8841). The run's state goes to a temporary directory.
set -eu
L=apps/dayline/evidence/layout
R=$L/real-news
SKILL=$PWD/skills/env/skills/gui-layout-compare/scripts
: "${PY:?set PY}" "${MHTML:?set MHTML}"
PORT=${PORT:-8841}
TMP=$(mktemp -d) HOST=
trap '[ -z "$HOST" ] || kill $HOST' EXIT
facts() { (cd "$1" && shift && "$PY" "$SKILL/layout_facts.py" "$@"); }
D="--width 1360 --height 900" P="--width 390 --height 844"
rm -rf "$R/shots-ref" "$R/shots-app" "$R/report" "$R/phone" && mkdir -p "$R/phone"

# 1. The reference pages, rendered by installed Google Chrome from the saved files, from the top.
facts "$R" reference.json $D --shots shots-ref home="file://$MHTML/2026-12-11/home-desktop.mhtml"
facts "$R/phone" reference.json $P --shots shots-ref home="file://$MHTML/2026-12-13/home-phone.mhtml"

# 2. Blur the account, bylines, news photos and what the signed-in pages show about the contributor (the weather chip, the
#    Local news, Picks for you, For you and Your topics cards on a desktop; the local section, headed by the town's
#    name, on a phone), and drop local paths from the facts (the facts are unchanged). The rectangles go to
#    real-news/blur-regions.json.
(cd $L && "$PY" capture/prepare_reference.py "$MHTML/2026-12-11:$MHTML/2026-12-13" real-news/blur-regions.json real-news/reference.json real-news/phone/reference.json)

# 3. Dayline at this commit: the real-news run as shipped (examples/web.cjs --data real-news, a new run at the snapshot's
#    clock), its landing front from the top.
node apps/dayline/examples/web.cjs --data real-news --run layout-real-news --port "$PORT" --state-dir "$TMP/state" > "$TMP/host.log" 2>&1 & HOST=$!
until grep -q '#access=' "$TMP/host.log"; do sleep 1; done
ACCESS=$(grep -o 'http://[^ ]*#access=[0-9a-f]*' "$TMP/host.log")
facts "$R" candidate.json $D --shots shots-app --first "$ACCESS" home="http://127.0.0.1:$PORT/#/front"
facts "$R/phone" candidate.json $P --shots shots-app --first "$ACCESS" home="http://127.0.0.1:$PORT/#/front"
kill $HOST; wait $HOST || true; HOST=

# 4. Score and write the report pages (real-news/report/ and real-news/phone/report/).
(cd "$R" && "$PY" "$SKILL/layout_compare.py" reference.json candidate.json --title "Dayline real-news landing front and Google News Home, 1360x900" > layout-compare.txt)
(cd "$R/phone" && "$PY" "$SKILL/layout_compare.py" reference.json candidate.json --title "Dayline real-news landing front and Google News Home, 390x844" > layout-compare.txt)
tail -n 1 "$R/layout-compare.txt" "$R/phone/layout-compare.txt"
