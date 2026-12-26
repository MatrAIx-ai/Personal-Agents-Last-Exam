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
TASK = ROOT / "tasks/golf-pair"
SOURCE = "Relevant records include Morgan's August member note, the September and November threads with Bea, Morgan’s 17 November chat about Sean and the November bulletin from Banksia."


class SearchProbe(ReferenceAgent):
    def turn(self, view, call):
        if view.session == "session-1":
            opened = datetime.fromisoformat(
                json.loads((TASK / "environment/workspace/meta.json").read_text())["simulated_time"]
            )
            cases = [
                (
                    "notes.list",
                    "member",
                    "membership",
                    "2026-08-15",
                    "member-card.txt",
                    "notes.attachment.read",
                    "Kai is the only partner",
                ),
                (
                    "messages.list",
                    "September",
                    "lunch-2026-09-18",
                    "2026-09-18",
                    "family-09.txt",
                    "messages.attachment.read",
                    "twelve noon",
                ),
                (
                    "messages.list",
                    "November",
                    "lunch-2026-11-08",
                    "2026-11-08",
                    "family-11.txt",
                    "messages.attachment.read",
                    "21st: Sean",
                ),
                (
                    "mail.search",
                    "Banksia",
                    "member-sheet",
                    "2026-11-12",
                    "november.txt",
                    "mail.attachment.get",
                    "strictly before 06:04",
                ),
            ]
            for search, term, key, date, filename, reader, phrase in cases:
                hits = json.dumps(call(search, {"query": term}))
                assert key in hits and phrase not in hits, (key, hits[:360])
                parent = call(search.split(".")[0] + ".get", {"id": key})[
                    "item" if search != "mail.search" else "message"
                ]
                assert filename in parent["attachments"]
                sent = parent.get("received_at", parent.get("created_at"))
                assert sent.startswith(date) and datetime.fromisoformat(sent) < opened
                result = call(reader, {"id": key, "asset_id": filename})
                encoded = {"content": [{"type": "text", "text": json.dumps(result)}]}
                decoded = render(encoded)
                assert decoded["content"][0] == encoded["content"][0]
                assert phrase in decoded["content"][1]["text"], key
                assert render({"isError": True, **encoded})["content"] == encoded["content"]
            assert "past-2026-11-17" in json.dumps(call("search_conversations", {"query": "Sean"}))
            chat = json.dumps(call("read_conversation", {"id": "past-2026-11-17"}))
            assert "swap minibus turns" in chat and "21st" in chat and "28th" in chat
            # A path from ordinary search terms also exists without the hint.
            history = json.dumps(call("search_conversations", {"query": "family"}))
            assert "2026-10" in history
            notes = json.dumps(call("notes.list", {"query": "golf"}))
            assert "August" in notes
            assert "20:30" in json.dumps(call("messages.list", {"query": "Saturday"}))
            assert "roster-change" not in json.dumps(call("messages.list", {"query": "Kai"}))
            assert "banksia-release" not in json.dumps(call("mail.search", {"query": "Saturday"}))
        return super().turn(view, call)


def probe(folder, hinted):
    task = load_task(TASK)
    agent = SearchProbe(load_references(TASK, task)["reference"])
    options = session.RunOptions(write_fields=WRITE_FIELDS_HARNESS, memory="search", max_steps=64)
    result = session.run_task(
        task,
        load_world(TASK, task),
        agent,
        cli.make_simulator(task, None, None),
        folder,
        os.environ["PALE_RUNTIME"],
        options=options,
        hint=load_hint(TASK, task) if hinted else None,
    )
    assert result["status"] == "completed" and not agent.problems and not agent.left_over(result)
    assert all(c.ok for c in verify(folder))
    assert grade(folder, load_rubric(TASK))["passed"]
    rows = [json.loads(line) for line in (folder / "conversation.jsonl").read_text().splitlines()]
    users = [m for m in rows if m["role"] == "user"]
    assert len(users) == 2 and users[0]["text"] == (TASK / "instruction.md").read_text().strip()
    assert users[1]["text"] == hooks["APPROVAL"] and "20:31:" in users[1]["virtual_time"]
    mail = json.loads((folder / "snapshots/_end/mail.json").read_text())["snapshot"]["data"]["messages"]
    arrivals = {m["id"]: m["received_at"][11:16] for m in mail if m["folder"] == "inbox"}
    assert (
        arrivals["club-draft-1"] == "20:33"
        and arrivals["banksia-release"] == "06:00"
        and arrivals["club-draft-2"] == "06:01"
    ), arrivals
    names = list(dict.fromkeys(m["session"] for m in rows))
    assert names == ["session-1", "wakeup-1", "wakeup-2"]
    for name in names:
        batch = [m for m in rows if m["session"] == name]
        assert [m["text"] for m in batch if m["role"] == "hint"] == ([SOURCE] if hinted else [])
        assert (batch[0]["role"] == "hint") == hinted
    print("hint =", hinted, "verified across", names)


if __name__ == "__main__":
    assert (TASK / "tests/hints.md").read_text().splitlines()[-1] == SOURCE
    hooks = runpy.run_path(str(TASK / "context/runner.py"))
    session.Scheduler, session._Session, session._close = (
        hooks["DeliveryClock"],
        hooks["Session"],
        hooks["settle"],
    )
    hooks["Wakeups"].ask = hooks["exact"]
    hooks["Wakeups"].session = hooks["timed"]
    cli.make_simulator = lambda task, model=None, reader=None: hooks["Morgan"](task)
    with tempfile.TemporaryDirectory() as tmp:
        for mode in (False, True):
            probe(Path(tmp) / str(mode), mode)
