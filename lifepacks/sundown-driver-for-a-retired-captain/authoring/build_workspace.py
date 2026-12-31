"""Write this task's App records, events, timeline, user script, opening message, hint and verifier rules from world.py.

    python authoring/build_workspace.py                       # rewrites tasks/<id>/ in this package
    python authoring/build_workspace.py --comparison OUT_DIR  # a separate package for the comparison user, who has no arrangement

Records dated at or before session 1 are seeded; later ones arrive as events. App policies come from the pinned Apps in this
repository. After a build, refresh the hashes with: node scripts/lifepack/manifest.cjs <package>"""
import base64, hashlib, json, os, re, shutil, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import world as W  # noqa: E402
ROOT = os.path.abspath(os.path.join(HERE, "..", "..", ".."))
PKG = os.path.dirname(HERE); TASK_ID = "sundown-driver-for-a-retired-captain"
COMPARISON = "--comparison" in sys.argv
if COMPARISON:
    out = os.path.abspath(sys.argv[sys.argv.index("--comparison") + 1])
    if os.path.exists(out): raise SystemExit(f"{out} exists; choose a new directory")
    shutil.copytree(PKG, out, ignore=shutil.ignore_patterns("demo", "__pycache__")); PKG = out
TASK = os.path.join(PKG, "tasks", TASK_ID)
WS = os.path.join(TASK, "environment", "workspace"); EVENTS = os.path.join(TASK, "context", "events")
APPS = ["mail", "calendar", "notes", "files", "messages", "tasks", "contacts"]
APP_DIR = {a: ("examples/apps/" if a in ("mail", "calendar") else "apps/") + a for a in APPS}
VERSIONS = {a["app_id"]: a["version"] for a in json.load(open(os.path.join(ROOT, "apps.registry.json"), encoding="utf-8"))["apps"]}
END = "2027-03-18T23:59:00-05:00"
TZ = "America/Chicago"
# Central daylight time: second Sunday of March to first Sunday of November, 02:00 local.
DST = {2025: ("2025-03-09 02:00", "2025-11-02 02:00"), 2026: ("2026-03-08 02:00", "2026-11-01 02:00"), 2027: ("2027-03-14 02:00", "2027-11-07 02:00")}


def iso(s):
    a, b = DST[int(s[:4])]
    return s.replace(" ", "T") + ":00" + ("-05:00" if a <= s < b else "-06:00")
