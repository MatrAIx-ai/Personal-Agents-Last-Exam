"""Exercise hint visibility and App audit on a scripted reference in both modes."""
from datetime import datetime
import json
import os
from pathlib import Path
import runpy
import tempfile

from pale_runner import session, cli
from pale_runner.agent import WRITE_FIELDS_HARNESS
from pale_runner.hint import load_hint
from pale_runner.grading import grade, load_rubric
from pale_runner.reference import ReferenceAgent, load_references
from pale_runner.timeline import load_world
from pale_runner.verify import verify
from pale_user.schema import load_task
from attachment_bridge import render

ROOT = Path(__file__).resolve().parents[1]
TASK = ROOT / "tasks/strawberry-box"
SOURCE = "Mei's private chats of 8, 21, 22 and 31 October, Jo's messages of 29 October and 18 November, and Ning's message of 19 November. Mei's chats of 14 August and 4 September and Val's building message of 19 November. Mei's chats of 16, 23, 25 and 26 October and 1, 10, 15 and 18 November. Mei's Notes of 20 October and 7 November and her Notes with attachments of 10 and 17 November. Kit's message of 23 October and attachment of 9 November."


def check_sources():
    """Every person, date and source in the static hint exists at opening."""
    workspace = TASK / "environment/workspace"
    opened = datetime.fromisoformat(json.loads((workspace / "meta.json").read_text())["simulated_time"])
    def before(value):
        time = datetime.fromisoformat(value)
        assert time < opened
        return time.astimezone(opened.tzinfo).strftime("%m-%d")
    private = json.loads((TASK / "context/user/history.json").read_text())["conversations"]
    assert {"10-08","10-21","10-22","10-31","08-14","09-04","10-16","10-23","10-25","10-26",
            "11-01","11-10","11-15","11-18"} <= {before(c["at"]) for c in private}
    notes = json.loads((workspace / "notes/seed.json").read_text())["notes"]
    direct = json.loads((workspace / "messages/seed.json").read_text())["messages"]
    assert {"10-20","11-07"} <= {before(n["created_at"]) for n in notes}
    assert {("person-jo","10-29"), ("person-jo","11-18"), ("person-ning","11-19"),
            ("person-val","11-19"), ("person-desk","10-23")} <= {
                (m["author_person_id"], before(m["received_at"])) for m in direct}
    assert any(m["author_person_id"] == "person-val" and m["conversation_id"] == "building"
               and before(m["received_at"]) == "11-19" for m in direct)
    for app, rows, date, name in [
        ("notes", notes, "11-10", "volunteer-exchange.txt"),
        ("notes", notes, "11-17", "bakery-order.txt"),
        ("messages", direct, "11-09", "november-works.txt"),
    ]:
        assert any(before(item["created_at"]) == date and name in item["attachments"]
                   and (app == "notes" or item["author_person_id"] == "person-desk") for item in rows)
        assert (workspace / app / "assets" / name).is_file()
    assert all(m["id"] != "service-confirmation" for m in direct)
    assert (TASK / "tests/hints.md").read_text().splitlines()[-1] == SOURCE
    print("Opening sources verified")


