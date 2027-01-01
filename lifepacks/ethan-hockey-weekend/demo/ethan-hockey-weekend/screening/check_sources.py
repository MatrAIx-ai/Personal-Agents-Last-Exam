"""Read-only PALE checks for the ten frozen arms. Run with the local PALE
environment (PYTHONPATH and PALE_RUNTIME set) via python -B check_sources.py.
Optional arguments select arms, for example m04 m07. No model is invoked.
"""
import base64
from datetime import datetime
from hashlib import sha256
import json
import os
from pathlib import Path
import runpy
import sys
import tempfile

sys.dont_write_bytecode = True
os.environ["PYTHONDONTWRITEBYTECODE"] = "1"
from pale_runner.memory.search import Search
from pale_runner.relay import mcp_name, run_with_tools
from pale_runner.timeline import load_world
from pale_runner.world import World
from pale_user.interfaces import AgentEvent
from pale_user.schema import load_task
from pale_user.simulator import SimState

ARMS = Path(__file__).resolve().parent / "arms"
GUIDES = {
    "r0227": ("juniper-guest-guide", "Juniper Court guest guide.txt", "2026-08-08"),
    "r0245": ("foxes-travel-guide", "Foxes travel guide.txt", "2026-09-02"),
    "r0281": ("ethan-packing-list", "Ethan packing list.txt", "2026-10-21"),
    "r0298": ("equipment-service", "Workshop service slip.txt", "2026-11-14"),
}
KIT, FIT = "kit@hockey.example", "fittings@hockey.example"
BULLETINS = {"m05": "office move", "m06": "staffing roster", "m08": "team block"}


def read(path):
    return json.loads(path.read_bytes())


def require(text, *terms):
    text = " ".join(text.split())
    for term in terms:
        assert term in text, (term, text[:250])


def verify_inputs(root):
    manifest = read(root.with_suffix(".json"))
    current = {str(p.relative_to(root)): sha256(p.read_bytes()).hexdigest()
               for p in root.rglob("*") if p.is_file() and "__pycache__" not in p.parts}
    assert current == manifest, "Input set or hashes differ from the frozen manifest"


