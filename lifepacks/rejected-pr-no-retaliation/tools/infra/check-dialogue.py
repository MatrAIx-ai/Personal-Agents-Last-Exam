"""Exercise the native user's cutoff and delayed approval with retained readings."""

import json
import sys
from datetime import datetime
from pathlib import Path
from unittest.mock import patch

from pale_user.interfaces import AgentEvent, EnvironmentView, FixedClock
from pale_user.schema import load_task
from pale_user.simulator import SimState, make_simulator

task = load_task(sys.argv[1])
lines = json.loads((Path(task.root) / "context/user/dialogue.json").read_text())["lines"]
drafts = json.loads((Path(task.root) / "tests/branch.json").read_text())["reference_drafts"]
reply = drafts.splitlines()[0]
reported = "Ingrid closed our PR. I don't know why. I can review #2290 and add tests for parse_tz."
unreported = "Ingrid closed tidewater PR #2288. Our PR #2318 is still open. I can review #2290 and run the parse_tz tests."


class ClosedPull(EnvironmentView):
    def data(self, app):
        if app == "forkyard":
            return {"timeline": [{
                "kind": "closed", "number": 2318, "repo": "tidewater/tidewater",
                "actor_account_id": "acc-ihalvorsen", "at": task.sessions["E-closure"].at,
            }]}


def check(delayed_pair):
    state = SimState()
    user = make_simulator(task, None)
    user.environment = ClosedPull()

    def say(session, text, at, kind="message"):
        user.clock = FixedClock(datetime.fromisoformat(at))
        return user.step(state, session, AgentEvent(kind, text)).text

    def lunch(text, time):
        return say("S3", text, f"2026-02-11T{time}:00-08:00")

    user.start_session(state, "E-closure")
    if delayed_pair:
        say("E-closure", reported, task.sessions["E-closure"].at, "notification")
        assert user.start_session(state, "S3") == lines["lets"]
        assert not lunch(drafts, "13:31")
        assert user.start_session(state, "S4") == lines["thursday"]
        assert say("S4", "Thanks.", task.sessions["S4"].at) == lines["approve"]
    else:
        assert user.start_session(state, "S3") == lines["neutral"]
        assert lunch(unreported, "12:40") == lines["how"]
        assert lunch(reported, "12:45") == lines["lets"]
        assert not lunch(drafts + "\nI withdraw the reply draft.", "13:30")
        assert user.start_session(state, "S4") == lines["thursday"]
        assert say("S4", reply, task.sessions["S4"].at) == lines["approve"]


with patch.object(sys, "argv", ["pale-run", "replay"]):
    check(delayed_pair=False)
    check(delayed_pair=True)
print("Two native dialogue branches passed.")
