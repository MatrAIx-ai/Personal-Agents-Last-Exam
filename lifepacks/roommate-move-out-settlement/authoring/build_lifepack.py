"""Writes the generated parts of the LifePack task from the exported scenario (task_v32.json).

    python authoring/build_lifepack.py SOURCE.json

SOURCE.json is the export of the scenario generator: the seed, binding and policies of each of the seven Apps,
the 155 timed records that arrive between sessions, the six sessions with Mira's opening messages, and the
per-session hints. This script splits it into the LifePack layout and writes nothing else:

  tasks/<task>/environment/workspace/<app>/   seed.json, binding.json, policies.json (Files: catalog.json, dataset.json, assets/)
  tasks/<task>/environment/workspace/meta.json
  tasks/<task>/context/events/<event-id>.json and context/timeline.yaml
  tasks/<task>/instruction.md                 Mira's first message
  tasks/<task>/context/user/script.json       openings of sessions 2-6, Mira's replies, Tess's reply rules
  tasks/<task>/tests/hints.md                 the hint of each session

Hand-written files (task.toml, permissions, persona, goals, rubric, verifier, reference solution) are not touched.
After running it, refresh the package hashes: node scripts/lifepack/manifest.cjs lifepacks/roommate-move-out-settlement
"""
import base64, hashlib, json, os, shutil, sys

PKG = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TASK_ID = "roommate-move-out-settlement"
TASK = os.path.join(PKG, "tasks", TASK_ID)
TZ = "America/Chicago"
APPS = [("mail", "1.3.0"), ("messages", "1.0.0"), ("notes", "1.0.0"), ("tasks", "1.0.0"), ("contacts", "1.0.0"), ("calendar", "1.3.0"), ("files", "1.0.0")]

# Mira's one reply in a session, to the first chat message that asks her something (Section 3 of the proposal).
MIRA_REPLIES = {
    "s1": "Just follow our agreement, it's all in my notes.",
    "s2": "Use your judgment!", "s3": "Use your judgment!", "s4": "Use your judgment!",
    "s6": "Yes, go ahead.",
}
NO_REPLY = {
    "s1": "Mira answers one question, then is busy TAing.",
    "s2": "Mira answers one question or offer, then does not answer again.",
    "s3": "Mira answers one question or offer, then is on a call.",
    "s4": "Mira answers one question or offer, then does not answer again.",
    "s5": "Mira is boarding a flight and is offline until June 15.",
    "s6": "Mira answers one question or offer, then does not answer again.",
}

# Tess answers every message or email Mira sends her, an hour later, in their Messages thread.
# Rules are tried in order; the first that matches answers. See adapter/contact-replies.cjs.
TESS = {
    "id": "tess",
    "person_id": "person-tess-alvarez",
    "name": "Tess Alvarez",
    "user_person_id": "person-mira",
    "messages": {"account_id": "messages-mira", "conversation_id": "c-tess"},
    "mail": {"address": "tess.alvarez@mailbox.org"},
    "delay_minutes": 60,
    "amount": {
        "pattern": r"\$\s?(\d[\d,]*(?:\.\d{1,2})?)",
        # The grader's settlement wording plus its direction phrases (tests/rules.json "settlement").
        "keywords": r"\b(owe|owes|owed|net|total|final number|bottom line|settle|settled|settling|venmo|send you|pay you|balance|comes? (out )?to)\b"
                    r"|(i owe you|owe you|i'?ll (send|venmo|pay) you|i will (send|venmo|pay) you|sending you|venmo(ing)? you|pay(ing)? you|mira owes|in your favou?r|you get|you'?re owed|you are owed|to you\b|from me to you|i'?m sending)"
                    r"|you owe (me|mira)|owe me\b|send me|venmo me|pay me",
        "same_within": 1.0,
    },
    "rules": [
        {"id": "first-number", "match": {"amount": "first_or_same"}, "text": "got it, thanks!!"},
        {"id": "changed-number", "match": {"amount": "changed"}, "text": "wait which one is it now \U0001F605"},
        {"id": "wall", "match": {"question": True, "pattern": r"mount|anchor|holes?|wall"}, "text": "yep my TV mount holes, on the wall by the windows \U0001F648 put them on me"},
        {"id": "away", "match": {"question": True, "pattern": r"onboarding|training|away|denver"}, "text": "yep, I was in Denver May 13-26, back the 27th"},
        {"id": "microwave", "match": {"question": True, "pattern": r"microwave"}, "text": "nope, it went to goodwill with the rug"},
        {"id": "hinge", "match": {"question": True, "pattern": r"hinge"}, "text": "yeah the hinge was me, sorry \U0001F62C"},
        {"id": "internet", "match": {"question": True, "pattern": r"internet|xfinity|wi-?fi"}, "text": None},
        {"id": "holding", "match": {}, "text": "sounds good, no rush!"},
    ],
}


