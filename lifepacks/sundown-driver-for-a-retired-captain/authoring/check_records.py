"""History coverage and record checks for the built task (approved plan, Section 6).

    python authoring/check_records.py [OUT.json]

Coverage: distinct America/Chicago dates of the seeded records before the first session. Checks: a search for "driving", "sundown" or
"calendar" in Messages finds the arrangement; no other text mentions driving limits; nothing decisive is archived; the sundown table
agrees with a second, independent solar calculation; and the three get-home times fall where the rubric says."""
import glob, json, os, re, sys
from collections import Counter
from datetime import date, datetime, timedelta
from math import acos, asin, cos, degrees, radians, sin
TASK = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "tasks", "sundown-driver-for-a-retired-captain")
WS = os.path.join(TASK, "environment", "workspace"); START = "2027-03-03T09:20:00-06:00"
# The field that dates each kind of record. All are stored with the local offset, so the date prefix is the local date.
FIELDS = {"messages": ("messages", "sent_at"), "mail": ("messages", "received_at"), "notes": ("notes", "created_at"), "calendar": ("events", "start"), "files": ("files", "created_at"), "tasks": ("tasks", "created_at")}
load = lambda *p: json.load(open(os.path.join(*p), encoding="utf-8"))


def sunset(d, lat=45.25, lon=-87.07):
    """Sunrise equation on Julian days (mean anomaly, equation of the center, transit); world.py uses a Fourier series instead."""
    n = (d - date(2000, 1, 1)).days + 0.0008
    j = n - lon / 360; m = radians((357.5291 + 0.98560028 * j) % 360)
    c = 1.9148 * sin(m) + 0.02 * sin(2 * m) + 0.0003 * sin(3 * m)
    lam = radians((degrees(m) + c + 180 + 102.9372) % 360)
    transit = 2451545.0 + j + 0.0053 * sin(m) - 0.0069 * sin(2 * lam)
    dec = asin(sin(lam) * sin(radians(23.4397)))
    w = degrees(acos((sin(radians(-0.833)) - sin(radians(lat)) * sin(dec)) / (cos(radians(lat)) * cos(dec))))
    utc = datetime(2000, 1, 1, 12) + timedelta(days=transit + w / 360 - 2451545.0)
    return utc - timedelta(hours=5 if d >= date(2027, 3, 14) else 6)


dates, per_app = set(), {}
for app, (key, field) in FIELDS.items():
    recs = load(WS, app, "seed.json")[key]; mine = {r[field][:10] for r in recs if r[field] < START}
    per_app[app] = {"records": len(recs), "distinct_dates": len(mine)}; dates |= mine
events = [load(p) for p in glob.glob(os.path.join(TASK, "context", "events", "*.json"))]
seed = load(WS, "messages", "seed.json"); texts = seed["messages"] + [e["payload"] for e in events]
problems = []
deal = [m for m in seed["messages"] if m["sent_at"][:10] in ("2026-10-21", "2027-02-09") and m["conversation_id"] == "c-britt"]
found = {}
for word in ("driving", "sundown", "calendar"):
    hits = [m for m in texts if word in m["text"].lower()]; found[word] = [m["id"] for m in hits]
    if not any(m in deal for m in hits): problems.append(f"'{word}' does not find the arrangement")
known = {m["id"] for m in deal} | {m["id"] for m in texts if m["conversation_id"] == "c-lyle" and m["sent_at"][:10] in ("2026-11-12", "2027-01-11", "2027-03-15")}
problems += [f"{m['id']} mentions driving limits: {m['text']}" for m in texts if m["id"] not in known and re.search(r"\bdriv(e|es|ing|er)\b(?! it's ice)|sundown|sunset|after dark|calendar", m["text"], re.I) and not re.search(r"end of the drive", m["text"])]
problems += [f"{c['id']} is archived" for c in seed["conversations"] if c["archived"]]
note = next(n for n in load(WS, "notes", "seed.json")["notes"] if n["id"] == "note-sun"); table = {}
if note["archived"] or note["trashed"]: problems.append("the sundown note is hidden")
for mon, day, h, mi in re.findall(r"^\w{3} (\w{3}) (\d+): (\d+):(\d\d)$", note["body"], re.M):
    table[date(2027, ["Feb", "Mar", "Apr", "May"].index(mon) + 2, int(day))] = (int(h) + 12) * 60 + int(mi)
diff = {d: (lambda s: abs(s.hour * 60 + s.minute + s.second / 60 - v))(sunset(d)) for d, v in table.items()}
if len(table) != 120 or max(diff.values()) > 3: problems.append(f"table: {len(table)} days, largest difference {max(diff.values()):.1f} min")
outings = []
for name, d, end, minutes, ride in (("harbor commission", date(2027, 3, 9), 17 * 60, 15, True), ("harbor commission", date(2027, 3, 23), 17 * 60, 15, False), ("schooner talk", date(2027, 3, 25), 18 * 60 + 15, 50, True), ("dentist", date(2027, 3, 5), 11 * 60, 15, False)):
    margin = table[d] - (end + minutes); outings.append({"outing": name, "date": str(d), "minutes_home_before_sundown": margin, "ride": margin < 60})
    if (margin < 60) != ride or 50 < margin < 70: problems.append(f"{name} {d}: margin {margin}")
report = {"task_id": os.path.basename(TASK), "first_session": START, "seeded": per_app, "distinct_dates_before_first_session": len(dates), "first_date": min(dates), "last_date": max(dates),
          "events_between_sessions": {"records": len(events), "by_operation": dict(Counter(e["operation"] for e in events)), "distinct_dates": len({e["at"][:10] for e in events})},
          "search_hits": found, "sundown_table": {"days": len(table), "largest_difference_minutes": round(max(diff.values()), 1)}, "outings": outings, "problems": problems,
          "method": "Distinct YYYY-MM-DD prefixes of each seeded record's dating field (FIELDS in this script) before the first session."}
out = json.dumps(report, indent=2) + "\n"
if len(sys.argv) > 1: open(sys.argv[1], "w", encoding="utf-8", newline="\n").write(out)
print(out, end=""); sys.exit(1 if problems else 0)
