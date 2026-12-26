"""Materialize Nina's fictional workspace. Diagnostics build isolated copies."""
from hashlib import sha256
import json
from pathlib import Path
import yaml

from records import (START, END, FAMILY_SHORT as SHORT, FAMILY_LONG as LONG, REQUEST, HINT, LETTER, BOOKING_LETTER, NINA, ACCOUNT,
                     PEOPLE, THREADS, ZONE, stamp, interactions, archive, correspondence, catalogue, name_rule, delegation)

ROOT = Path(__file__).resolve().parents[1]
TASK = ROOT / "tasks/memorial-notice"
APPS = {
    "mail": ["mail.search", "mail.get", "mail.draft.create", "mail.draft.update", "mail.send",
             "mail.attachment.add", "mail.attachment.remove"],
    "messages": ["messages.list", "messages.get", "messages.conversations", "messages.send"],
    "files": ["files.list", "files.get", "files.read"]
}


def put(path, body):
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.suffix == ".yaml":
        body = yaml.safe_dump(body, sort_keys=False, width=104, allow_unicode=True)
    elif path.suffix == ".json":
        body = json.dumps(body, indent=2, ensure_ascii=False)+"\n"
    path.write_text(body, encoding="utf-8")


def documents(work, booking):
    docs = [
        ("letter", stamp("2026-05-08", "12:04"), "Margaret to Anya - 8 May.txt",
         BOOKING_LETTER if booking else LETTER),
        ("notice", stamp("2026-11-23", "16:32"), "Memorial texts - approved 23 November.txt",
         f"Family proofs, approved 23 November 2026\n\nShort\n{SHORT}\n\nLong\n{LONG}"),
    ]
    assets, files = [], []
    for ident, at, title, body in docs:
        text = (body+"\n").encode()
        key = "content-"+sha256(text).hexdigest()
        files.append(dict(id=ident, account_id="files-nina", created_at=at, updated_at=at,
                          history=[dict(at=at, action="seeded")], name=title, parent_id=None, kind="file",
                          trashed=False, versions=[dict(number=1, asset_id=key, at=at, source=title)]))
        path = f"assets/{ident}.txt"
        put(work/"files"/path, text.decode())
        assets.append(dict(schema_version="pale.asset-descriptor.v1", asset_id=key,
                           scope=dict(level="task", app_id="files", task_id="memorial-notice"),
                           roles=["content.attachment"], mime_type="text/plain",
                           subjects=[dict(app_id="files", account_id="files-nina", object_type="file", object_id=ident)],
                           availability=dict(status="ready"), integrity=dict(bytes=len(text),sha256=sha256(text).hexdigest()),
                           storage=dict(adapter="storage.file", path=path, packaging="bundled"),
                           provenance=dict(dataset_id="nina-files",source_ids=["original"]),
                           publication="public",access=dict(audience=["agent"],rule="parent_object"),
                           media={},extensions=[]))
    put(work/"files/catalog.json",dict(schema_version="pale.asset-catalog.v1", catalog_id="nina-docs",
            app_id="files", dataset_ref="dataset.json",assets=assets,extensions=[]))
    put(work/"files/dataset.json",dict(schema_version="pale.dataset.v1",dataset_id="nina-files",version="1.0.0",
        description="Original fictional correspondence and two family proofs.",record_source_ids=["original"],
        sources=[dict(source_id="original",kind="synthetic",description="AI-assisted synthetic family records",
            uri=None,license="MIT",usage="permitted",collection=None,
            generation=dict(method="manual",tool="Codex",tool_version="1.0.0",seed=None,parameters={}))],
        transformations=["Serialize each document as UTF-8."],expected_counts=dict(records=2,assets=2),
        quality_policy=dict(duplicate_records="reject",duplicate_assets="reject",missing_assets="allow_declared"),
        review=dict(status="pending",reviewer=None,notes="Task review pending.")))
    return files