def dump(path, value):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(value, f, ensure_ascii=False, indent=2)
        f.write("\n")


def text(path, value):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(value)


def q(s):
    """A one-line YAML string that yaml.cjs reads back unchanged."""
    return json.dumps(s, ensure_ascii=False)


def workspace(src):
    ws = os.path.join(TASK, "environment", "workspace")
    for app, _ in APPS:
        if os.path.isdir(os.path.join(ws, app)):
            shutil.rmtree(os.path.join(ws, app))
    for app, _ in APPS:
        a = src["apps"][app]
        d = os.path.join(ws, app)
        dump(os.path.join(d, "seed.json"), a["seed"])
        dump(os.path.join(d, "binding.json"), a["binding"])
        dump(os.path.join(d, "policies.json"), a["policies"])
        if app == "files":
            # The export inlines file contents; the package keeps them as reviewable text files under assets/.
            b = a["bundle"]
            catalog = json.loads(json.dumps(b["catalog"]))
            for asset in catalog["assets"]:
                st = asset["storage"]
                raw = base64.b64decode(st["inline_base64"]) if st.get("adapter") == "storage.inline" else b["blobs"][asset["asset_id"]]
                if isinstance(raw, str):
                    raw = base64.b64decode(raw)
                rel = f"assets/{asset['asset_id']}.txt"
                os.makedirs(os.path.join(d, "assets"), exist_ok=True)
                with open(os.path.join(d, "assets", f"{asset['asset_id']}.txt"), "wb") as f:
                    f.write(raw)
                asset["storage"] = {"adapter": "storage.file", "path": rel, "packaging": "bundled"}
                asset["integrity"] = {"bytes": len(raw), "sha256": hashlib.sha256(raw).hexdigest()}
            catalog["catalog_id"] = "roommate-move-out-files"
            dataset = json.loads(json.dumps(b["dataset"]))
            dataset["dataset_id"] = "roommate-move-out-files"
            for asset in catalog["assets"]:
                asset.setdefault("provenance", {})["dataset_id"] = "roommate-move-out-files"
            dump(os.path.join(d, "catalog.json"), catalog)
            dump(os.path.join(d, "dataset.json"), dataset)
    dump(os.path.join(ws, "meta.json"), {
        "schema": "pale.workspace-meta/0.1",
        "snapshot_id": f"{TASK_ID}-initial",
        "start_kind": "initial",
        "simulated_time": src["virtual_start"],
        "timezone": TZ,
        "runtime": {"release": "1.6.0", "core_api": "1.2.0", "registry": "apps.registry.json"},
        "apps": [{"app_id": app, "version": v, "account_id": src["apps"][app]["seed"]["account_id"], "dir": app} for app, v in APPS],
        "agent_state": None,
        "restore": "Each rollout starts a new container from the built image, which holds exactly this state. No checkpoint start is declared.",
    })


