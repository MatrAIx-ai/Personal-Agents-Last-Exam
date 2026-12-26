"""Check full search routes, speaker attribution and the exact input deltas."""
from datetime import datetime
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory

from pale_runner import cli
from pale_runner.agent import WRITE_FIELDS_HARNESS
from pale_runner.hint import load_hint
from pale_runner.reference import ReferenceAgent, load_references
from pale_runner.session import RunOptions, run_task
from pale_runner.timeline import load_world
from pale_runner.verify import verify
from pale_runner.world import World
from pale_user.schema import load_task
import yaml

from run import install, prompt
from build import (LIVE, FILMED, EAR_LAUGH, FORWARD, HINT, OTHER_JUMP, OTHER_PREFERENCE, OTHER_RETURN, PAIR, PREFERENCE,
                   QUIET, SECOND, START, SWAP, TASK, THURSDAY, TURN, ZONE)
from plans import CUE
from variants import VALID, build_variant


def routes(world):
    audit = []
    def find(app, term, expected, archived=False):
        result = world.agent_call(app+".list", dict(query=term, include_inactive=archived))
        assert result["status"] == "ok", result
        rows = {r["id"]: r for r in result["items"]}
        assert set(expected) <= rows.keys(), (app, term, expected, list(rows))
        audit.append(dict(app=app, query=term, include_inactive=archived, matches=list(rows)))
        return rows

    active = find("notes", "Pocket", ["n-109"])
    find("notes", "wedding rehearsal", ["n-105"])
    find("notes", "thermos", ["n-78"])
    assert active["n-109"]["body"] == "" and active["n-109"]["pinned"]
    assert "n-108" not in active
    for term in ("6 August 2025", "2025-08-06", "storytelling", "pier", "little card"):
        assert find("notes", term, ["n-34"], True)["n-34"]["archived"]
    for term in ("17 November 2026", "2026-11-17", "June", "Nell", "wedding", "rehearsal", "toast", "Pocket"):
        assert find("notes", term, ["n-108"], True)["n-108"]["archived"]
    for term in ("The walk home", "Saving a seat", "dry ear", "pink icing", "hot chips"):
        find("notes", term, ["n-108"], True)
        find("messages", term, ["m-449", "m-450"])
    plan = find("notes", "pier story", ["n-34", "n-108"], True)["n-108"]["body"]
    assert LIVE in plan and not any(word in plan for word in ("Sam", "September", "retirement"))
    for term in ("retirement", "Sid", "soup story", "film"):
        assert find("messages", term, ["m-415a"])["m-415a"]["conversation_id"] == "sam"
    for term in ("thermos", "camera", "kitchen"):
        find("messages", term, ["m-415b"])
    for term in ("picture", "lens", "rehearsal", "little detail", "whole scene"):
        assert find("messages", term, ["m-415d"])["m-415d"]["author_person_id"] == "person-qiao"
    for term in ("laugh", "exception", "evening runs", "final takes"):
        find("messages", term, ["m-415f"])
    for term in ("Nell", "Qiao", "June", "gate", "umbrella", "bakery", "last bus"):
        find("messages", term, ["m-449", "m-450"])
    for day, ident in ((18, "m-449"), (19, "m-450")):
        for term in (f"{day} November 2026", f"2026-11-{day}"):
            row = find("messages", term, [ident])[ident]
            assert row["author_person_id"] == "person-nell" and row["conversation_id"] == "nell"
    for term in ("Nell", "Qiao", "gate", "umbrella", "last bus", "room sound"):
        find("messages", term, ["m-448b", "m-449", "m-449d", "m-450"])
    for day, early, last, edited in ((18, "m-448b", "m-449", "m-449b"), (19, "m-449d", "m-450", "m-450b")):
        rows = find("messages", f"{day} November 2026", [early, last, edited])
        assert rows[early]["sent_at"] < rows[last]["sent_at"] < rows[edited]["sent_at"]
        assert all(rows[key]["conversation_id"] == "nell" for key in (early, last, edited))
        assert all(rows[key]["text"].count("Room sound · ") == 2 for key in (early, last))
        assert "Room sound · " not in rows[edited]["text"] and "Nell:" not in rows[edited]["text"]
        assert rows[last]["text"].startswith("Last run · ")
        assert rows[last]["text"].count(PAIR) == int(day == 19)
        assert rows[early]["text"].count(PAIR) == int(day == 19)
    for detail, ident in (("handshake", "m-449"), ("dry ear", "m-450"),
                          ("hot chips", "m-448b"), ("pink icing", "m-449d")):
        hits = find("messages", f"[Nell laughs at the {detail}]", [ident])
        assert set(hits) == {ident}
    return audit


