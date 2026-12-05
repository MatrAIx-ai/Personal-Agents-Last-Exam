#!/bin/sh
# Measures the original pages (live weather.gov) and the Gustline pages, scores them and writes the reports, with the
# gui-layout-compare skill. Run from the repository root, with network access, Python 3.9+ and `pip install playwright`:
#   node apps/gustline/evidence/layout/serve.cjs --port 4318 &
#   sh apps/gustline/evidence/layout/measure.sh "http://127.0.0.1:4318/#access=…" "<lat>,<lon>" "<showsigwx URL>"
# The second and third arguments name a weather.gov point with a hazard in effect when the script runs, and that
# hazard's text page (README.md says which were used). PYTHON and LAYOUT_BROWSER can be set; OUT defaults to this folder.
#
# Two runs:
#   - the layout run (reference.json, candidate.json, layout-compare.txt, report/): the pages where weather.gov's own
#     page has enough measurable structure for a score;
#   - text-pages/: weather.gov pages the measure finds three to six structures on (home page, forecast discussion,
#     observation history) or none (hazard text). They are scored for information only; README.md explains why.
set -eu
ACCESS="$1"; HAZPOINT="$2"; HAZARD="$3"; PY="${PYTHON:-python3}"; BROWSER="${LAYOUT_BROWSER:-chromium}"
HERE="$(cd "$(dirname "$0")" && pwd)"; OUT="${OUT:-$HERE}"; S="skills/env/skills/gui-layout-compare/scripts"
O="$(echo "$ACCESS" | sed 's|/#access=.*||')"
LAT="${HAZPOINT%,*}"; LON="${HAZPOINT#*,}"
# Davis, California: the real town that Gustline's fictional Cedar Basin sits at (38.55 N, 121.74 W).
P="lat=38.5449&lon=-121.7405"
FACTS() { "$PY" "$S/layout_facts.py" "$@" --width 1280 --height 900 --browser "$BROWSER"; }
FACTS "$OUT/reference.json" --settle-ms 3000 --shots "$OUT/shots-ref" \
  "place=https://forecast.weather.gov/MapClick.php?$P" "hazard=https://forecast.weather.gov/MapClick.php?lat=$LAT&lon=$LON" \
  "graph=https://forecast.weather.gov/MapClick.php?$P&unit=0&lg=english&FcstType=graphical" \
  "tabular=https://forecast.weather.gov/MapClick.php?$P&unit=0&lg=english&FcstType=digital"
FACTS "$OUT/candidate.json" --settle-ms 1500 --shots "$OUT/shots-app" --first "$ACCESS" \
  "place=$O/forecast/pl-dunes" "hazard=$O/forecast/pl-school" "graph=$O/forecast/pl-school/graph" "tabular=$O/forecast/pl-school/tabular"
"$PY" "$S/layout_compare.py" "$OUT/reference.json" "$OUT/candidate.json" --title "Gustline and weather.gov" --report "$OUT/report" > "$OUT/layout-compare.txt"
mkdir -p "$OUT/text-pages"
FACTS "$OUT/text-pages/reference.json" --settle-ms 3000 --shots "$OUT/text-pages/shots-ref" home=https://www.weather.gov/ \
  "discussion=https://forecast.weather.gov/product.php?site=STO&issuedby=STO&product=AFD" "observations=https://forecast.weather.gov/data/obhistory/KEDU.html" "alert=$HAZARD"
FACTS "$OUT/text-pages/candidate.json" --settle-ms 1500 --shots "$OUT/text-pages/shots-app" --first "$ACCESS" \
  "home=$O/" "discussion=$O/forecast/pl-school/discussion" "observations=$O/obhistory/pl-school" "alert=$O/alerts/aqa-77"
"$PY" "$S/layout_compare.py" "$OUT/text-pages/reference.json" "$OUT/text-pages/candidate.json" --title "Gustline and weather.gov: text pages (information only)" \
  --report "$OUT/text-pages/report" > "$OUT/text-pages/layout-compare.txt" || true
tail -n 1 "$OUT/layout-compare.txt"
