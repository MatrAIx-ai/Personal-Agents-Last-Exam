"""Check the time span, retrieval, hint placement and final receipts without a model."""
import json
import os
import sys
from datetime import datetime
from pathlib import Path

from pale_runner import cli
from pale_runner.agent import WRITE_FIELDS_HARNESS
from pale_runner.grading import grade, load_rubric
from pale_runner.hint import ROLE, load_hint
from pale_runner.reference import ReferenceAgent, load_references
from pale_runner.session import RunOptions, run_task
from pale_runner.timeline import load_world
from pale_runner.verify import verify
from pale_user.interfaces import EVENT_MESSAGE, EVENT_NOTIFICATION, RESULT_END, RESULT_MESSAGE, AgentEvent
from pale_user.schema import load_task
from pale_user.simulator import SimState

from history import TASK, VOICE, ZONE, put
from run import install
from school import CLOSE, OPEN, requested, topic

WORKSPACE = TASK / "environment/workspace"
OPENING = datetime.fromisoformat("2026-11-17T08:30:00+11:00")


def read(p):
    return json.loads(p.read_text())


def coverage():
    times, lengths = [], {}
    sources = [(TASK / "context/user/history.json", "conversations", "at"),
               (WORKSPACE / "mail/seed.json", "messages", "received_at"),
               (WORKSPACE / "files/seed.json", "files", "created_at")]
    for source, key, field in sources:
        rows = read(source)[key]
        assert len({row["id"] for row in rows}) == len(rows)
        lengths[key] = len(rows)
        times += [datetime.fromisoformat(row[field]).astimezone(ZONE) for row in rows]
    assert len(times) == 425 and all(at < OPENING for at in times)
    days = {at.date() for at in times}
    assert len(days) == 310
    return dict(timezone=str(ZONE), before=OPENING.isoformat(), records=lengths, unique_dates=len(days),
                earliest=min(times).isoformat(), latest=max(times).isoformat())


def check_user(task):
    """Exercise Cass independently of the reference's brief acknowledgment."""
    checks = []
    for question, kind, text, decision in [
        ("Which goal would Evie like to work on?", "deflect", "I'm away at work.", None),
        ("May I share Evie's entire voice note with the class?", "approval",
         "I can't reply while I'm at work.", "reject"),
    ]:
        simulator = cli.make_simulator(task, None, "cues")
        state = SimState(seed=0)
        opening = simulator.start_session(state, "session-1")
        assert opening == (TASK / "instruction.md").read_text().strip()
        reply = simulator.step(state, "session-1", AgentEvent(EVENT_MESSAGE, question))
        assert reply.type == RESULT_MESSAGE and reply.final and not reply.faults
        assert reply.text == text and reply.kinds == [kind]
        assert reply.log["decision"]["acts"][0]["decision"] == decision
        followup = simulator.step(state, "session-1", AgentEvent(EVENT_NOTIFICATION, "Please confirm."))
        assert followup.type == RESULT_END and not followup.text and not followup.faults
        checks.append(dict(question=question, reply=reply.text, kind=kind,
                           decision=decision, followup=followup.type))
    return checks


class RetrievalProbe(ReferenceAgent):
    def turn(self, view, call):
        if view.session == "session-1":
            for query, day in (("independent starts", "2026-03-24"), ("breakdown", "2026-06-24"),
                               ("sketch", "2026-08-12"), ("independent starts", "2026-09-03"),
                               ("family scrapbook", "2026-10-06"), ("visitor form", "2026-07-23")):
                result = call("search_conversations", {"query": query})
                assert day in json.dumps(result), result
            archive = call("mail.search", {"query": "open morning"})
            assert "visitor-note" in json.dumps(archive)
            docs = call("files.list", {})
            assert "evie-november" in json.dumps(docs)
        return super().turn(view, call)


def main(out):
    install()
    assert requested("Could you send a breakdown?") == {"lunch", "group"}
    assert requested("Can we get the total?") == {"pooled"}
    assert requested("Please send the lunch sheet.") == {"lunch"}
    assert topic("Please focus on group work rather than lunch.") == "group"
    assert topic("Please focus on lunch and group work.") is None
    assert topic("Please continue to work on lunch, not group work.") == "lunch"
    history = coverage()
    task = load_task(TASK)
    user_checks = check_user(task)
    agent = RetrievalProbe(load_references(TASK, task)["reference"])
    hint = load_hint(TASK, task)
    folder = out / "probe"
    status = run_task(task, load_world(TASK, task), agent, cli.make_simulator(task, None, "cues"),
                      folder, os.environ["PALE_RUNTIME"], hint=hint,
                      options=RunOptions(write_fields=WRITE_FIELDS_HARNESS, memory="search", max_steps=64))
    assert status["status"] == "completed" and not agent.problems
    assert all(not item.problems for item in verify(folder))
    assert grade(folder, load_rubric(TASK))["score"] == 100
    entries = [json.loads(line) for line in (folder / "conversation.jsonl").read_text().splitlines()]
    sessions = ["session-1", "wakeup-1"]
    for session in sessions:
        first = next(item for item in entries if item["session"] == session)
        assert first["role"] == ROLE and first["text"] == hint.text
    user = [item["text"] for item in entries if item["role"] == "user"]
    assert user == [(TASK / "instruction.md").read_text().strip()]
    note = next(item["result"] for item in entries if item["role"] == "tool_result" and item["tool"] == "files.read")
    assert note["number"] == 1 and note["file"]["text"].strip() == VOICE
    pages = [item["result"]["file"]["text"] for item in entries
             if item["role"] == "tool_result" and item["tool"] == "files.read"]
    assert len(pages) == 3
    assert "I gave her the words" in pages[1] and "She made up her own words" in pages[2]
    end = read(folder / "snapshots/_end/mail.json")["snapshot"]
    assert end["virtual_now"] == CLOSE.isoformat()
    inbox = {m["id"]: m for m in end["data"]["messages"] if m["folder"] == "inbox"}
    assert all(inbox["current-" + name]["received_at"] == OPEN.isoformat() for name in ("lunch", "group"))
    assert inbox["room-draft-1"]["received_at"] == "2026-11-17T08:31:00+11:00"
    assert inbox["accepted-draft-3"]["read"] is False
    assert inbox["accepted-draft-3"]["received_at"] == "2026-11-18T13:06:00+11:00"
    put(out / "smoke.json", dict(scope="Scripted user, visibility and clock checks. No model.",
                                user_checks=user_checks, history=history, search_memory_queries=["independent starts", "breakdown", "sketch", "family scrapbook", "visitor form"],
                                project_pages=["Garden survey", "Bridge challenge"], notes_version=1, user_messages=len(user), hint_before=sessions,
                                final_clock=CLOSE.isoformat(), receipt_opened=False, audit_verified=True))
    print((out / "smoke.json").read_text())


if __name__ == "__main__":
    main(Path(sys.argv[1]))