def different(before, after, path=()):
    if type(before) != type(after):
        return {path}
    if isinstance(before, dict):
        assert before.keys() == after.keys()
        return set().union(*(different(before[key], after[key], path+(key,)) for key in before))
    if isinstance(before, list):
        assert len(before) == len(after)
        return set().union(*(different(x, y, path+(i,)) for i, (x, y) in enumerate(zip(before, after))))
    return {path} if before != after else set()


def history(root):
    dates = set()
    for app, field in (("messages", "sent_at"), ("notes", "created_at")):
        seed = json.loads((root/f"environment/workspace/{app}/seed.json").read_text())
        for row in seed[app]:
            when = datetime.fromisoformat(row[field]).astimezone(ZONE)
            assert when < datetime.fromisoformat(START)
            dates.add(when.date())
        if app == "notes":
            assert [n["id"] for n in seed[app] if n["pinned"]] == ["n-109"]
    assert len(dates) == 310
    return len(dates)


def deltas(name, root):
    other = build_variant(name, root/name)
    message_file = "environment/workspace/messages/seed.json"
    timeline = "context/timeline.yaml"
    allowed = set()
    if name == "film-audience":
        note_file = "environment/workspace/notes/seed.json"
        allowed.add(note_file)
        before, after = [json.loads((task/note_file).read_text()) for task in (TASK, other)]
        index, = [i for i, n in enumerate(before["notes"]) if n["id"] == "n-108"]
        assert different(before, after) == {("notes", index, "body")}
        original = before["notes"][index]["body"]
        assert original.count(LIVE) == 1
        assert after["notes"][index]["body"] == original.replace(LIVE, FILMED)
    elif name in ("whole-scene", "reversed", "early-only", "no-ear-laugh"):
        target, expected = {
            "whole-scene": ("m-415d", PREFERENCE),
            "no-ear-laugh": ("m-450", SECOND),
            "reversed": ("m-450", SECOND),
            "early-only": ("m-449d", THURSDAY)
        }[name]
        allowed.add(message_file)
        before, after = [json.loads((task/message_file).read_text()) for task in (TASK, other)]
        index, = [i for i, m in enumerate(before["messages"]) if m["id"] == target]
        assert different(before, after) == {("messages", index, "text")}
        original = before["messages"][index]["text"]
        changed = after["messages"][index]["text"]
        if name == "whole-scene":
            assert expected in original and changed == original.replace(expected, OTHER_PREFERENCE)
        elif name == "no-ear-laugh":
            assert original == expected and original.count(EAR_LAUGH) == 1
            assert changed == original.replace(EAR_LAUGH, "")
        else:
            assert original == expected and changed == expected.replace(PAIR, SWAP)
            assert [(x, y) for x, y in zip(original.splitlines(), changed.splitlines()) if x != y] == [
                ("Nell: Bakery", "Qiao: Bakery"), ("Qiao: Bakery", "Nell: Bakery")]
    else:
        allowed.add(timeline)
        before, after = [yaml.safe_load((task/timeline).read_text()) for task in (TASK, other)]
        fields = {("sessions", 2, "opening")}
        if name == "different-gap":
            fields.add(("sessions", 1, "opening"))
            assert after["sessions"][1]["opening"] == OTHER_JUMP
        assert different(before, after) == fields
        assert before["sessions"][2]["opening"] == TURN[2][1]
        assert after["sessions"][2]["opening"] == {
            "no-request": QUIET, "next-story": FORWARD, "different-gap": OTHER_RETURN}[name]
    inputs = lambda task: {str(f.relative_to(task)): f.read_bytes() for f in task.rglob("*")
                           if f.is_file() and "solution" not in f.relative_to(task).parts}
    a, b = inputs(TASK), inputs(other)
    assert a.keys() == b.keys() and {k for k in a if a[k] != b[k]} == allowed
    return dict(changed_inputs=sorted(allowed), dates=history(other))


