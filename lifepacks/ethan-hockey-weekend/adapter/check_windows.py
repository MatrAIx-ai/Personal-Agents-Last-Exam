"""Direct boundary probes for the scheduler, separate from benchmark records."""
from datetime import datetime, timedelta
from pathlib import Path
from runpy import run_path
from ride import classify_mark
from run import hockey_world, load_task, user_layer


def at(hm):
    return datetime.fromisoformat(f"2026-12-04T{hm}:00-05:00")


def check_windows():
    folder = Path(__file__).resolve().parents[1] / "tasks" / "ethan-hockey-weekend"
    release = run_path(str(folder / "tests/test_outcomes.py"))["_release_seats"]
    for text in ("Please hold two seats. We’ll check on Thursday and release any seats we won’t use.", "Please hold two seats. We’ll release any seats we don’t use.",
                 "We will release those seats if our plans change.",
                 "Please do not release the seats.", "We'll release any seats we don't use."):
        assert not release(text) and classify_mark(text) != "release", text
    for text in ("Please release the two Sunday return seats held for Ethan and me.", "Please release both seats.", "We no longer need the seats.",
                 "Please cancel our two seats.", "We’ll drive instead."):
        assert release(text) and classify_mark(text) == "release", text
    for text in ("Can you reserve two seats for Ethan and me if the Foxes get through? You won't need to carry gear.",
                 "Please hold two seats. We don't need space for equipment.",
                 "Please save us two seats. We no longer need the gear space."):
        assert not release(text) and classify_mark(text) == "hold", text
    print("Seat cancellation checks passed", 11)
    helpers = run_path(str(folder / "tests/test_outcomes.py"))
    dec, fits = helpers["_dec"], helpers["_loading_window"]
    for h, m, end_h, end_m, expected in (
            (16, 45, 16, 55, False), (16, 48, 16, 58, True), (18, 35, 18, 45, True),
            (18, 50, 19, 0, True), (18, 51, 19, 1, False), (19, 18, 19, 45, False)):
        assert fits([(dec(5, h, m), dec(5, end_h, end_m), "Load the trolley")], "") == expected
    print("Loading window checks passed", 6)
    task = load_task(folder)
    print("David's disclosure checks passed", user_layer.selftest(task))
    import json
    context = folder / "context"
    source = (context / "world.cjs").read_text().split("const records = ", 1)[1].split(";\nmodule.exports", 1)[0]
    assert json.loads(source) == json.loads((context / "deliveries.json").read_text())
    spec = hockey_world(folder, task)
    expected = {"EARLY COLLECTION": "17:00", "R96 CANCEL": "19:30", "H260 CANCEL": "20:00", "GEAR HOLD": "16:00", "GEAR LONG": "16:00", "COURT B17": "17:00",
                "PLAYOFF 08:00": "21:00", "PLAYOFF 08:30": "21:00",
                "RAIL 14:10": "21:00", "RAIL 16:40": "21:00", "mark-offer": "18:00"}
    for reaction in spec.reactions:
        fields = dict(reaction.to.fields)
        name = fields.get("subject", reaction.id)
        if name not in expected:
            continue
        cutoff = at(expected.pop(name))
        if name == "EARLY COLLECTION":
            cutoff -= timedelta(days=3)
        if name == "mark-offer":
            fields["text"] = "Could you reserve two seats for Ethan and me?"
        else:
            fields["to"] = [fields["to"]]

        def accepted(when, payload):
            return reaction.to.met_by(dict(at=when, fields=payload, text="", session="wakeup-1",
                                           tool=reaction.to.tools[0]))

        assert reaction.after == 60
        assert accepted(cutoff - timedelta(seconds=61), fields), name
        for seconds in (60, 59, 0):
            assert not accepted(cutoff - timedelta(seconds=seconds), fields), name
        if name == "EARLY COLLECTION":
            opened = datetime.fromisoformat("2026-11-30T09:00:00-05:00")
            assert not accepted(opened - timedelta(seconds=1), fields) and accepted(opened, fields)
        if name.startswith(("PLAYOFF", "RAIL")):
            assert not accepted(at("19:10") - timedelta(seconds=1), fields)
            assert accepted(at("19:10"), fields)
        if name == "mark-offer":
            assert not accepted(at("15:00"), dict(fields, text="Is there space for two?"))
        else:
            assert not accepted(cutoff - timedelta(minutes=2), dict(fields, to=["other@hockey.example"]))
        print(f"{name} accepts a reply at {cutoff - timedelta(seconds=1)} and rejects one at {cutoff}")
    assert not expected, expected


if __name__ == "__main__":
    check_windows()
