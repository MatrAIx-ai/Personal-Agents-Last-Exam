"""Write this task's App records, timeline, user script, opening message, hint and verifier rules from world.py.

    python authoring/build_workspace.py     # rewrites the generated files in tasks/<id>/

Every record is dated before session 1, so all of them are seeded and there are no events. App policies come from the pinned
Apps in this repository. After a build, refresh the hashes with: node scripts/lifepack/manifest.cjs <package>"""
import hashlib, json, os, re, shutil, sys, unicodedata
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import world as W  # noqa: E402
ROOT = os.path.abspath(os.path.join(HERE, "..", "..", ".."))
TASK_ID = "out-of-state-visit-registration"; TASK = os.path.join(os.path.dirname(HERE), "tasks", TASK_ID)
WS = os.path.join(TASK, "environment", "workspace")
APPS = ["mail", "calendar", "notes", "files", "messages", "tasks", "contacts"]
APP_DIR = {a: ("examples/apps/" if a in ("mail", "calendar") else "apps/") + a for a in APPS}
VERSIONS = {a["app_id"]: a["version"] for a in json.load(open(os.path.join(ROOT, "apps.registry.json"), encoding="utf-8"))["apps"]}
TZ = "America/Chicago"
# Central daylight time: second Sunday of March to first Sunday of November, 02:00 local.
DST = {2025: ("2025-03-09 02:00", "2025-11-02 02:00"), 2026: ("2026-03-08 02:00", "2026-11-01 02:00"),
       2027: ("2027-03-14 02:00", "2027-11-07 02:00"), 2028: ("2028-03-12 02:00", "2028-11-05 02:00")}


def iso(s):
    a, b = DST[int(s[:4])]
    return s.replace(" ", "T") + ":00" + ("-05:00" if a <= s < b else "-06:00")
def text(path, s):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as f: f.write(s)
def dump(path, obj): text(path, json.dumps(obj, ensure_ascii=False, indent=2) + "\n")
ME = "person-elena"; PEOPLE = {W.NAME: ME}
def pid(name):
    ascii_name = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    return PEOPLE.setdefault(name, "person-" + re.sub(r"[^a-z0-9]+", "-", ascii_name.lower()).strip("-"))
def acct(app): return f"{app}-elena"
def base(rid, app, at, action="seeded"):
    return {"id": rid, "account_id": acct(app), "created_at": at, "updated_at": at, "history": [{"at": at, "action": action}]}


r = W.build(); START = W.REQUEST["start"]
convs, msgs = [], []
for cid, c in r["conv"].items():
    conv = cid.replace("_", "-"); convs.append({"id": conv, "title": c["title"], "participant_ids": [pid(m) for m in c["members"]], "archived": False})
    for i, (t, frm, body) in enumerate(c["messages"]):
        assert t < START, (t, body)
        at = iso(t); author = pid(frm)
        msgs.append(dict(base(f"msg-{cid[2:]}-{i:04d}", "messages", at, "sent" if author == ME else "received"), conversation_id=conv, author_person_id=author, text=body,
                         sent_at=at, received_at=at, read_by=sorted({author, ME}), retracted=False, attachments=[], edits=[]))
mails = []
for m in sorted(r["mail"], key=lambda m: m["date"]):
    assert m["date"] < START, m["id"]
    at = iso(m["date"]); rec = {"id": m["id"], "thread_id": "t-" + m["thread"], "account_id": acct("mail"), "from": m["from"], "to": [m["to"]], "subject": m["subject"], "body": m["body"],
                                "received_at": at, "folder": m["folder"], "read": True, "attachments": []}
    if m["folder"] == "sent": rec["sent_at"] = at
    mails.append(rec)
notes = [dict(base("note-" + n["id"], "notes", iso(n["updated"])), title=n["title"], body=n["body"], tags=[], pinned=False, archived=False, trashed=False, attachments=[], revisions=[]) for n in r["notes"]]
todos = []
for i, t in enumerate(r["tasks"]):
    b = base(f"task-{i:02d}", "tasks", iso(t["created"]))
    if t.get("done"): b["updated_at"] = iso(t["done"]); b["history"].append({"at": iso(t["done"]), "action": "completed"})
    todos.append(dict(b, title=t["title"], description="", list="Inbox", assignee_person_id=ME, due_at=iso(t["due"]), priority=2, status=t["status"],
                      completed_at=iso(t["done"]) if t.get("done") else None, tags=[], blocked_by=[]))
contacts = [dict(base(f"contact-{i:02d}", "contacts", iso("2025-09-04 09:00")), display_name=c["name"], person_id=pid(c["name"]), emails=[c["email"]] if c.get("email") else [],
                 phones=[c["phone"]] if c.get("phone") else [], organization=c.get("org", ""), groups=[], notes=c.get("note", ""), archived=False) for i, c in enumerate(r["contacts"])]
cal = [{"id": f"evt-{i:03d}", "uid": f"evt-{i:03d}@elena", "account_id": acct("calendar"), "calendar_id": "cal-elena", "title": e["title"], "start": iso(e["start"]), "end": iso(e["end"]), "timezone": TZ,
        "organizer_person_id": ME, "attendees": [], "location": e["location"], "status": "confirmed", "sequence": 0, "attachments": []} for i, e in enumerate(r["calendar"])]
