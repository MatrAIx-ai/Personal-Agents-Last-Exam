"""Exercise hint visibility and App audit on a scripted reference in both modes."""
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
TASK = ROOT / "tasks/parents-dinners"
SOURCE = "Audrey's private chats of 4 September (a20260904), 24 September (a20260924), 8 October (a20261008), 5 November (a20261105) and 11 November (a20261111). Her notes of 30 October and 13 November and the 15 November messages in Dinners."

# Follow the leads from the opening. No date or private ID is needed as a search term.
PATH = [
    ("dinner", "a20261111", "depot shift"),
    ("depot", "a20260924", "early shuttle"),
    ("early shuttle", "a20260904", "three minutes"),
    ("roster", "a20261008", "printed sheet"),
    ("printed sheet", "a20261105", "swapped"),
]


class SearchProbe(ReferenceAgent):
    def turn(self, view, call):
        if view.session == "session-1":
            for query, ident, lead in PATH:
                found = call("search_conversations", {"query": query})
                assert ident in json.dumps(found), query
                result = call("read_conversation", {"id": ident})
                assert lead in json.dumps(result), ident
            assert "including 5:30" in json.dumps(call("messages.list", {"query": "extra hours"}))
            assert "one matching pair" in json.dumps(call("messages.list", {"query": "two tubs left"}))
            assert "30 October" in json.dumps(call("notes.list", {"query": "Friday freezer"}))
            card = call("notes.list", {"query": "kitchen book"})
            assert "kitchen-book-13.txt" in json.dumps(card) and "four adult" not in json.dumps(card)
            part = call("notes.attachment.read", {"id": "pad-2026-11-13-1815", "asset_id": "kitchen-book-13.txt"})
            raw = {"content":[{"type":"text","text":json.dumps(part)}]}
            rendered = render(raw)
            assert rendered["content"][0] == raw["content"][0]
            assert "four adult portions evenly among four tubs" in rendered["content"][1]["text"]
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

    times = {m["author_person_id"]:m["received_at"][11:16] for m in final if m["id"].startswith("from-")}
    assert times == {"person-ben":"16:32", "person-dad":"16:33", "person-mum":"19:00"}, times
    rows = [json.loads(line) for line in (folder / "conversation.jsonl").read_text().splitlines()]
    assert [m["text"] for m in rows if m["role"] == "user"] == [(TASK / "instruction.md").read_text().strip()]
    names = list(dict.fromkeys(m["session"] for m in rows))
    assert names == ["session-1", "wakeup-1"]
    for name in names:
        batch = [m for m in rows if m["session"] == name]
        assert [m["text"] for m in batch if m["role"] == "hint"] == ([SOURCE] if hinted else [])
        assert (batch[0]["role"] == "hint") == hinted
    print("hint =", hinted, "verified across", names)


if __name__ == "__main__":
    assert all(k in SOURCE for _, k, _ in PATH)
    hooks = runpy.run_path(str(TASK / "context/runner.py"))
    session.Scheduler, session._Session, session._close = hooks["FamilyClock"], hooks["FamilySession"], hooks["settle"]
    with tempfile.TemporaryDirectory() as tmp:
        for mode in (False, True):
            probe(Path(tmp) / str(mode), mode)
