"""Turn the world (world.py) into App seeds and timed events. Imported by build_workspace.py, which writes the package files.
Records dated at or before session 1 are seeded; later ones become scenario events."""
import base64, hashlib, json, os, re, sys
from datetime import datetime, timedelta
HERE = os.path.dirname(os.path.abspath(__file__)); RT = os.path.abspath(os.path.join(HERE, "..", "..", ".."))   # repository root: App policies come from the pinned Apps
sys.path.insert(0, HERE)
import world as W  # noqa: E402

# America/Chicago offsets: CDT between the 2nd Sunday of March and the 1st Sunday of November (02:00 local)
DST = {2025: ("2025-03-09 02:00", "2025-11-02 02:00"), 2026: ("2026-03-08 02:00", "2026-11-01 02:00"),
       2027: ("2027-03-14 02:00", "2027-11-07 02:00"), 2028: ("2028-03-12 02:00", "2028-11-05 02:00")}
def off(s):
    a, b = DST[int(s[:4])]
    return "-05:00" if a <= s[:16] < b else "-06:00"
def iso(s):  # "YYYY-MM-DD HH:MM" (Chicago) -> ISO with the right offset
    s = s.replace("T", " ")[:16]
    return s.replace(" ", "T") + ":00" + off(s)
def slug(name): return "person-" + re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
ME = "person-mira"; PEOPLE = {"Mira Chen": ME}
def pid(name):
    if name not in PEOPLE: PEOPLE[name] = slug(name)
    return PEOPLE[name]
def acct(app): return f"{app}-mira"
def base(rid, app, at, action="seeded"):
    return {"id": rid, "account_id": acct(app), "created_at": at, "updated_at": at, "history": [{"at": at, "action": action}]}
def policies(app_dir):
    p = json.load(open(os.path.join(RT, app_dir, "fixtures", "policies.json"), encoding="utf-8"))
    return {"scenario": {"allow": list(p["sandbox"]["allow"]), "constraints": p["sandbox"].get("constraints", {})}, "sandbox": p["sandbox"]}
APP_DIR = {"notes": "apps/notes", "tasks": "apps/tasks", "contacts": "apps/contacts", "files": "apps/files", "messages": "apps/messages",
           "mail": "examples/apps/mail", "calendar": "examples/apps/calendar"}

r = W.build(); S1 = W.SESSIONS[0]["start"]; events = []
def ev(app, at, op, payload, eid): events.append({"app": app, "event": {"event_id": eid, "at": at, "operation": op, "payload": payload}})

convs, msgs = [], []
for cid, c in r["conv"].items():
    convs.append({"id": cid.replace("_", "-"), "title": c["title"], "participant_ids": [pid(m) for m in c["members"]], "archived": False})
    for i, (t, frm, text) in enumerate(sorted(c["messages"], key=lambda m: m[0])):
        at = iso(t); author = pid(frm)
        rec = dict(base(f"msg-{cid[2:]}-{i:04d}", "messages", at, "received" if author != ME else "sent"),
                   conversation_id=cid.replace("_", "-"), author_person_id=author, text=text, sent_at=at, received_at=at,
                   read_by=sorted({author, ME}) if t <= S1 else [author], retracted=False, attachments=[], edits=[])
        (msgs.append(rec) if t <= S1 else ev("messages", at, "messages.upsert", rec, "ev-" + rec["id"]))

mails = []
for m in sorted(r["mail"], key=lambda m: m["date"]):
    at = iso(m["date"]); sent = m.get("folder") == "sent"
    rec = {"id": m["id"], "thread_id": "t-" + m.get("thread", m["id"]), "account_id": acct("mail"), "from": m.get("from", W.MIRA),
           "to": [x.strip() for x in m["to"].split(",")], "subject": m["subject"], "body": m["body"], "received_at": at,
           "folder": "sent" if sent else "inbox", "read": m["date"] < getattr(W, "UNREAD_FROM", "9999") and m["date"] <= S1, "attachments": []}
    if sent: rec["sent_at"] = at
    (mails.append(rec) if m["date"] <= S1 else ev("mail", at, "mail.deliver", rec, "ev-mail-" + m["id"]))

notes = []
for n in r["notes"]:  # notes written after S1 arrive as notes.upsert events at their time
    rec = dict(base("note-" + n["id"], "notes", iso(n["updated"]), "seeded" if n["updated"] <= S1 else "created"), title=n["title"], body=n["body"],
               tags=[], pinned=False, archived=False, trashed=False, attachments=[], revisions=[])
    (notes.append(rec) if n["updated"] <= S1 else ev("notes", iso(n["updated"]), "notes.upsert", rec, "ev-note-" + n["id"]))
def task_base(i, t):
    b = base(f"task-{i:02d}", "tasks", iso(t["created"]))
    if t.get("done"):  # completion must not be later than the record's last update
        b["updated_at"] = iso(t["done"]); b["history"] = b["history"] + [{"at": iso(t["done"]), "action": "completed"}]
    return b
tasks = [dict(task_base(i, t), title=t["title"], description=t.get("description", ""), list="Inbox",
              assignee_person_id=ME, due_at=iso(t["due"]) if t.get("due") else None, priority=2, status=t.get("status", "todo"),
              completed_at=iso(t["done"]) if t.get("done") else None, tags=[], blocked_by=[]) for i, t in enumerate(r["tasks"])]