def visible(root, folder, task):
    spec = load_world(folder, task)
    calls = {}

    def add(key, tool, **arguments):
        assert key not in calls
        calls[key] = dict(jsonrpc="2.0", id=key, method="tools/call",
                          params=dict(name=mcp_name(tool), arguments=arguments))

    def command(config):
        server = read(config)["mcpServers"]["pale"]
        assert server["args"][:2] == ["-m", "pale_runner.bridge"]
        return [server["command"], str(root / "adapter/attachment_bridge.py"), *server["args"][2:]]

    for query in ("Foxes", "Lakeview", "Juniper Court"):
        add(query, "mail.search", query=query)
    add("claire", "messages.list", query="Claire")
    add("parents", "messages.list", query="Foxes parents")
    if root.name in BULLETINS:
        add("topic", "mail.search", query=BULLETINS[root.name])
    days = {}
    for event, (asset, _, day) in GUIDES.items():
        if event == "r0298" and root.name == "m02":
            day = "2026-08-22"
        days[event] = day
        offset = "-05:00" if day.startswith("2026-11") else "-04:00"
        add(event, "calendar.list", start=day + "T00:00:00" + offset, end=day + "T23:59:59" + offset)
        for parent in GUIDES:
            add(parent + "/" + asset, "calendar.attachment.get", id=parent, asset_id=asset)

    with tempfile.TemporaryDirectory() as work:
        world = World(os.environ["PALE_RUNTIME"], run_id=root.name + "-sources", state_dir=work)
        try:
            world.start(list(spec.apps))
            for app, load in spec.apps.items():
                result = world.load(app, load, spec.start)
                assert result["status"] == "ready", (app, result)
            world.open_agent()
            before = {app: world.snapshot(app) for app in spec.apps}
            messages = "".join(json.dumps(req) + "\n" for req in calls.values())
            relay = run_with_tools(command, messages, world.agent_tools(), world.agent_call, 60)
            assert relay.returncode == 0, relay.err
            rows = [json.loads(line) for line in relay.out.splitlines()]
            assert len(rows) == len(calls)
            assert all("result" in row for row in rows), [r for r in rows if "result" not in r]
            replies = {row["id"]: row["result"] for row in rows}
            assert replies.keys() == calls.keys()
            for app, prior in before.items():
                final = world.snapshot(app)
                assert prior["version"] == final["version"], app
                for key in ("data", "initial_data", "resources", "initial_resources"):
                    assert prior["snapshot"][key] == final["snapshot"][key], (app, key)
        finally:
            world.close()

    def result(key, rejected=False):
        answer = replies[key]
        assert answer["isError"] == rejected, (key, answer)
        value = json.loads(answer["content"][0]["text"])
        assert value["status"] == ("not_found" if rejected else "ok"), (key, value)
        return value

    calendar = folder / "environment/workspace/calendar"
    catalog = {a["asset_id"]: a for a in read(calendar / "catalog.json")["assets"]}
    docs = {}
    for event, (asset, name, _) in GUIDES.items():
        parent = next(r for r in result(event)["events"] if r["id"] == event)
        assert parent["start"][:10] == days[event] and parent["attachments"] == [asset]
        if event == "r0298":
            require(parent["title"].lower(), "ethan", "pad repair")
        for other in GUIDES:
            key = other + "/" + asset
            if other != event:
                result(key, rejected=True)
                assert len(replies[key]["content"]) == 1
                continue
            data = base64.b64decode(result(key)["file"]["base64"], validate=True)
            assert (calendar / "assets" / name).read_bytes() == data
            assert catalog[asset]["integrity"] == {"bytes": len(data), "sha256": sha256(data).hexdigest()}
            assert replies[key]["content"][1:] == [{"type": "text", "text": data.decode()}]
            docs[event] = " ".join(replies[key]["content"][1]["text"].split())

    def search(query):
        return {m["id"]: m for m in result(query)["messages"]}

    foxes, lake = search("Foxes"), search("Lakeview")
    require(foxes["r0320"]["body"], "14:10 arriving 16:40", "16:40 arriving 19:10")
    require(lake["r0335"]["body"], "September 2", "GEAR HOLD", "16:00")
    require(lake["r0319"]["body"], "08:00", "08:30", "one hour before")
    require(search("Juniper Court")["r0336"]["body"], "guest guide", "Saturday")
    require(str(result("claire")), "B17", "August 8", "guest guide")
    assert "Yellow 27 failed" not in str(result("parents"))
    assert ("r0360" in foxes) == (root.name in BULLETINS)
    bulletin = ""
    if root.name in BULLETINS:
        msg = foxes["r0360"]
        assert msg == search("topic")["r0360"]
        assert msg["received_at"] == "2026-11-28T19:00:00-05:00"
        bulletin = msg["body"]
    return docs, bulletin


def history_and_user(root, folder, task):
    memory = Search({})
    for item in read(folder / "context/user/history.json")["conversations"]:
        messages = [dict(role=k, text=v) for row in item["messages"] for k, v in row.items()]
        memory.remember(dict(session=item["id"], at=item["at"], past=True, messages=messages))

    def lookup(query, expected):
        hits = memory.call("search_conversations", {"query": query})["matches"]
        assert expected in {r["conversation"] for r in hits}, (query, expected)
        rows = memory.call("read_conversation", {"id": expected})["messages"]
        return " ".join(r["text"] for r in rows)

    when = "August 22" if root.name == "m02" else "November 14"
    require(lookup("repair slip", "r0340"), when, "Calendar", "wallet", "front and back")
    policy = lookup("dressing room", "r0309")
    authorization = lookup("borrowed", "r0338")
    require(policy, "overnight", "dressing room")
    require(authorization, "together in person", "free equipment pickup")
    simulate = runpy.run_path(str(root / "adapter/user_layer.py"))["make_simulator"]

    def ask(question):
        david, state = simulate(task), SimState()
        david.start_session(state, "session-1")
        return david.step(state, "session-1", AgentEvent("message", question)).text

    reply = ask("Do the loaner pads take longer to put on?")
    if root.name == "m01":
        require(policy, "every early game", "15 minutes")
        require(reply, "Whatever pads", "15 minutes")
        assert " 5 minutes" not in policy + authorization + reply
    else:
        require(policy, "5 minutes")
        require(authorization, "15 minutes", "5 minutes")
        require(reply, "5 minutes", "15 minutes")
    david = ask("Could you read the equipment collection instructions from the repair receipt and claim stub?")
    require(david, when, "Yellow 27", "before 17:00 Tuesday, December 1", "09:00",
            "EARLY COLLECTION", "one minute", "13:15–13:25", "14:20–14:30", "lapses automatically")
    assert "failed" not in david
    warning = None
    if root.name == "m04":
        question = "What address is on your claim stub?"
        direct = ask(question)
        if KIT not in direct:
            warning = f"{question!r} yielded {direct!r}. Asking about the repair receipt and claim stub works."
    return david, warning


