"""Maren's checkpoint conversation, shared by every runner entry point."""
import json
import subprocess
import sys
from dataclasses import replace
from pathlib import Path

from pale_runner.reactions import Condition
from pale_runner.session import _Session
from pale_user.interfaces import RESULT_END, RESULT_MESSAGE, TurnResult
from pale_user.simulator import Simulator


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
        self.run = None

    def snapshot(self, label):
        self.evidence.snapshot(label, "mail", self.environment.world.snapshot("mail"))

    def start_session(self, state, session):
        # 0.3.3 calls us directly from _Session.open without passing the
        # session. Bind the two missing hooks on this session instance only.
        run = sys._getframe(1).f_locals.get("self")
        if not isinstance(run, _Session) or run.simulator is not self:
            raise RuntimeError("Expected PALE-Infra 0.3.3 session opening")
        self.run = run
        self.evidence = run.evidence
        self.snapshot(session + "-start")
        run._write_first = self.end_silent_turn
        if session == "s1":
            reactor = self.environment.reactor
            self.stop = next((i for i in reactor.interjections if i.id == "maren-stop"), None)
            if self.stop:
                reactor.interjections.remove(self.stop)
                self.stop = replace(self.stop, to=ArchiveMove(**vars(self.stop.to)))
                run._reply_delay = self.approval_delay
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
        run = self.run
        if not self.script_state.get("approvalDelivered"):
            # _ask_user has received the text and has not advanced the clock.
            self.prepared = self.decide("s1", run.messages[-1]["text"])
            if self.prepared.get("advance"):
                goal = replace(run.task.goals["s1"], reply_after_minutes=(0,) * run.answers + (12, 0))
                run.task = replace(run.task, goals={**run.task.goals, "s1": goal})
        _Session._reply_delay(run)

    def end_silent_turn(self):
        run = self.run
        if _Session._write_first(run):
            return True  # the native pending archive interjection was delivered
        if not run.user_present or run.user_gone:
            return False
        if run.session != "s2" and not (run.session == "s1" and self.script_state.get("approvalDelivered")
                                        and not self.script_state.get("stopDelivered")):
            return False
        # Otherwise 0.3.3 closes before the controller can answer the empty
        # turn (the one-time go-ahead in s1 or the classifier fallback in s2).
        answer = run._ask_user("")
        run._user_answer(answer)
        return answer.type == RESULT_MESSAGE

    def step(self, state, session, event):
        answer = self.prepared or self.decide(session, event.text)
        self.prepared = None
        if answer.get("advance"):
            self.environment.reactor.interjections.append(self.stop)
        if answer.get("stop"):
            raise ValueError("An archive checkpoint was missed by the runner")
        reply = answer.get("reply", "")
        if answer.get("final"):
            # The published session ends with Maren’s last reply. The runner
            # ordinarily allows one more working turn after a final message.
            self.run.over = "user_left"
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