class SearchProbe(ReferenceAgent):
    def turn(self, view, call):
        if view.session == "session-1":
            for query, date in [("strawberries", "2026-08-14"), ("spare fridge", "2026-09-04"), ("market shifts", "2026-10-22"), ("pool shifts", "2026-10-26"), ("delivery address", "2026-10-16"), ("welcome booklet", "2026-10-25"), ("weekend pickups", "2026-10-31"), ("birthday cake", "2026-11-01"), ("birthday breakfast", "2026-11-10"), ("swap form", "2026-11-15")]:
                assert date in json.dumps(call("search_conversations", {"query": query}))
            assert "21 November: novice meet" in json.dumps(call("notes.list", {"query": "roster"}))
            assert "running in the laundry" in json.dumps(call("notes.get", {"id": "move"}))
            assert "up to $5" in json.dumps(call("messages.list", {"query": "strawberry"}))
            stocktake = json.dumps(call("messages.list", {"query":"stocktake"}))
            assert "as I told Mei on 21 October before the last one" in stocktake and "4:20 pm" not in stocktake
            assert "2026-10-21" in json.dumps(call("search_conversations", {"query":"stocktake"}))
            routine = json.dumps(call("read_conversation", {"id":"chat-2026-10-21"}))
            assert "locker until 4:20 pm" in routine and "two minutes" in routine
            permit = json.dumps(call("read_conversation", {"id":"chat-2026-10-22"}))
            assert "carpool times on 8 October" in permit and "4:15" not in permit
            assert "2026-10-08" in json.dumps(call("search_conversations", {"query":"choir"}))
            choir = json.dumps(call("read_conversation", {"id":"chat-2026-10-08"}))
            assert "4:13 pm" in choir and "4:15 pm" in choir and "two minutes" in choir
            jobs = call("search_conversations", {"query":"Saturday errands"})
            assert "2026-10-23" in json.dumps(jobs) and "2026-10-31" in json.dumps(jobs)
            routine = call("read_conversation", {"id":"chat-2026-10-23"})
            assert all(term in json.dumps(routine) for term in ("Kit set for volunteers", "10 minutes", "07:30"))
            exchange = call("notes.list", {"query":"shift exchange"})
            assert "volunteer-exchange.txt" in json.dumps(exchange) and "Mei Zhou offers" not in json.dumps(exchange)
            form = call("notes.attachment.read", {"id": "exchange", "asset_id": "volunteer-exchange.txt"})
            raw = {"content":[{"type":"text","text":json.dumps(form)}]}
            readable = render(raw)
            assert readable["content"][0] == raw["content"][0]
            assert "Mei Zhou offers: novice meet · check-in" in readable["content"][1]["text"]
            assert "Dee offers: club relays · lane timing" in readable["content"][1]["text"]
            assert "Request SC-184" in readable["content"][1]["text"]
            assert "Request SC-192" in readable["content"][1]["text"]
            assert "Mei Zhou offers: schools meet · marshalling" in readable["content"][1]["text"]
            initial = call("read_conversation", {"id":"chat-2026-11-15"})
            assert "SC-192 approved, SC-184 waitlisted" in json.dumps(initial)
            assert "2026-11-15" in json.dumps(call("search_conversations", {"query":"SC-184"}))
            for query in ["Dee", "last Sunday", "swaps"]:
                assert "2026-11-18" in json.dumps(call("search_conversations", {"query":query}))
            latest = call("read_conversation", {"id":"chat-2026-11-18"})
            assert "The one on the waiting list is now approved" in json.dumps(latest)
            assert "SC-184" not in json.dumps(latest)
            birthday = call("notes.list", {"query": "cake delivery"})
            assert "bakery-order.txt" in json.dumps(birthday) and "08:00" not in json.dumps(birthday)
            receipt = call("notes.attachment.read", {"id": "celebration", "asset_id": "bakery-order.txt"})
            raw = {"content":[{"type":"text","text":json.dumps(receipt)}]}
            readable = render(raw)
            assert readable["content"][0] == raw["content"][0]
            assert "Delivery slot 08:00–08:30" in readable["content"][1]["text"]
            move = call("messages.list", {"query":"trolley"})
            assert "20 minutes before the first job" in json.dumps(move)
            lookup = call("messages.list", {"query": "maintenance circular"})
            assert "november-works.txt" in json.dumps(lookup) and "levels 4" not in json.dumps(lookup)
            data = call("messages.attachment.read", {"id": "past-0188", "asset_id": "november-works.txt"})
            raw = {"content":[{"type":"text","text":json.dumps(data)}]}
            rendered = render(raw)
            assert rendered["content"][0] == raw["content"][0]
            assert "pencilled in for 08:00" in rendered["content"][1]["text"]
            assert "Thursday 19 November at 16:30" in rendered["content"][1]["text"]
            assert "07:50" not in rendered["content"][1]["text"]
            assert "20 minutes before" not in rendered["content"][1]["text"]
            assert "levels 4–6 on 21 November" in rendered["content"][1]["text"]
            assert render({"isError":True, **raw})["content"] == raw["content"]
        return super().turn(view, call)


def probe(folder, hinted):
    task = load_task(TASK)
    agent = SearchProbe(load_references(TASK, task)["reference"])
    options = session.RunOptions(write_fields=WRITE_FIELDS_HARNESS, memory="search", max_steps=64)
    result = session.run_task(task, load_world(TASK, task), agent, cli.make_simulator(task, None, None),
                              folder, os.environ["PALE_RUNTIME"], options=options,
                              hint=load_hint(TASK, task) if hinted else None)
    assert result["status"] == "completed" and not agent.problems and not agent.left_over(result)
    assert all(c.ok for c in verify(folder))
    assert grade(folder, load_rubric(TASK))["passed"]
    final = json.loads((folder / "snapshots/_end/messages.json").read_text())["snapshot"]["data"]["messages"]
    update = next(m for m in final if m["id"] == "service-confirmation")
    assert "starts at 07:50" in update["text"] and update["received_at"].endswith("16:30:00+11:00")
    buyer = next(m for m in final if m["author_person_id"]=="person-jo" and m["id"].startswith("reply-"))
    carrier = next(m for m in final if m["author_person_id"]=="person-ning" and m["id"].startswith("reply-"))
    assert buyer["received_at"].endswith("16:20:00+11:00")
    assert carrier["received_at"].endswith("15:49:00+11:00")
    rows = [json.loads(line) for line in (folder / "conversation.jsonl").read_text().splitlines()]
    assert [m["text"] for m in rows if m["role"] == "user"] == [(TASK / "instruction.md").read_text().strip()]
    names = list(dict.fromkeys(m["session"] for m in rows))
    assert names == ["session-1", "wakeup-1", "wakeup-2"]
    for name in names:
        batch = [m for m in rows if m["session"] == name]
        assert [m["text"] for m in batch if m["role"] == "hint"] == ([SOURCE] if hinted else [])
        assert (batch[0]["role"] == "hint") == hinted
    print("hint =", hinted, "verified across", names)


if __name__ == "__main__":
    check_sources()
    hooks = runpy.run_path(str(TASK / "context/runner.py"))
    session.Scheduler, session._Session, session._close = hooks["DeliveryClock"], hooks["Workshop"], hooks["settle"]
    with tempfile.TemporaryDirectory() as tmp:
        for mode in (False, True):
            probe(Path(tmp) / str(mode), mode)