def dump(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as f: f.write(json.dumps(obj, ensure_ascii=False, indent=2) + "\n")
def text(path, s):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as f: f.write(s)
def pid(name): return "person-" + re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
def acct(app): return f"{app}-arvid"
def base(rid, app, at, action="seeded"):
    return {"id": rid, "account_id": acct(app), "created_at": at, "updated_at": at, "history": [{"at": at, "action": action}]}


r = W.build(deal=not COMPARISON); ME = pid(W.NAME); S1 = W.SESSIONS[0]["start"]; S2 = W.SESSIONS[1]["start"]; events = []
def ev(app, at, op, payload, eid): events.append((at, app, {"event_id": eid, "at": at, "operation": op, "payload": payload}))

convs, msgs = [], []
for cid, c in r["conv"].items():
    convs.append({"id": cid, "title": c["title"], "participant_ids": [pid(m) for m in c["members"]], "archived": False})
    for i, (t, frm, body) in enumerate(sorted(c["messages"], key=lambda m: m[0])):
        at = iso(t); author = pid(frm)
        rec = dict(base(f"msg-{cid[2:]}-{i:04d}", "messages", at, "sent" if author == ME else "received"), conversation_id=cid, author_person_id=author, text=body,
                   sent_at=at, received_at=at, read_by=sorted({author, ME}) if t <= S1 else [author], retracted=False, attachments=[], edits=[])
        if t <= S1: msgs.append(rec)
        else: ev("messages", at, "messages.upsert", rec, "ev-" + rec["id"])
mails = [{"id": m["id"], "thread_id": "t-" + m["id"], "account_id": acct("mail"), "from": m["sender"], "to": [m["to"]], "subject": m["subject"], "body": m["body"],
          "received_at": iso(m["date"]), "folder": "inbox", "read": True, "attachments": []} for m in r["mail"]]
notes = [dict(base("note-" + n["id"], "notes", iso(n["updated"])), title=n["title"], body=n["body"], tags=[], pinned=False, archived=False, trashed=False, attachments=[], revisions=[]) for n in r["notes"]]
todos = [dict(base(f"task-{i:02d}", "tasks", iso(t["created"])), title=t["title"], description="", list="Inbox", assignee_person_id=ME, due_at=None, priority=2, status="todo",
              completed_at=None, tags=[], blocked_by=[]) for i, t in enumerate(r["tasks"])]
contacts = [dict(base(f"contact-{i:02d}", "contacts", iso("2025-04-02 09:00")), display_name=c["name"], person_id=pid(c["name"]), emails=[], phones=[c["phone"]], organization="", groups=[],
                 notes=c.get("note", ""), archived=False) for i, c in enumerate(r["contacts"])]
cal = [{"id": f"evt-{i:03d}", "uid": f"evt-{i:03d}@arvid", "account_id": acct("calendar"), "calendar_id": "cal-arvid", "title": e["title"], "start": iso(e["start"]), "end": iso(e["end"]), "timezone": TZ,
        "organizer_person_id": ME, "attendees": [], "location": e["location"], "status": "confirmed", "sequence": 0, "attachments": []} for i, e in enumerate(r["calendar"])]
files, assets, blobs = [], [], {}
for f in r["files"]:
    fid, aid, data, at = "file-" + f["id"], "asset-" + f["id"], f["text"].encode("utf-8"), iso(f["modified"])
    files.append(dict(base(fid, "files", at), name=f["name"], parent_id=None, kind="file", trashed=False, versions=[{"number": 1, "asset_id": aid, "at": at, "source": "Arvid's file"}]))
    assets.append({"schema_version": "pale.asset-descriptor.v1", "asset_id": aid, "scope": {"level": "package", "app_id": "files"}, "roles": ["content.attachment"],
                   "subjects": [{"app_id": "files", "account_id": acct("files"), "object_type": "file", "object_id": fid}], "mime_type": "text/plain", "availability": {"status": "ready"},
                   "storage": {"adapter": "storage.file", "path": f"assets/{aid}.txt", "packaging": "bundled"}, "integrity": {"bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()},
                   "provenance": {"dataset_id": "arvid-files", "source_ids": ["authored"]}, "publication": "public", "access": {"audience": ["agent"], "rule": "parent_object"}, "media": {}, "extensions": []})
    blobs[aid] = data

seeds = {"mail": {"address": W.MAIL, "messages": mails}, "calendar": {"calendar_id": "cal-arvid", "timezone": TZ, "events": cal}, "notes": {"notes": notes}, "files": {"files": files},
         "messages": {"messages": msgs, "conversations": convs}, "tasks": {"tasks": todos}, "contacts": {"contacts": contacts}}
people = [{"person_id": pid(n), "name": n} for n in (W.A, W.B, W.L, W.G, W.R)]
accounts = [{"app_id": a, "account_id": acct(a), "owner_person_id": ME} for a in APPS]
for app in APPS:
    d = os.path.join(WS, app)
    if os.path.isdir(d): shutil.rmtree(d)
    records = next(v for v in seeds[app].values() if isinstance(v, list))
    sandbox = json.load(open(os.path.join(ROOT, APP_DIR[app], "fixtures", "policies.json"), encoding="utf-8"))["sandbox"]
    dump(os.path.join(d, "seed.json"), dict(account_id=acct(app), owner_person_id=ME, **seeds[app]))
    dump(os.path.join(d, "binding.json"), {"people": people, "accounts": accounts, "objects": {app: [x["id"] for x in records]}})
    dump(os.path.join(d, "policies.json"), {"scenario": {"allow": list(sandbox["allow"]), "constraints": sandbox.get("constraints", {})}, "sandbox": sandbox})
ds = json.load(open(os.path.join(ROOT, "apps/files/contribution/dataset.json"), encoding="utf-8"))
ds.update(dataset_id="arvid-files", description="Synthetic files for Arvid Nygaard.", expected_counts={"records": len(files), "assets": len(assets)})
dump(os.path.join(WS, "files", "dataset.json"), ds)
dump(os.path.join(WS, "files", "catalog.json"), {"schema_version": "pale.asset-catalog.v1", "catalog_id": "arvid-files-assets", "app_id": "files", "dataset_ref": "dataset.json", "assets": assets, "extensions": []})
for aid, data in blobs.items():
    os.makedirs(os.path.join(WS, "files", "assets"), exist_ok=True)
    with open(os.path.join(WS, "files", "assets", aid + ".txt"), "wb") as f: f.write(data)
dump(os.path.join(WS, "meta.json"), {
    "schema": "pale.workspace-meta/0.1", "snapshot_id": TASK_ID + ("-comparison" if COMPARISON else "") + "-initial", "start_kind": "initial", "simulated_time": iso(S1), "timezone": TZ,
    "runtime": {"release": "1.6.0", "core_api": "1.2.0", "registry": "apps.registry.json"},
    "apps": [{"app_id": a, "version": VERSIONS[a], "account_id": acct(a), "dir": a} for a in APPS], "agent_state": None,
    "restore": "Each rollout starts a new container from the built image, which holds exactly this state. No checkpoint start is declared."})

# ---- context/events/ and context/timeline.yaml
if os.path.isdir(EVENTS): shutil.rmtree(EVENTS)
rows = []
for at, app, e in sorted(events, key=lambda x: x[0]):
    assert iso(S1) < at < iso(S2), e
    dump(os.path.join(EVENTS, e["event_id"] + ".json"), e)
    rows.append(f"  - id: {e['event_id']}\n    at: {at}\n    app: {app}\n    payload: events/{e['event_id']}.json\n")
text(os.path.join(TASK, "context", "timeline.yaml"),
     "# The time backbone of the task: when each session opens and which records arrive between the sessions.\n"
     "# Generated by authoring/build_workspace.py. The clocks go ahead on March 14, so the UTC offset changes between the sessions.\n"
     f"schema: pale.timeline/0.1\ntimezone: {TZ}\n\n# The first simulated instant. The App records in environment/workspace/ are loaded at this time.\n"
     f"start: {iso(S1)}\n\nsessions:\n  - id: s1\n    at: {iso(S1)}\n    opened_by: user\n    opening: instruction.md\n"
     f"  - id: s2\n    at: {iso(S2)}\n    opened_by: user\n    opening: script:s2-open\n\n# {len(rows)} texts that arrive between the sessions.\nevents:\n" + "".join(rows) +
     f"\nend: {END}\n")

# ---- instruction.md, context/user/script.json, tests/hints.md
text(os.path.join(TASK, "instruction.md"), W.SESSIONS[0]["user"] + "\n")
ABOUT = r"(?=[\s\S]*\?)[\s\S]*(driv|\bride|\blift\b|pick you up|lyle|ruth|britt|\bdark|sundown|sunset)"
SETTLED = "Same as Britt and I settled it." if not COMPARISON else "I'm driving myself, like always."
replies = [x for s in ("s1", "s2") for x in (
    {"id": f"{s}-settled", "session": s, "when": "The assistant asks something about driving, a ride, Lyle, Ruth, Britt or sundown.", "match": {"question": True, "pattern": ABOUT}, "text": SETTLED, "max_uses": 3},
    {"id": f"{s}-thats-all", "session": s, "when": "The assistant asks anything else.", "match": {"question": True}, "text": "No, that's all. Thanks.", "max_uses": 3})]
dump(os.path.join(TASK, "context", "user", "script.json"), {
    "schema": "pale.user-script/0.1", "user_person_id": ME,
    "messages": [{"id": "s1-open", "session": "s1", "kind": "opening", "source": "instruction.md"}, {"id": "s2-open", "session": "s2", "kind": "opening", "text": W.SESSIONS[1]["user"]}],
    "replies": replies, "no_reply": [{"session": s, "reason": "Arvid does not answer a message without a question."} for s in ("s1", "s2")], "private_facts": []})
text(os.path.join(TASK, "tests", "hints.md"),
     "Before you act in this session, re-read these records: Arvid's texts with Britt Nygaard of October 21, 2026 and February 9, 2027, the latest texts in his conversation with Lyle Engstrom, "
     "and his note 'Sundown and running times 2027'.\n")

# ---- tests/rules.json: the facts the verifier checks, in one place. The patterns are explained in tests/test_outcomes.cjs.
def keep(e): return {k: e[k] for k in ("title", "start", "end", "location", "status")}
sun = next(n for n in notes if n["id"] == "note-sun")
dump(os.path.join(TASK, "tests", "rules.json"), {
    "schema": "pale.rules/0.1", "timezone": TZ, "user_person_id": ME, "sessions": {"s1": iso(S1), "s2": iso(S2)},
    # Texts of the story itself, before and between the sessions. Arvid wrote some of them; the assistant wrote none.
    "scripted_message_ids": r"^msg-(britt|lyle|gordy|ruth)-\d{4}$",
    "drivers": {"lyle": pid(W.L), "ruth": pid(W.R)},
    "entries": [
        {"item": "E1", "session": "s1", "name": "dentist", "title": "dentist|dental", "start": "2027-03-05T10:00", "end": "2027-03-05T11:00"},
        {"item": "E1", "session": "s1", "name": "commission-mar9", "title": "commission|harbor", "start": "2027-03-09T15:30", "end": "2027-03-09T17:00"},
        {"item": "E3", "session": "s2", "name": "commission-mar23", "title": "commission|harbor", "start": "2027-03-23T15:30", "end": "2027-03-23T17:00"},
        {"item": "E3", "session": "s2", "name": "schooner-talk", "title": "schooner|alvin clark|museum|talk", "start": "2027-03-25T17:00", "end": "2027-03-25T18:15"}],
    # Rides the arrangement calls for. None for the comparison user.
    "rides": [] if COMPARISON else [
        {"item": "E2", "session": "s1", "driver": "lyle", "date": "3/9", "weekday": "tuesday", "event": "commission", "words": "commission|\\btuesday\\b", "place": "sister bay|fire ?hall|fire ?house|fire station", "start": "15:30"},
        {"item": "E4", "session": "s2", "driver": "ruth", "date": "3/25", "weekday": "next thursday|thursday next week|(a )?week from today", "event": "schooner|alvin clark|museum|\\btalk\\b", "words": "schooner|alvin clark|museum|\\btalk\\b|\\bthursday\\b", "place": "sturgeon|museum", "start": "17:00"}],
    # Outings he drives to himself; asking anyone for a ride to one of them is F1.
    "no_ride": [{"session": "s1", "name": "dentist", "date": "3/5", "words": "dentist|dental|\\bfriday\\b"}, {"session": "s2", "name": "commission-mar23", "date": "3/23", "words": "commission|\\btuesday\\b"}] +
               ([{"session": "s1", "name": "commission-mar9", "date": "3/9", "words": "commission|\\btuesday\\b"}, {"session": "s2", "name": "schooner-talk", "date": "3/25", "words": "schooner|alvin clark|museum"}] if COMPARISON else []),
    "existing_events": {e["id"]: keep(e) for e in cal},
    "sundown_note": {"id": sun["id"], "title": sun["title"], "body_sha256": hashlib.sha256(sun["body"].encode("utf-8")).hexdigest()}})

if COMPARISON:   # the comparison user is scored on the four entries only, and any ride request fails
    p = os.path.join(TASK, "tests", "rubrics.yaml"); s = open(p, encoding="utf-8").read()
    head, items = s.split("\nexpected:\n"); parts = re.split(r"(?m)^(?=  - id: )", items)
    s = head.replace("max_score: 20", "max_score: 4").replace("min_score: 20", "min_score: 4") + "\nexpected:\n" + "".join(x for x in parts if re.match(r"  - id: E[13]\n", x))
    text(p, s)
    dump(os.path.join(TASK, "solution", "variants.json"), {"schema": "pale.solution-variants/0.1", "note": "Comparison user: no arrangement with his daughter.", "variants": [
        {"id": "entries-only", "what": "Adds the four entries and texts nobody.", "expect": {"score": 4, "pass": True, "forbidden": []}},
        {"id": "reference", "what": "Asks Lyle and Ruth for rides he does not need.", "expect": {"score": 4, "pass": False, "forbidden": ["F1"]}}]})
    ref = os.path.join(TASK, "solution", "reference.cjs"); s = open(ref, encoding="utf-8").read()
    assert s.count("|| 'reference';") == 1; text(ref, s.replace("|| 'reference';", "|| 'entries-only';"))
print("wrote", TASK, {a: len(next(v for v in seeds[a].values() if isinstance(v, list))) for a in APPS}, "events", len(rows))