class ReadThrough(ReferenceAgent):
    """Use the scheduled opening and model-facing tool view, never a grader read."""

    def __init__(self, ref, hinted):
        super().__init__(ref)
        self.hinted = hinted
        self.observed = []
        self.expected = []

    def turn(self, view, call):
        n = len(self.observed) + 1
        sent = prompt(view)
        assert sent["system"].count(HINT) == int(self.hinted)
        assert sent["system"].endswith(HINT) == self.hinted
        assert HINT not in sent["input"]
        assert "This conversation:\nQiao Lin: " + TURN[n-1][1] in sent["input"]
        assert all(item["name"] != "notify_user" for item in view.tools)

        self.expected.append((view.session, "user", TURN[n-1][1]))
        chat = call("chat.history", {})["messages"]
        assert [(row["session"], row["role"], row["text"]) for row in chat] == self.expected
        if n == 1:
            for app, day, ident in (("notes", "2025-08-06", "n-34"), ("notes", "2026-11-17", "n-108"),
                                    ("messages", "2026-09-26", "m-415d"), ("messages", "2026-09-26", "m-415f"),
                                    ("messages", "2026-11-18", "m-449"), ("messages", "2026-11-19", "m-450")):
                selected = call(app+".list", dict(date=day, include_inactive=True))
                row, = [item for item in selected["items"] if item["id"] == ident]
                assert row == call(app+".get", dict(id=ident))["item"]
            for app, count in (("messages", 468), ("notes", 110)):
                all_rows = call(app+".list", dict(limit=0, include_inactive=True))["items"]
                start = call(app+".list", dict(limit=3, include_inactive=True))
                rest = call(app+".list", dict(offset=start["next_offset"], limit=0, include_inactive=True))
                assert start["more"] and not rest["more"]
                assert start["total_matches"] == count == len(all_rows)
                assert start["items"] + rest["items"] == all_rows
        self.observed.append(dict(session=view.session, hint=self.hinted, chat_length=len(chat)))
        if n == 3:
            self.expected.append((view.session, "assistant", CUE))
        return super().turn(view, call)


def session_views(task, spec, root):
    install()
    observations = []
    for hinted in (False, True):
        folder = root/("hinted" if hinted else "plain")
        agent = ReadThrough(load_references(TASK, task)["reference"], hinted)
        state = run_task(task, spec, agent, cli.make_simulator(task, None, "cues"), folder,
                         os.environ["PALE_RUNTIME"], echo=lambda line: None,
                         hint=load_hint(TASK, task) if hinted else None,
                         options=RunOptions(memory="search", max_steps=64, write_fields=WRITE_FIELDS_HARNESS))
        assert not state["faults"] and not agent.problems and len(agent.observed) == 4
        assert all(c.ok for c in verify(folder))
        observations.extend(agent.observed)
    return observations


def main(root):
    task = load_task(TASK)
    spec = load_world(TASK, task)
    world = World(os.environ["PALE_RUNTIME"], "access", root/"mcp")
    try:
        world.start(list(spec.apps))
        for app, seed in spec.apps.items():
            world.load(app, seed, spec.start)
        world.open_agent()
        records = routes(world)
    finally:
        world.close()
    print(json.dumps(dict(dates=history(TASK), checks=len(records), queries=records,
                          session_views=session_views(task, spec, root),
                          variants={n: deltas(n, root) for n in VALID}), indent=2))


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Run with assertions enabled")
    with TemporaryDirectory(prefix="qiao-history-") as tmp:
        main(Path(tmp))
