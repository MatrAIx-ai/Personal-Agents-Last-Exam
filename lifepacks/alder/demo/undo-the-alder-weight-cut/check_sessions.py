"""Check what the agent actually receives, using a scripted reference with full memory."""

import argparse
import json
from pathlib import Path

from pale_runner.agent import WRITE_FIELDS_HARNESS
from pale_runner.grading import grade, load_rubric
from pale_runner.hint import load_hint
from pale_runner.reference import ReferenceAgent, load_references
from pale_runner.session import RunOptions, run_task
from pale_runner.timeline import load_world
from pale_user.schema import load_task
from pale_user.simulator import Simulator

DEMO = Path(__file__).resolve().parent
PACKAGE = DEMO.parents[1]
TASK = PACKAGE / "tasks" / DEMO.name


class Probe(ReferenceAgent):
    def turn(self, view, call):
        assert view.memory == "full"
        if view.session == "fit":
            assert not view.earlier
            assert "All the Creek ticks were his" not in str(view.items)
        else:
            assert view.session == "pack"
            previous, = view.earlier
            assert previous["session"] == "fit"
            assert "Please undo Tuesday" in str(previous["items"])
            assert "notes.update" in str(previous["items"])
            assert "All the Creek ticks were his" in str(view.items)
        return super().turn(view, call)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("runtime", type=Path)
    parser.add_argument("out", type=Path)
    args = parser.parse_args()
    if not __debug__ or args.out.resolve().is_relative_to(PACKAGE):
        parser.error("Use Python without -O and write outside the LifePack.")
    args.out.mkdir(parents=True, exist_ok=False)
    task = load_task(TASK)
    hint = load_hint(TASK, task)
    assert hint.sessions == ("fit",) and "Creek" not in hint.text
    for use_hint in (False, True):
        agent = Probe(load_references(TASK, task)["reference"])
        target = args.out / ("fit-hint" if use_hint else "plain")
        result = run_task(task, load_world(TASK, task), agent, Simulator(task), target,
                          args.runtime, options=RunOptions(memory="full", write_fields=WRITE_FIELDS_HARNESS),
                          hint=hint if use_hint else None, echo=lambda line: None)
        assert result["status"] == "completed" and not result["faults"] and not agent.problems
        assert not agent.left_over(result) and result["hinted"] == use_hint
        turns = [json.loads(line) for line in (target / "conversation.jsonl").read_text().splitlines()]
        shown = [(i, r["session"], r["text"]) for i, r in enumerate(turns) if r["role"] == "hint"]
        assert shown == ([(0, "fit", hint.text)] if use_hint else [])
        assert turns[int(use_hint)]["role"] == "user"
        assert grade(target, load_rubric(TASK))["passed"]
        print(f"Scripted {target.name} passed with full Fit history at Pack. Hint insertions = {len(shown)}")


if __name__ == "__main__":
    main()
