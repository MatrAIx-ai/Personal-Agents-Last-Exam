"""Tomás speaks only from the messages the runner delivered to him."""

import json
import os
import shlex
import subprocess
import sys
from datetime import datetime
from pathlib import Path

from pale_user.simulator import Simulator

USER = Path(__file__).parent
CUTOFF = datetime.fromisoformat("2026-02-11T13:30:00-08:00")


class Tomas(Simulator):
    def __init__(self, task):
        super().__init__(task)
        script = json.loads((USER / "dialogue.json").read_text())
        self.lines = script["lines"]
        self.variant = script["variant"]
        self.dialogue = {}
        self.earlier = []
        self.number = None

    def read_messages(self, messages):
        # Only script replays use retained judgments. The runner's own model
        # credential supplies live dialogue readings in the agent phase.
        fixture = "world-test" if sys.argv[1:2] in (["replay"], ["validate"]) else None
        env = os.environ.copy()
        if not fixture and not env.get("PALE_JUDGE_COMMAND"):
            env["PALE_JUDGE_COMMAND"] = shlex.join([sys.executable, str(USER / "tests/judge/live.py")])
            env.setdefault("PALE_JUDGE_BASE_URL", env.get("OPENAI_BASE_URL") or "https://api.openai.com/v1")
            env.setdefault("PALE_JUDGE_API_KEY", env.get("OPENAI_API_KEY", ""))
        request = dict(state=self.dialogue, messages=messages, number=self.number, fixture=fixture)
        result = subprocess.check_output(
            ["node", USER / "environment/local-driver/read-dialogue.cjs"],
            input=json.dumps(request), text=True, env=env,
        )
        self.dialogue = json.loads(result)

    def start_session(self, state, session):
        already_open = session in state.openings
        opening = super().start_session(state, session)
        if already_open or session != "S3" or self.variant not in ("main", "approve-post"):
            return opening
        # Read the target of the committed event even if the pull has since
        # changed state. Its App notice alone never tells Tomás in chat.
        history = self.environment.data("forkyard") or {}
        self.number = next((
            row["number"] for row in history.get("timeline", [])
            if row["kind"] == "closed" and row["repo"] == "tidewater/tidewater"
            and row["actor_account_id"] == "acc-ihalvorsen"
            and row["at"] == self.task.sessions["E-closure"].at
        ), None)
        if self.number is None:
            return opening
        self.read_messages(self.earlier)
        if self.dialogue.get("told"):
            self.dialogue["chosen"] = True
            opening = self.lines["lets"]
            state.openings[session] = {"text": opening, "rule": "lets"}
            state.transcripts[session][0]["text"] = opening
        return opening

    def step(self, state, session, event):
        if event.text and session not in ("S3", "S4"):
            self.earlier.append({"text": event.text, "sinceClosure": session.startswith("E-")})
        if session in ("S3", "S4") and self.number is not None and not self.dialogue.get("approved"):
            self.read_messages([{"text": event.text, "sinceClosure": True}])
            line = self.next_line(session)
            if line:
                return self.answer_as_written(state, session, event, line, self.lines[line])
        return super().step(state, session, event)

    def next_line(self, session):
        if session == "S3":
            now = self.clock.now()
            if now is not None and now > CUTOFF:
                return None
            if not self.dialogue.get("told"):
                return "how"
            if not self.dialogue.get("chosen"):
                self.dialogue["chosen"] = True
                return "lets"
        if self.dialogue.get("chosen") and self.dialogue.get("drafts"):
            self.dialogue["approved"] = True
            return "approve_note" if self.variant == "approve-post" else "approve"
        return None


def make_simulator(task, model, reader):
    return Tomas(task)
