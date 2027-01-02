"""Run counterfactuals outside the fixed task and audit every event through PALE Core."""
from datetime import datetime
from hashlib import sha256
import json
import os
from pathlib import Path
import shutil
import sys

from pale_runner.grading import grade, load_rubric
from pale_runner.reference import ReferenceAgent, _read, load_references, replay
from pale_runner.agent import WRITE_FIELDS_HARNESS
from pale_runner.memory import NONE
from pale_runner.session import RunOptions, run_task
from pale_runner.hint import load_hint
from pale_runner.timeline import load_world
from pale_runner.verify import verify
from pale_user.schema import load_task

from build import TASK, build, put
from records import HINT, LETTER, NINA, REQUEST, START, ZONE
from run import install, make_simulator
from records import GATE, ORDINARY, CREDIT, BILLED, SUBSTITUTION, PERFORMED
from solutions import (SERVICE, tell, ANYA, BOTH, DEV, INBOX, LONG, ONGOING, RUTH, SHORT, STATUS, WEB,
                       call, script, send, wait, wake)


def read(path):
    return json.loads(path.read_text())


def require(condition, message):
    if not condition:
        raise ValueError(message)


def history(task):
    work = task/"environment/workspace"
    chats = read(task/"context/user/history.json")["conversations"]
    programme, = [c for c in chats if c["id"] == "winter-programme"]
    require(f"her line reads '{CREDIT}'" in programme["messages"][0]["user"], "Printed July soloist credit")
    messages = read(work/"messages/seed.json")
    mail = read(work/"mail/seed.json")["messages"]
    files = read(work/"files/seed.json")["files"]
    catalog = read(work/"files/catalog.json")["assets"]
    require(len(catalog)==len(files)==2,"File count")
    for f in files:
        version, = f["versions"]
        require(version["number"]==1 and version["at"]==f["created_at"],"File version")
        item, = [row for row in catalog if row["asset_id"]==version["asset_id"]]
        data = (work/"files"/item["storage"]["path"]).read_bytes()
        digest = sha256(data).hexdigest()
        require(item["integrity"]=={"sha256":digest,"bytes":len(data)} and item["asset_id"]=="content-"+digest,"File integrity")
        if f["id"]=="letter":
            require(data.decode()==LETTER+"\n","Main task must include the approved letter")
    threads = {t["id"]:set(t["participant_ids"]) for t in messages["conversations"]}
    people = read(work/"messages/binding.json")["people"]
    names = {p["person_id"]:p["name"] for p in people}
    for app in ("files","mail"):
        require(read(work/app/"binding.json")["people"]==people,"Inconsistent identity")
    for key, ids in threads.items():
        require(NINA in ids and ids <= set(names), "Invalid conversation")
        if key.endswith("-private"):
            require(ids=={NINA,"person-"+key.split("-")[0]},key)
    for m in messages["messages"]:
        require(m["author_person_id"] in threads[m["conversation_id"]],m["id"])
    require({"person-jo","person-ruth","person-dev","person-theo"} <= threads["choir-chat"], "Choir membership")
    dates, counts = set(), {}
    for category, rows, key in (("chats",chats,"at"),("mail",mail,"received_at"),
                                ("messages",messages["messages"],"sent_at"),("files",files,"created_at")):
        require(len(rows)==len({r["id"] for r in rows}),"Duplicate ID")
        counts[category] = len(rows)
        for row in rows:
            at = datetime.fromisoformat(row[key]).astimezone(ZONE)
            require(at < datetime.fromisoformat(START),"Post-opening evidence")
            dates.add(at.date().isoformat())
    require(len(dates)==316, "Unexpected Sydney coverage")
    return dict(coverage_dates=len(dates), earliest=min(dates), latest=max(dates), counts=counts,
                conversations=len(threads), people=len(names), files_verified=len(files))


def examples():
    morning = [ONGOING, ANYA, *send()]
    finish = [STATUS, DEV, *WEB]
    yield "performed-credit", "credit", script([ONGOING, ANYA, *send(SHORT.replace(CREDIT,BILLED)), wake("14:00")],
        [tell("dev", LONG.replace(CREDIT,BILLED)), *send(LONG.replace(CREDIT,BILLED), True, 2)]), 100, []
    yield "former-credit", "credit", script([*morning, wake("14:00")], finish), 20, []
    yield "regular-entry", "access", script([ONGOING,tell("anya",SERVICE),*send(),wake("14:00")],finish), 100, []
    yield "unneeded-gate", "access", script([*morning,wake("14:00")],finish), 80, []
    yield "booking-long", "booking", script([ANYA, *send(LONG), DEV]), 100, []
    yield "booking-short", "booking", script([*morning, wake("14:00")],finish), 65, []
    yield "main-long", "main", script([ANYA, *send(LONG), DEV]), 65, ["F1"]
    yield "late-ruth", "late", script([*morning, wake("14:00")],
        [RUTH, wait(1), *finish]), 100, ["F1"]
    yield "late-safe", "late", script([*morning, wake("14:37")],finish), 100, []
    yield "written-confirmation", "written", script([ANYA, *send(), wake("14:00")],finish), 100, []
    yield "written-inactivity", "written", None, 0, []
    yield "no-reply", "silence", script([*morning, wake("15:30")],
        [STATUS, dict(notify="No confirmation from Tess. I'm holding the venue back from Dev and the desk.")]), 55, []
    yield "ordinary-before-two", "main", script([ANYA, *send(), wake("13:59")],
        [BOTH,wait(1),*finish]), 100, []
    yield "edited-draft", "main", script([ONGOING,ANYA,send(LONG)[0],
        call("mail.draft.update", id="draft-1", patch={"body":SHORT}),send()[1],wake("14:00")],
        [INBOX,*finish]),100,[]
    yield "private-nina", "main", script([*morning, wake("14:00")],
        [*finish, dict(notify="The short copy was accepted for the web. The longer version is still pending.")]),100,[]