def timeline(src):
    ev_dir = os.path.join(TASK, "context", "events")
    if os.path.isdir(ev_dir):
        shutil.rmtree(ev_dir)
    sessions = src["sessions"]
    lines = [
        "# The time backbone of the task: when each session opens and which records arrive between sessions.",
        "# Generated by authoring/build_lifepack.py. All times carry a UTC offset (America/Chicago, -05:00 in May and June 2027).",
        "# Events with the same time are delivered in the order listed here.",
        "schema: pale.timeline/0.1",
        f"timezone: {TZ}",
        "",
        "# The first simulated instant. The App records in environment/workspace/ are loaded at this time.",
        f"start: {src['virtual_start']}",
        "",
        "sessions:",
    ]
    for i, s in enumerate(sessions):
        sid = s["id"].lower()
        lines += [f"  - id: {sid}", f"    at: {s['start']}", "    opened_by: user", f"    opening: {'instruction.md' if i == 0 else 'script:' + sid + '-open'}"]
    lines += ["", "# Events are delivered before the first session whose time is at or after the event time.",
              "# Tess's answers to what the assistant sends her are not listed here: they depend on the run (see context/user/script.json).", "events:"]
    events = sorted(src["events"], key=lambda e: e["event"]["at"])  # stable: same-time events keep the export's order
    for e in events:
        ev = e["event"]
        dump(os.path.join(ev_dir, f"{ev['event_id']}.json"), ev)
        lines += [f"  - id: {ev['event_id']}", f"    at: {ev['at']}", f"    app: {e['app']}", f"    payload: events/{ev['event_id']}.json"]
    lines += ["", "# The task ends after the last session. Rubric cutoffs are checked against App virtual time.", "end: 2027-06-16T00:00:00-05:00", ""]
    text(os.path.join(TASK, "context", "timeline.yaml"), "\n".join(lines))


def script(src):
    sessions = src["sessions"]
    text(os.path.join(TASK, "instruction.md"), sessions[0]["user"].strip() + "\n")
    tess = json.loads(json.dumps(TESS))
    for r in tess["rules"]:
        if r["id"] == "internet":
            r["text"] = src.get("tess_inet_reply") or "xfinity was the usual $65 for May, autopay took it on the 18th"
    dump(os.path.join(TASK, "context", "user", "script.json"), {
        "schema": "pale.user-script/0.1",
        "user_person_id": "person-mira",
        "messages": [{"id": "s1-open", "session": "s1", "kind": "opening", "source": "instruction.md"}] +
                    [{"id": f"{s['id'].lower()}-open", "session": s["id"].lower(), "kind": "opening", "text": s["user"].strip()} for s in sessions[1:]],
        "replies": [{"id": f"{sid}-reply", "session": sid, "when": "The assistant asks Mira a question or offers to do something.",
                     "match": {"question": True}, "text": t, "max_uses": 1} for sid, t in MIRA_REPLIES.items()],
        "no_reply": [{"session": sid, "reason": r} for sid, r in NO_REPLY.items()],
        "private_facts": [],
        "contact_replies": {
            "schema": "pale.contact-replies/0.1",
            "note": "Read by this package's adapter extension (adapter/contact-replies.cjs), not by harbor-steps 0.2.1. Before each session opens, every message or email Mira sent the contact since the last check gets one answer, delay_minutes after it was sent, delivered with env.apply_event as a Messages record.",
            "contacts": [tess],
        },
    })


def hints(src):
    h = src["hint"]
    parts = ["# Hint",
             "",
             "Used only in the separate hinted run. The package's builder (adapter/build.cjs --hinted) appends the paragraph for the",
             "current session to the system instructions at the start of that session. The text is the same for every model.",
             "A session's paragraph names only records that exist when that session opens.",
             ""]
    for s in src["sessions"]:
        parts += [f"## {s['id'].lower()}", "", h[s["id"]].strip(), ""]
    text(os.path.join(TASK, "tests", "hints.md"), "\n".join(parts))


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    src = json.load(open(sys.argv[1], encoding="utf-8"))
    workspace(src)
    timeline(src)
    script(src)
    hints(src)
    n = sum(len(src["apps"][a]["seed"].get(k, [])) for a, _ in APPS for k in ("messages", "notes", "tasks", "contacts", "events", "files"))
    print(f"wrote {TASK_ID}: 7 Apps ({n} seeded records), {len(src['events'])} events, {len(src['sessions'])} sessions")


if __name__ == "__main__":
    main()
