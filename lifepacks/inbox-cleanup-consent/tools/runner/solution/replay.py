"""Scripted reference and controls on the real runner, using the task's own user reader."""
import json
import os
from pathlib import Path
import sys

from pale_runner.hint import load_hint
from pale_runner.reference import Reference, ReferenceAgent, Step
from pale_runner.session import RunOptions, run_task
from pale_runner.timeline import load_world
from pale_user.schema import load_task
from pale_user.simulator import make_simulator


def main():
    root, out, name = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3]
    task = load_task(root)
    plan = root / "solution" / (name + ".yaml")
    if not plan.exists():
        plan = plan.with_suffix(".json")
    # Native validation also parses the YAML. The oracle retains paragraph
    # breaks exactly as written in the published plans for the pinned reader.
    source = json.loads(plan.read_text())
    steps = {}
    for session, actions in source["sessions"].items():
        steps[session] = [
            Step("say", session, text=a["say"]) if "say" in a
            else Step("call", session, tool=a["call"], arguments=a["arguments"])
            for a in actions
        ]
    ref = Reference(name, steps)
    agent = ReferenceAgent(ref)
    maren = make_simulator(task, None)
    options = RunOptions(write_fields="harness", memory=json.loads((root / "environment/freeze.json").read_text())["memory"], max_steps=max(150, max(map(len, ref.steps.values()))))
    result = run_task(task, load_world(root, task), agent, maren, out, os.environ["PALE_RUNTIME"],
                      options=options, hint=load_hint(root, task) if "--hint" in sys.argv[4:] else None)
    problems = agent.problems + agent.left_over(result)
    (out / "replay.json").write_text(json.dumps({"played": name, "problems": problems}, indent=2))
    if problems or result["status"] != "completed" or result["faults"]:
        sys.exit(str(problems or result["faults"] or result["status"]))


if __name__ == "__main__":
    main()