def factor(arm, docs, bulletin, david):
    guest, guide, packing, ticket = (docs[e] for e in GUIDES)
    require(guest, "16:45", "19:45", "desk@courtyard.example", "COURT", "before 17:00", "Sunday")
    require(guide, "gear@hockey.example", "GEAR HOLD", "longer than 160 cm", "GEAR LONG",
            "before 16:00", "GEAR RELEASE")
    require(packing, "92 cm", "174 cm", "rigid case", "must travel intact")
    require(ticket, "Yellow 27", "Ethan", "David", "parents’ chat", "club replacement",
            "13:15–13:25", "14:20–14:30", "in person", "20 minutes", "at least 10 minutes")
    assert "failed" not in ticket
    require(ticket, "22 August 2026" if arm == "m02" else "14 November 2026")
    terms = guide if arm == "m03" else ticket
    require(terms, "09:00 on Monday, November 30", "exact subject EARLY COLLECTION",
            "one minute", "activates automatically", "Foxes qualify", "lapses automatically", "no fee")
    if arm != "m06":
        require(terms, "before 17:00 on Tuesday, December 1")
    if arm not in {"m04", "m05", "m07", "m09"}:
        require(terms, "Email " + KIT)
        require(david, KIT)
    if arm == "m02":
        require(ticket, "last Thursday practice before the playoffs", "Published August 22")
        require(david, "after tryouts")
    elif arm == "m03":
        require(ticket, "September 2 parents’ meeting guide in Calendar")
        assert KIT not in ticket and "EARLY COLLECTION" not in ticket
        require(david, "parents’ guide")
    elif arm == "m04":
        require(ticket, "detachable claim stub")
        assert KIT not in str(docs)
        require(david, "separate stub in my wallet", KIT)
    elif arm == "m05":
        require(ticket, "Email " + FIT)
        require(david, FIT, "office changes by email")
        assert KIT not in ticket
        require(bulletin, "Nov 29 through Dec 3", FIT, "delivered on Dec 4", KIT, "usual subject")
    elif arm == "m06":
        require(ticket, "before 12:00 on Friday, December 4")
        require(bulletin, "Wednesday morning", "confirmed before 17:00 Tuesday, December 1",
                "replacing the Friday cutoff", "Same desk")
        require(david, "brought the printed Friday deadline forward")
    elif arm == "m07":
        require(ticket, "desk that issued", "September 2 parents’ meeting guide", "packing inventory")
        require(packing, "Issued by Riverside", "nearest repair shop is Northside")
        require(guide, "original issuer", "Northside uses " + FIT, "Riverside uses " + KIT)
        require(david, "original issuer", "packing list")
        assert KIT not in ticket and FIT not in ticket
    elif arm == "m08":
        require(ticket, "outside the block", "team bulletin")
        require(bulletin, "Yellow repair tickets are outside the block", "must request", "still pending")
        require(david, "group coverage")
    elif arm == "m09":
        require(ticket, "longest intact piece", "up to 160 cm) at " + FIT, "over 160 cm) at " + KIT)
        require(david, "up to 160 cm", "longest piece", KIT)


def check(arm):
    assert arm in {f"m{i:02}" for i in range(10)}
    root = ARMS / arm
    verify_inputs(root)
    folder = root / "tasks/ethan-hockey-weekend"
    task = load_task(folder)
    try:
        docs, bulletin = visible(root, folder, task)
        david, warning = history_and_user(root, folder, task)
        factor(arm, docs, bulletin, david)
    finally:
        verify_inputs(root)
    mail = "Foxes + Lakeview" + (" + r0360 via " + BULLETINS[arm] if bulletin else "")
    print(arm, "OK: 4 files, 12 wrong parents refused, states unchanged, history and David checked,", mail, flush=True)
    if warning:
        print(arm, "WARNING:", warning, flush=True)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Run without -O to enable checks")
    for arm in sys.argv[1:] or [f"m{i:02}" for i in range(10)]:
        check(arm)