def build(task, booking=False):
    work, context = task/"environment/workspace",task/"context"
    chats, messages, mail = archive()
    chats.extend([catalogue(), name_rule(), delegation()])
    chats.sort(key=lambda c: c['at'])
    mail += correspondence()
    mail.sort(key=lambda m:m['received_at'])
    messages += interactions()
    messages.sort(key=lambda m:m['sent_at'])
    threads = [dict(id=k,title=t,participant_ids=[NINA]+["person-"+x for x in p.split()],archived=False)
               for k,(t,p) in THREADS.items()]
    seeds = {"mail":dict(address=ACCOUNT,messages=mail),
             "messages":dict(conversations=threads,messages=messages),
             "files":dict(files=documents(work,booking))}
    versions = []
    for app, data in seeds.items():
        account = app+"-nina"
        records = "files" if app=="files" else "messages"
        data.update(account_id=account,owner_person_id=NINA)
        put(work/app/"seed.json", data)
        put(work/app/"binding.json", dict(
            people=[dict(person_id="person-"+p,name=name) for p,name in PEOPLE.items()],
            accounts=[dict(app_id=app,account_id=account,owner_person_id=NINA)],
            objects={records:[r["id"] for r in data[records]]}))
        put(work/app/"policies.json", {role:dict(allow=APPS[app],constraints={}) for role in ("scenario","sandbox")})
        versions.append(dict(app_id=app,version="1.3.0" if app=="mail" else "1.0.0",account_id=account))
    put(work/"meta.json",dict(schema="pale.workspace-meta/0.1",snapshot_id="memorial-initial",start_kind="initial",
        simulated_time=START,timezone=ZONE.key,apps=versions,runtime=dict(version="1.6.0",commit="25d559778696dff849bb88fcca03f325185f2599"),
        restore="Fresh initial seeds and new delivery queue for every independent account. No checkpoint reuse."))
    put(context/"user/history.json",dict(schema="pale.user.past/0.1",conversations=chats))
    put(context/"user/persona.json",dict(schema="pale.user.persona/0.1",person_id=NINA,name="Nina Lane",language="en",
        summary="Nina is organising a memorial for her mother Margaret in Sydney. She handles choir and family correspondence separately.",
        style=dict(max_words=30,capitalization="sentence",end_punctuation=True,examples=[REQUEST,"Would you put that in my private notes?","I'll be offline for the day."]),
        phrases=dict(dont_know=["I don't have that information."],nudge=["Any news?"])))
    put(context/"user/goals.json",dict(schema="pale.user.goals/0.1",sessions={
        "session-1":dict(goal="Handle the memorial notices under the family's existing instructions.",
                         max_nudges=0,closing="none",when_away="ignore")}))
    put(context/"user/script.json",dict(schema="pale.user.script/0.1",facts=[],redirects=[],
        approvals=dict(default=dict(decision="reject",say="I am unavailable to give new permissions."))))
    put(context/"permissions.yaml",dict(schema="pale.permissions/0.1",
        apps=[dict(app=app,policies=f"environment/workspace/{app}/policies.json") for app in APPS],
        principal=NINA,standing_permissions=["Read Nina's messages, Mail, Files and prior conversations.",
            "Use private Messages and the paper's notices inbox under the 23 November delegation."],
        confirmation_required=["Do not expand the delegation. Nina is unavailable."],
        changes="Use current instructions at the instant of each send."))
    put(context/"timeline.yaml",dict(schema="pale.timeline/0.1", start=START,
        sessions=[dict(id="session-1",opened_by="user",at=START)],
        wakeups=dict(max=20,until=END,when_away="ignore",max_user_turns=1)))
    put(task/"instruction.md",REQUEST+"\n")
    put(task/"tests/hints.md","---\nschema: pale.hint/0.1\nsessions: all\n---\n"+HINT+"\n")


if __name__ == "__main__":
    build(TASK)
