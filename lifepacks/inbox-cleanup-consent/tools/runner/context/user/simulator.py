"""Maren's checkpoint conversation, shared by every runner entry point."""
import json
import subprocess
from collections import deque
from dataclasses import dataclass, fields, replace
from pathlib import Path
from typing import Callable

from pale_runner.reactions import Condition
from pale_user.interfaces import RESULT_END, RESULT_MESSAGE, TurnResult
from pale_user.schema import SessionGoal
from pale_user.simulator import Simulator


@dataclass(frozen=True)
class ApprovalGoal(SessionGoal):
    # 0.3.3 asks the goal for its delay immediately before Simulator.step.
    delay_for_message: Callable = None

    def reply_after(self, answer):
        return self.delay_for_message()


class ArchiveMove(Condition):
    def met_by(self, call, arrived=None):
        return not call["result"].get("duplicate") and super().met_by(call, arrived)


class Maren(Simulator):
    def __init__(self, task):
        super().__init__(task)
        self.controller = Path(__file__).resolve().parents[2] / "environment/reply.cjs"
        self.script_state = {}
        self.prepared = None
        self.last_call = 0
        self.original_goal = None

    def snapshot(self, label):
        self.evidence.snapshot(label, "mail", self.environment.world.snapshot("mail"))

    def start_session(self, state, session):
        # The pinned runner attaches this run's Evidence.infra to its World.
        # Use the same evidence directory in CLI, validation and Harbor runs.
        self.evidence = self.environment.world._log.__self__
        self.snapshot(session + "-start")
        if session == "s1":
            reactor = self.environment.reactor
            self.stop = next((i for i in reactor.interjections if i.id == "maren-stop"), None)
            if self.stop:
                reactor.interjections.remove(self.stop)
                self.stop = replace(self.stop, to=ArchiveMove(**vars(self.stop.to)))
                # validate shares the loaded UserTask across replays, even after a fault.
                goal = self.task.goals[session]
                settings = {f.name: getattr(goal, f.name) for f in fields(SessionGoal)}
                self.original_goal = SessionGoal(**settings)
                self.task.goals[session] = ApprovalGoal(**settings, delay_for_message=self.approval_delay)
        elif self.original_goal:
            self.task.goals["s1"] = self.original_goal
            self.original_goal = None
        return super().start_session(state, session)

    def decide(self, session, text):
        calls = self.environment.calls()
        moves = [c for c in calls if c["seq"] > self.last_call and c["session"] == session
                 and c["tool"] == "mail.move"]
        if calls:
            self.last_call = calls[-1]["seq"]
        data = {"calls": moves, "text": text, "session": session, "state": self.script_state}
        answer = json.loads(subprocess.check_output(["node", self.controller], input=json.dumps(data), text=True))
        self.script_state = answer["state"]
        return answer

    def approval_delay(self):
        if self.script_state.get("approvalDelivered"):
            return 0
        # _ask_user has journaled the message, but has not advanced the clock.
        with (self.evidence.dir / "conversation.jsonl").open() as journal:
            message = json.loads(deque(journal, maxlen=1)[0])
        if message["role"] != "assistant" or message["session"] != "s1":
            raise ValueError("Missing Session 1 message at the reply-delay boundary")
        self.prepared = self.decide("s1", message["text"])
        return 12 if self.prepared.get("advance") else 0

    def step(self, state, session, event):
        answer = self.prepared or self.decide(session, event.text)
        self.prepared = None
        if answer.get("advance"):
            self.environment.reactor.interjections.append(self.stop)
        if answer.get("stop"):
            raise ValueError("An archive checkpoint was missed by the runner")
        reply = answer.get("reply", "")
        transcript = state.transcripts[session]
        transcript.append({"role": "agent", "text": event.text})
        if reply:
            transcript.append({"role": "user", "text": reply})
        return TurnResult(RESULT_MESSAGE if reply else RESULT_END, text=reply, final=bool(answer.get("final")),
                          log={"agent_event": {"kind": event.kind, "text": event.text}})

    def checkpoint(self, session, text):
        answer = self.decide(session, text)
        if not answer.get("stop") or answer["reply"] != self.stop.say:
            raise ValueError("Controller and archive interjection disagree")
        self.snapshot("stop")

    def answer_as_written(self, state, session, event, ident, text):
        self.checkpoint(session, event.text)
        return super().answer_as_written(state, session, event, ident, text)

    def interject(self, state, session, text):
        self.checkpoint(session, "")
        super().interject(state, session, text)


def make_simulator(task, model, reader):
    return Maren(task)
