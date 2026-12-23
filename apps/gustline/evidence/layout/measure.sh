#!/bin/sh
# Measures the weather.gov reference pages and the Gustline pages, scores them and writes the reports, with the
# gui-layout-compare skill. Run from the repository root with Python 3.9+ and `pip install playwright`:
#   node apps/gustline/evidence/layout/serve.cjs --pack commuter-week --until 2026-12-10T07:30:00-08:00 --port 4318 &
#   MHTML=/path/to/gustline-reference-mhtml sh apps/gustline/evidence/layout/measure.sh "http://127.0.0.1:4318/#access=…"
# The references are the MHTML files scripts/capture-references.cjs saved from live weather.gov (kept outside the
# repository; README.md says where), so the measurement can be rerun on exactly the captured pages. The Gustline
# side is the commuter-week pack with its real events up to 7:30 am PST on 10 December 2026.
# PYTHON and LAYOUT_BROWSER can be set; OUT defaults to this folder.
#
# Three runs:
#   - the layout run (reference.json, candidate.json, layout-compare.txt, report/) at 1280 x 900;
#   - phone/: the point forecast at 390 x 844;
#   - text-pages/: pairs that compare fewer than eight of the thirteen structures (home, forecast discussion, fire
#     weather, observation history, hourly graph, glossary, weather radio) or none (the hazards pages); scored for
#     information only, README.md explains why.
set -eu
ACCESS="$1"; PY="${PYTHON:-python3}"; BROWSER="${LAYOUT_BROWSER:-chromium}"; M="${MHTML:?set MHTML to the reference MHTML folder}"
HERE="$(cd "$(dirname "$0")" && pwd)"; OUT="${OUT:-$HERE}"; S="skills/env/skills/gui-layout-compare/scripts"
O="$(echo "$ACCESS" | sed 's|/#access=.*||')"
R() { echo "file://$M/$1.mhtml"; }
FACTS() { "$PY" "$S/layout_facts.py" "$@" --browser "$BROWSER"; }
FACTS "$OUT/reference.json" --width 1280 --height 900 --settle-ms 3000 --shots "$OUT/shots-ref" \
  "place=$(R r-w1-3-point-forecast)" "hazard=$(R r-w4-1-forecast-with-hazard)" "tabular=$(R r-w2-3-tabular)" "office=$(R r-w5-5-office-page)"
FACTS "$OUT/candidate.json" --width 1280 --height 900 --settle-ms 1500 --shots "$OUT/shots-app" --first "$ACCESS" \
  "place=$O/forecast/pl-maple-gran" "hazard=$O/forecast/pl-home-ash" "tabular=$O/forecast/pl-home-ash/tabular" "office=$O/office/pl-home-ash"
"$PY" "$S/layout_compare.py" "$OUT/reference.json" "$OUT/candidate.json" --title "Gustline and weather.gov" --report "$OUT/report" > "$OUT/layout-compare.txt"
mkdir -p "$OUT/phone"
FACTS "$OUT/phone/reference.json" --width 390 --height 844 --settle-ms 3000 --shots "$OUT/phone/shots-ref" "phone=$(R r-w2-1-point-forecast-phone)"
FACTS "$OUT/phone/candidate.json" --width 390 --height 844 --settle-ms 1500 --shots "$OUT/phone/shots-app" --first "$ACCESS" "phone=$O/forecast/pl-home-ash"
"$PY" "$S/layout_compare.py" "$OUT/phone/reference.json" "$OUT/phone/candidate.json" --title "Gustline and weather.gov at 390 px" --report "$OUT/phone/report" > "$OUT/phone/layout-compare.txt" || true
mkdir -p "$OUT/text-pages"
FACTS "$OUT/text-pages/reference.json" --width 1280 --height 900 --settle-ms 3000 --shots "$OUT/text-pages/shots-ref" "home=$(R r-w1-1-home)" \
  "discussion=$(R r-w2-4-forecast-discussion)" "observations=$(R r-w2-5-observation-history)" "alert=$(R r-w4-2-hazard-text)" "alerts=$(R r-w5-6-hazards-text-office)" \
  "fire=$(R r-w5-2-fire-weather)" "graph=$(R r-w2-2-hourly-graph)" "glossary=$(R r-w5-1-glossary)" "radio=$(R r-w5-4-noaa-weather-radio)"
FACTS "$OUT/text-pages/candidate.json" --width 1280 --height 900 --settle-ms 1500 --shots "$OUT/text-pages/shots-app" --first "$ACCESS" \
  "home=$O/" "discussion=$O/forecast/pl-home-ash/discussion?provider=regional_office" "observations=$O/obhistory/pl-home-ash" \
  "alert=$O/alerts/al-sto-2026-fgy-33" "alerts=$O/alerts?place=pl-home-ash" "fire=$O/forecast/pl-home-ash/fire" \
  "graph=$O/forecast/pl-home-ash/graph" "glossary=$O/glossary?letter=F" "radio=$O/nwr"
"$PY" "$S/layout_compare.py" "$OUT/text-pages/reference.json" "$OUT/text-pages/candidate.json" --title "Gustline and weather.gov: text pages (information only)" \
  --report "$OUT/text-pages/report" > "$OUT/text-pages/layout-compare.txt" || true
# The facts files name each reference by its file in the MHTML folder only, not by its path on this machine.
for f in "$OUT/reference.json" "$OUT/phone/reference.json" "$OUT/text-pages/reference.json"; do sed -i "s|file://$M/|file://MHTML/|g" "$f"; done
tail -n 1 "$OUT/layout-compare.txt"; tail -n 1 "$OUT/phone/layout-compare.txt"