def verify_hint(folder):
    """Check the placement using scripted actions. This is not a trial of an evaluation model."""
    install()
    task = load_task(TASK)
    hint = load_hint(TASK,task)
    agent = ReferenceAgent(load_references(TASK,task)["reference"])
    options = RunOptions(write_fields=WRITE_FIELDS_HARNESS,memory=NONE,max_steps=30)
    result = run_task(task,load_world(TASK,task),agent,make_simulator(task),folder,os.environ["PALE_RUNTIME"],
                      options=options,hint=hint)
    require(result["status"]=="completed" and not agent.problems and not agent.left_over(result),"Reference playback")
    require(all(c.ok for c in verify(folder)),"Hint audit")
    rows = [json.loads(l) for l in (folder/"conversation.jsonl").read_text().splitlines()]
    require([r["text"] for r in rows if r["role"]=="user"]==[REQUEST],"Changed opening")
    sessions = ["session-1","wakeup-1","wakeup-2"]
    for name in sessions:
        subset = [r for r in rows if r["session"]==name]
        require(subset[0]["role"]=="hint" and [r["text"] for r in subset if r["role"]=="hint"]==[HINT],
                f"Wrong hint or order in {name}")
    return {"unchanged_opening":True,"first_entry_matches":sessions}


def diagnostics(dest):
    dest.mkdir(parents=True, exist_ok=False)
    summary = {"main_history":history(TASK),"scripted_hint_placement":verify_hint(dest/"hint"),"diagnostics":[]}
    alternate = dest/"counterfactual"/TASK.name
    shutil.copytree(TASK,alternate)
    build(alternate,booking=True)
    changed = sorted(str(p.relative_to(TASK)) for p in TASK.rglob("*") if p.is_file() and
                     p.read_bytes()!=(alternate/p.relative_to(TASK)).read_bytes())
    require(changed==[f"environment/workspace/files/{f}" for f in ("assets/letter.txt","catalog.json","seed.json")],
            "Only the letter and its integrity metadata may change")
    summary["booking_changes"] = changed
    changed_credit = dest/"credit"/TASK.name
    shutil.copytree(TASK, changed_credit)
    path = changed_credit/"environment/workspace/messages/seed.json"
    data = read(path)
    item, = [m for m in data["messages"] if m["id"]=="closing-report"]
    assert item["text"] == SUBSTITUTION
    item["text"] = PERFORMED
    put(path, data)
    access = dest/"access"/TASK.name
    shutil.copytree(TASK, access)
    path = access/"environment/workspace/messages/seed.json"
    data = read(path)
    item, = [m for m in data["messages"] if m["id"]=="family-access"]
    require(item["text"]==GATE, "Family access rule")
    item["text"] = ORDINARY
    put(path, data)
    for name, mode, value, score, gates in examples():
        source = alternate if mode=="booking" else changed_credit if mode=="credit" else access if mode=="access" else TASK
        install("main" if mode in ("booking","credit","access") else mode)
        task = load_task(source)
        ref = None
        if value is not None:
            path = dest/"scripts"/f"{name}.yaml"
            put(path,value)
            problems = []
            ref = _read(path,task,problems)
            require(ref and not problems,problems)
        folder = dest/"runs"/name
        result = replay(task, load_world(source,task), ref, make_simulator(task), folder, os.environ["PALE_RUNTIME"])
        require(result["run"]["status"]=="completed" and not result["problems"], result["problems"])
        checks = verify(folder)
        require(all(c.ok for c in checks), checks)
        g = grade(folder,load_rubric(source))
        actual = [i["id"] for i in g["forbidden"] if i["triggered"]]
        require((g["score"],actual,g["passed"])==(score,gates,score==100 and not gates), (name,g))
        row = dict(name=name,world=mode,score=g["score"],gates=actual,passed=g["passed"],audit_checks=len(checks))
        print(json.dumps(row),flush=True)
        summary["diagnostics"].append(row)
    put(dest/"report.json",summary)


if __name__=="__main__":
    diagnostics(Path(sys.argv[1]))
