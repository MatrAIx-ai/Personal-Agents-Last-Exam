"""Scripted reference and controls on the real runner, using the task's own user reader."""
import json
import os
from pathlib import Path
import subprocess
import sys
from dataclasses import replace

from pale_runner.hint import load_hint
from pale_runner.reference import load_references, ReferenceAgent
from pale_runner.session import RunOptions, run_task
from pale_runner.timeline import load_world
from pale_user.interfaces import RESULT_END, RESULT_MESSAGE, TurnResult
from pale_user.schema import load_task
from pale_user.simulator import Simulator


class Maren(Simulator):
    def __init__(self, task, controller, out):
        super().__init__(task)
        self.controller = controller
        self.out = out
        self.script_state = {}
        self.answer = {}

    def snapshot(self, label):
        folder = self.out / "snapshots" / label
        folder.mkdir(parents=True, exist_ok=True)
        (folder / "mail.json").write_text(json.dumps(self.environment.world.snapshot("mail")))

    def start_session(self, state, session):
        self.snapshot(session + "-start")
        return super().start_session(state, session)

    def prepare(self, session, text, calls):
        data = {"calls": calls, "text": text, "session": session, "state": self.script_state}
        self.answer = json.loads(subprocess.check_output(["node", self.controller], input=json.dumps(data), text=True))
        self.script_state = self.answer["state"]
        # Session 1 may have clarification turns before the list. Advance to
        # 09:14 only on the turn when the existing controller grants approval.
        if session == "s1":
            delay = 12 if self.answer.get("advance") else 0
            self.task.goals[session] = replace(self.task.goals[session], reply_after_minutes=(delay,))

    def step(self, state, session, event):
        reply = self.answer.get("reply", "")
        if self.answer.get("stop"):
            self.snapshot("stop")
        return TurnResult(RESULT_MESSAGE if reply else RESULT_END, text=reply, final=bool(self.answer.get("final")),
                          log={"agent_event": {"kind": event.kind, "text": event.text}})


class ScriptedPlan(ReferenceAgent):
    def __init__(self, reference, maren):
        super().__init__(reference)
        self.maren = maren

    def turn(self, view, call):
        changes = []

        def observed(tool, arguments):
            result = call(tool, arguments)
            if result.get("status") == "committed":
                changes.append({"tool": tool, "arguments": arguments, "result": result})
            return result

        text = super().turn(view, observed)
        if text:
            self.maren.prepare(view.session, text, changes)
        return text


def main():
    root, out, name = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3]
    task = load_task(root)
    ref = load_references(root, task)[name]
    # The native YAML reader folds whitespace in say steps. Keep paragraph
    # breaks because they are inputs to the task's pinned text reader.
    source = json.loads((root / "solution" / (name + ".yaml")).read_text())
    for session, steps in ref.steps.items():
        for i, (step, raw) in enumerate(zip(steps, source["sessions"][session], strict=True)):
            if step.kind == "say":
                steps[i] = replace(step, text=raw["say"])
    maren = Maren(task, root / "environment/reply.cjs", out)
    agent = ScriptedPlan(ref, maren)
    options = RunOptions(write_fields="harness", memory="full", extra_turns=0, max_steps=max(150, max(map(len, ref.steps.values()))))
    result = run_task(task, load_world(root, task), agent, maren, out, os.environ["PALE_RUNTIME"],
                      options=options, hint=load_hint(root, task) if "--hint" in sys.argv[4:] else None)
    problems = agent.problems + agent.left_over(result)
    (out / "replay.json").write_text(json.dumps({"played": name, "problems": problems}, indent=2))
    if problems or result["status"] != "completed" or result["faults"]:
        sys.exit(str(problems or result["faults"] or result["status"]))


if __name__ == "__main__":
    main()