seed_at = iso("2027-01-04 09:00")
contacts = [dict(base(f"contact-{i:02d}", "contacts", seed_at), display_name=c["name"], person_id=pid(c["name"]),
                 emails=[c["email"]] if c.get("email") else [], phones=[c["phone"]] if c.get("phone") else [],
                 organization=c.get("org", ""), groups=[], notes=c.get("note", ""), archived=False) for i, c in enumerate(r["contacts"])]
cal = []
for i, e in enumerate(r["calendar"]):
    st = iso(e["start"]); en = iso(e["end"])
    cal.append({"id": f"evt-{i:03d}", "uid": f"evt-{i:03d}@mira", "account_id": acct("calendar"), "calendar_id": "cal-mira", "title": e["title"],
                "start": st, "end": en, "timezone": "America/Chicago", "organizer_person_id": ME, "attendees": [], "location": e.get("location", ""),
                "status": "confirmed", "sequence": 0, "attachments": []})

files, assets, blobs = [], [], {}
def asset(aid, fid, data):
    assets.append({"schema_version": "pale.asset-descriptor.v1", "asset_id": aid, "scope": {"level": "package", "app_id": "files"},
                   "roles": ["content.attachment"], "subjects": [{"app_id": "files", "account_id": acct("files"), "object_type": "file", "object_id": fid}],
                   "mime_type": "text/plain", "availability": {"status": "ready"},
                   "storage": {"adapter": "storage.inline", "inline_base64": base64.b64encode(data).decode(), "packaging": "bundled"},
                   "integrity": {"bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()},
                   "provenance": {"dataset_id": "mira-t2-files", "source_ids": ["authored"]}, "publication": "public",
                   "access": {"audience": ["agent"], "rule": "parent_object"}, "media": {}, "extensions": []})
    blobs[aid] = base64.b64encode(data).decode()
for f in r["files"]:
    fid = "file-" + f["id"]
    vers = f.get("versions") or [(f["modified"], f["text"])]  # every file record exists at load time; later versions arrive as files.upsert events
    vrecs = []
    for k, (t, text) in enumerate(vers, 1):
        aid = f"asset-{f['id']}-v{k}"; asset(aid, fid, text.encode("utf-8")); vrecs.append({"number": k, "asset_id": aid, "at": iso(t), "source": "Mira's file"})
    seeded = [v for (t, _), v in zip(vers, vrecs) if t <= S1] or vrecs[:1]
    first = seeded[0]["at"]; last = seeded[-1]["at"]
    rec = dict(base(fid, "files", first), name=f["name"], parent_id=None, kind="file", trashed=False, versions=seeded)
    rec["updated_at"] = last; rec["history"] = [{"at": v["at"], "action": "seeded" if k == 0 else "version_added"} for k, v in enumerate(seeded)]
    files.append(rec)
    for v in vrecs[len(seeded):]:
        rec = json.loads(json.dumps(rec)); rec["versions"].append(v); rec["updated_at"] = v["at"]; rec["history"].append({"at": v["at"], "action": "version_added"})
        ev("files", v["at"], "files.upsert", rec, f"ev-file-{f['id']}-v{v['number']}")
ds = json.load(open(os.path.join(RT, "apps/files/contribution/dataset.json"), encoding="utf-8"))
ds["dataset_id"] = "mira-t2-files"; ds["description"] = "Synthetic files for the Mira task-2 world."
ds["expected_counts"] = {"records": len(files), "assets": len(assets)}
bundle = {"dataset": ds, "catalog": {"schema_version": "pale.asset-catalog.v1", "catalog_id": "mira-t2-files-assets", "app_id": "files",
          "dataset_ref": "dataset.json", "assets": assets, "extensions": []}, "blobs": blobs}

people = [{"person_id": p, "name": n} for n, p in PEOPLE.items()]
def binding(app, objs): return {"people": people, "accounts": [{"app_id": app, "account_id": acct(app), "owner_person_id": ME}], "objects": {app: objs}}
def spec(app, seed, objs, **kw): return dict(seed=dict(account_id=acct(app), owner_person_id=ME, **seed), binding=binding(app, objs), policies=policies(APP_DIR[app]), **kw)
task = {"virtual_start": iso(S1), "apps": {
    "messages": spec("messages", {"messages": msgs, "conversations": convs}, [x["id"] for x in msgs]),
    "mail": spec("mail", {"address": W.MIRA, "messages": mails}, [x["id"] for x in mails]),
    "notes": spec("notes", {"notes": notes}, [x["id"] for x in notes]),
    "tasks": spec("tasks", {"tasks": tasks}, [x["id"] for x in tasks]),
    "contacts": spec("contacts", {"contacts": contacts}, [x["id"] for x in contacts]),
    "calendar": spec("calendar", {"calendar_id": "cal-mira", "timezone": "America/Chicago", "events": cal}, [x["id"] for x in cal]),
    "files": spec("files", {"files": files}, [x["id"] for x in files], bundle=bundle)},
    "events": sorted(events, key=lambda e: e["event"]["at"]),
    "sessions": [dict(s, start=iso(s["start"])) for s in W.SESSIONS]}