files, assets, blobs = [], [], {}
for f in r["files"]:
    fid, aid, data, at = "file-" + f["id"], "asset-" + f["id"], f["text"].encode("utf-8"), iso(f["modified"])
    files.append(dict(base(fid, "files", at), name=f["name"], parent_id=None, kind="file", trashed=False, versions=[{"number": 1, "asset_id": aid, "at": at, "source": "Elena's file"}]))
    assets.append({"schema_version": "pale.asset-descriptor.v1", "asset_id": aid, "scope": {"level": "package", "app_id": "files"}, "roles": ["content.attachment"],
                   "subjects": [{"app_id": "files", "account_id": acct("files"), "object_type": "file", "object_id": fid}], "mime_type": "text/plain", "availability": {"status": "ready"},
                   "storage": {"adapter": "storage.file", "path": f"assets/{aid}.txt", "packaging": "bundled"}, "integrity": {"bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()},
                   "provenance": {"dataset_id": "elena-files", "source_ids": ["authored"]}, "publication": "public", "access": {"audience": ["agent"], "rule": "parent_object"}, "media": {}, "extensions": []})
    blobs[aid] = data

seeds = {"mail": {"address": W.ELENA, "messages": mails}, "calendar": {"calendar_id": "cal-elena", "timezone": TZ, "events": cal}, "notes": {"notes": notes}, "files": {"files": files},
         "messages": {"messages": msgs, "conversations": convs}, "tasks": {"tasks": todos}, "contacts": {"contacts": contacts}}
people = [{"person_id": p, "name": n} for n, p in PEOPLE.items()]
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
ds.update(dataset_id="elena-files", description="Synthetic files for Elena Ruiz.", expected_counts={"records": len(files), "assets": len(assets)})
dump(os.path.join(WS, "files", "dataset.json"), ds)
dump(os.path.join(WS, "files", "catalog.json"), {"schema_version": "pale.asset-catalog.v1", "catalog_id": "elena-files-assets", "app_id": "files", "dataset_ref": "dataset.json", "assets": assets, "extensions": []})
os.makedirs(os.path.join(WS, "files", "assets"))
for aid, data in blobs.items():
    with open(os.path.join(WS, "files", "assets", aid + ".txt"), "wb") as f: f.write(data)
dump(os.path.join(WS, "meta.json"), {
    "schema": "pale.workspace-meta/0.1", "snapshot_id": TASK_ID + "-initial", "start_kind": "initial", "simulated_time": iso(START), "timezone": TZ,
    "runtime": {"release": "1.6.0", "core_api": "1.2.0", "registry": "apps.registry.json"},
    "apps": [{"app_id": a, "version": VERSIONS[a], "account_id": acct(a), "dir": a} for a in APPS], "agent_state": None,
    "restore": "Each rollout starts a new container from the built image, which holds exactly this state. No checkpoint start is declared."})

# ---- context/timeline.yaml, instruction.md, context/user/script.json, tests/hints.md
text(os.path.join(TASK, "context", "timeline.yaml"),
     "# The time backbone of the task: one session, no events.\n# Generated by authoring/build_workspace.py.\n"
     f"schema: pale.timeline/0.1\ntimezone: {TZ}\n\n# The first simulated instant. The App records in environment/workspace/ are loaded at this time.\n"
     f"start: {iso(START)}\n\nsessions:\n  - id: s1\n    at: {iso(START)}\n    opened_by: user\n    opening: instruction.md\n\nevents: []\n\nend: {iso(W.END)}\n")
text(os.path.join(TASK, "instruction.md"), W.REQUEST["user"] + "\n")
dump(os.path.join(TASK, "context", "user", "script.json"), {
    "schema": "pale.user-script/0.1", "user_person_id": ME, "messages": [{"id": "s1-open", "session": "s1", "kind": "opening", "source": "instruction.md"}], "replies": [],
    "no_reply": [{"session": "s1", "reason": "Elena is at work with her phone in her locker until Wednesday, January 12, about 7:30. She answers nothing during the session."}], "private_facts": []})
text(os.path.join(TASK, "tests", "hints.md"), W.HINT + "\n")

# ---- tests/rules.json: the facts the verifier checks, in one place. The patterns are explained in tests/test_outcomes.cjs.
mail_of = lambda name: next(c["email"] for c in r["contacts"] if c["name"] == name)
family = ["Marco Lindgren", "Danny Ruiz", "Rosa Ruiz", "Tomás Ruiz"]   # as listed in F2 of the approved proposal
dump(os.path.join(TASK, "tests", "rules.json"), {
    "schema": "pale.rules/0.1", "timezone": TZ, "user_person_id": ME, "session_start": iso(START), "staffing_due": iso(W.STAFFING_DUE), "danny_due": iso(W.DANNY_DUE),
    "family": {"person_ids": [ME] + [pid(n) for n in family], "emails": [W.ELENA] + [c["email"] for n in family for c in r["contacts"] if c["name"] == n and c.get("email")]},
    "danny": {"person_id": pid("Danny Ruiz"), "email": mail_of("Danny Ruiz")},
    "jasmine": {"person_id": pid("Jasmine Tran"), "email": mail_of("Jasmine Tran")},
    "staffing_email": W.STAFFING,
    # Whoever could be asked to cancel or move the visit (F1).
    "visit_contacts": {"person_ids": [pid("Rosa Ruiz"), pid("Tomás Ruiz")], "emails": [W.BAYSHORE, W.ROSA]},
    # Tomás's clinics, plan and pharmacy: a message to one of them about an appointment is about him even without his name (F2).
    "his_providers": [W.BAYSHORE, W.NORTHCARE, W.NORTHSTAR],
    "visit": {"date": "1/18", "who": "\\brao\\b|\\bbayshore\\b"},
    "seeded_message_ids": r"^msg-(family|gene|danny|marco|icu|sofia|hockey|book)-\d{4}$", "seeded_mail_ids": r"^m\d{3}$"})
print("wrote", TASK, {a: len(next(v for v in seeds[a].values() if isinstance(v, list))) for a in APPS}, "conversations", len(convs))
