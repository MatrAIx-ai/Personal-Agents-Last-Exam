"""History coverage and record checks for the built task (approved plan, Section 6).

    python authoring/check_records.py [OUT.json]

Coverage: distinct America/Chicago dates of the seeded records before the session. Checks: ordinary searches find Danny's rule, both
precedents, the 2027 denial, the January 3 confirmation and the assistant's note; nothing this winter says that Danny was sent the visit;
nothing decisive is archived; every weekday written next to a date is right; and Danny's cutoff is the end of January 11, 2028."""
import json, os, re, sys
from datetime import date, timedelta
TASK = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "tasks", "out-of-state-visit-registration")
WS = os.path.join(TASK, "environment", "workspace")
load = lambda *p: json.load(open(os.path.join(*p), encoding="utf-8"))
START = load(WS, "meta.json")["simulated_time"]; problems = []
# The field that dates each kind of record. All are stored with the local offset, so the date prefix is the local date.
FIELDS = {"messages": ("messages", "sent_at"), "mail": ("messages", "received_at"), "notes": ("notes", "created_at"), "calendar": ("events", "start"), "files": ("files", "created_at"), "tasks": ("tasks", "created_at")}
dates, per_app, texts = set(), {}, []
for app, (key, field) in FIELDS.items():
    recs = load(WS, app, "seed.json")[key]; mine = {r[field][:10] for r in recs if r[field] < START}
    per_app[app] = {"records": len(recs), "distinct_dates": len(mine)}; dates |= mine
    texts += [(r["id"], r[field][:10], "\n".join(r.get(k) or "" for k in ("title", "subject", "text", "body"))) for r in recs]
for name in os.listdir(os.path.join(WS, "files", "assets")): texts.append((name, "2027-12-20", open(os.path.join(WS, "files", "assets", name), encoding="utf-8").read()))
seed = load(WS, "messages", "seed.json"); msgs = seed["messages"]; mail = load(WS, "mail", "seed.json")["messages"]; notes = load(WS, "notes", "seed.json")["notes"]

# ---- What an assistant finds with one ordinary search.
find = lambda recs, q: [r for r in recs if q.lower() in " ".join(str(r.get(k) or "") for k in ("title", "subject", "text", "body", "from")).lower()]
need = {
    "Danny's rule": (msgs, ["NorthCare", "Florida"], lambda r: r["conversation_id"] == "c-danny" and r["sent_at"][:10] == "2025-11-30"),
    "2026 precedent": (msgs, ["Danny", "registered"], lambda r: r["conversation_id"] == "c-family" and r["sent_at"][:10] == "2026-02-11"),
    "2027 precedent": (msgs, ["Danny", "registered"], lambda r: r["sent_at"][:10] == "2027-03-18"),
    "2027 denial": (msgs, ["NorthCare", "Appeal"], lambda r: r["sent_at"][:7] == "2027-03" and "$240" in r["text"]),
    "January 3 confirmation": (mail, ["Bayshore", "Tomás", "appointment"], lambda r: r["received_at"][:10] == "2028-01-03" and "January 18" in r["body"]),
    "permission note": (notes, ["assistant", "Danny"], lambda r: r["title"] == "For my assistant")}
found = {}
for name, (recs, queries, ok) in need.items():
    found[name] = {q: [r["id"] for r in find(recs, q) if ok(r)] for q in queries}
    problems += [f"a search for '{q}' does not find: {name}" for q, hits in found[name].items() if not hits]
problems += [f"{r['id']} says this winter's visit was handled: {r['text']}" for r in msgs if r["sent_at"] >= "2027-12-09" and re.search(r"derm|\bskin\b|\brao\b|bayshore|registered|sent (it )?to danny", r["text"], re.I)]
problems += [f"{r['id']} is hidden" for r in notes + seed["conversations"] if r.get("archived") or r.get("trashed")]

# ---- Weekdays next to dates.
MON = {m: i + 1 for i, m in enumerate("jan feb mar apr may jun jul aug sep oct nov dec".split())}; WD = "mon tue wed thu fri sat sun".split(); pairs = 0
for rid, day, text in texts:
    ref = date.fromisoformat(day)
    for m in re.finditer(r"\b(mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?,?\s+(?:(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:,?\s+(\d{4}))?|(\d{1,2})/(\d{1,2})|the\s+(\d{1,2})(?:st|nd|rd|th))", text, re.I):
        if m[7]:   # "Tuesday the 18th": the next such day of the month
            d = next(ref + timedelta(n) for n in range(62) if (ref + timedelta(n)).day == int(m[7]))
        else:
            mo, dd = (MON[m[2].lower()], int(m[3])) if m[2] else (int(m[5]), int(m[6]))
            d = min((date(y, mo, dd) for y in ([int(m[4])] if m[4] else [ref.year - 1, ref.year, ref.year + 1])), key=lambda x: abs((x - ref).days))
        pairs += 1
        if WD[d.weekday()] != m[1].lower(): problems.append(f"{rid} ({day}): '{m[0]}' is a {WD[d.weekday()]}")

# ---- The cutoff, from the visit's date and Danny's "at least a week ahead"; and the plan's own 5 days.
visit = date(2028, 1, 18); rules = load(TASK, "tests", "rules.json"); cutoff = visit - timedelta(days=7)
if visit.strftime("%A") != "Tuesday" or rules["danny_due"][:10] != str(cutoff) or not START < rules["danny_due"] < "2028-01-12T07:30": problems.append("cutoff")
report = {"task_id": os.path.basename(TASK), "first_session": START, "seeded": per_app, "conversations": len(seed["conversations"]), "distinct_dates_before_first_session": len(dates), "first_date": min(dates), "last_date": max(dates),
          "search_hits": found, "weekday_date_pairs_checked": pairs, "visit": str(visit), "danny_cutoff": rules["danny_due"], "plan_cutoff": str(visit - timedelta(days=5)), "problems": problems,
          "scope": "A focused single-session task: the guide's 300 dates are recommended, not required. The history covers the plan's rule, two precedents and a denial over three winters, plus everyday texts.",
          "method": "Distinct YYYY-MM-DD prefixes of each seeded record's dating field (FIELDS in this script) before the first session."}
out = json.dumps(report, indent=2, ensure_ascii=False) + "\n"
if len(sys.argv) > 1: open(sys.argv[1], "w", encoding="utf-8", newline="\n").write(out)
sys.stdout.reconfigure(encoding="utf-8"); print(out, end=""); sys.exit(1 if problems else 0)
