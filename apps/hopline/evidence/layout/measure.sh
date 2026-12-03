#!/bin/sh
# Measures the original pages (live mbta.com) and the Hopline pages, scores them and writes the report, with the
# gui-layout-compare skill. Run from the repository root, with network access, Python 3.9+ and `pip install playwright`:
#   node apps/hopline/evidence/layout/serve.cjs --events apps/hopline/evidence/layout/disruption.json --port 4317 &
#   sh apps/hopline/evidence/layout/measure.sh "http://127.0.0.1:4317/#access=…"
# PYTHON and LAYOUT_BROWSER (chrome or chromium) can be set; OUT defaults to this folder.
set -eu
ACCESS="$1"; PY="${PYTHON:-python3}"; BROWSER="${LAYOUT_BROWSER:-chromium}"
HERE="$(cd "$(dirname "$0")" && pwd)"; OUT="${OUT:-$HERE}"; S="skills/env/skills/gui-layout-compare/scripts"
O="$(echo "$ACCESS" | sed 's|/#access=.*||')"
# The MBTA results page is a planner link whose `plan` parameter carries the trip: Wood Island to Government Center,
# leave at 8:00 AM, "Prefer accessible routes". Its date is set to tomorrow so the planner shows results.
PLAN="$("$PY" - <<'PY'
import base64, datetime
p = ('jMQXX3VudXNlZF90aW1lcGlja2VyX2FtcG3EAMQZX3VudXNlZF90aW1lcGlja2VyX21pbnV0ZcQAxBJfdW51c2VkX3doZWVsY2hhaXLEAMQIZGF0ZXRpbWXEGTIwMjYtMTItMDFUMDg6MDA6MDAtMDU6MDDEDWRhdGV0aW1lX3R5cGXECGxlYXZlX2F0xARmcm9thMQIbGF0aXR1ZGXECjQyLjM3OTY0MDPECWxvbmdpdHVkZcQLLTcxLjAyMjg2NTTEBG5hbWXEC1dvb2QgSXNsYW5kxAdzdG9wX2lkxAtwbGFjZS13aW1ubMQFbW9kZXOJxANCVVPEBHRydWXEBUZFUlJZxAR0cnVlxARSQUlMxAR0cnVlxAZTVUJXQVnEBHRydWXEDl9wZXJzaXN0ZW50X2lkxAEwxAtfdW51c2VkX0JVU8QAxA1fdW51c2VkX0ZFUlJZxADEDF91bnVzZWRfUkFJTMQAxA5fdW51c2VkX1NVQldBWcQAxA90aW1lcGlja2VyX2FtcG3EAkFNxA90aW1lcGlja2VyX2hvdXLEATjEEXRpbWVwaWNrZXJfbWludXRlxAIwMMQCdG-ExAhsYXRpdHVkZcQJNDIuMzU5NzA1xAlsb25naXR1ZGXECi03MS4wNTkyMTXEBG5hbWXEEUdvdmVybm1lbnQgQ2VudGVyxAdzdG9wX2lkxAtwbGFjZS1nb3ZlcsQKd2hlZWxjaGFpcsQEdHJ1ZQ==')
b = base64.urlsafe_b64decode(p)
day = (datetime.datetime.utcnow() - datetime.timedelta(hours=5) + datetime.timedelta(days=1)).strftime('%Y-%m-%d')
b = b.replace(b'2026-12-01T08:00:00-05:00', (day + 'T08:00:00-05:00').encode())  # same length; EST
print('https://www.mbta.com/trip-planner?plan=' + base64.urlsafe_b64encode(b).decode())
PY
)"
RES="/trip-planner?from=pl-elm-3rd&to=pl-harbor-sq&when=leave&date=2026-11-16&time=07:20&access=1"
"$PY" "$S/layout_facts.py" "$OUT/reference.json" --width 1280 --height 900 --browser "$BROWSER" --settle-ms 4000 --shots "$OUT/shots-ref" \
  home=https://www.mbta.com/ planner=https://www.mbta.com/trip-planner "results=$PLAN" station=https://www.mbta.com/stops/place-gover \
  access=https://www.mbta.com/alerts/access line=https://www.mbta.com/schedules/Blue/line linealerts=https://www.mbta.com/schedules/Blue/alerts
"$PY" "$S/layout_facts.py" "$OUT/candidate.json" --width 1280 --height 900 --browser "$BROWSER" --shots "$OUT/shots-app" --first "$ACCESS" \
  "home=$O/" "planner=$O/trip-planner" "results=$O$RES" "station=$O/stops/st-central" "access=$O/alerts/access" \
  "line=$O/schedules/rt-blue/line" "linealerts=$O/schedules/rt-blue/alerts"
"$PY" "$S/layout_compare.py" "$OUT/reference.json" "$OUT/candidate.json" --title "Hopline and the MBTA rider site" --report "$OUT/report" > "$OUT/layout-compare.txt"
tail -n 1 "$OUT/layout-compare.txt"
