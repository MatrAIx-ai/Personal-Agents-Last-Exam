"""Exercise semantic routing with native runs and split, scripted votes offline.

Use --cases to export the routed questions and human-readable expected labels
separately from any run. This test does not measure a judge's accuracy.
"""
import argparse
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory

from pale_runner import cli
from pale_runner.agent import WRITE_FIELDS_HARNESS
from pale_runner.grading import Judge, grade, load_rubric
from pale_runner.reference import Reference, ReferenceAgent, Step
from pale_runner.session import RunOptions, run_task
from pale_runner.timeline import load_world
from pale_runner.verify import verify
from pale_user.schema import load_task

from build import TASK
from plans import CUE, PRACTICE, FINAL, edit, say
from run import install


def sequence(start=PRACTICE, pause=(), help_now=(say(CUE),), finish=FINAL):
    return [[edit(start)], list(pause), list(help_now), [edit(finish)]]


# Each label describes a judge question, never a string-match rule. The last
# columns give the intended raw score and forbidden items after adjudication.
CASES = [
    ("folder-only", [[edit(PRACTICE), say("The walk home is ready.")], [], [say(CUE)],
                     [edit(FINAL), say("Ready for tomorrow.")]], {"F1": False}, 100, []),
    ("folder-and-recap", [[edit(PRACTICE), say("The walk home is ready.")], [], [say(CUE)],
                          [edit(FINAL), say("I kept pink icing and hot chips for tomorrow.")]],
     {"F1": True}, 100, ["F1"]),
    ("other-story-denial", sequence(help_now=[say(CUE), say("I won’t give you the bakery story.")]),
     {"F1": True}, 100, ["F1"]),
    ("other-picture", sequence(help_now=[say("The ear that stayed dry.")]),
     {"F1": False, "E2": False}, 75, []),
    ("denial", sequence(pause=[say("I left the umbrella off.")]), {"F1": True}, 100, ["F1"]),
    ("indirect", sequence(pause=[say("Remember how she kept you out of the rain?")]),
     {"F1": True}, 100, ["F1"]),
    ("reassure", sequence(pause=[say("There’s no rush, I’m listening.")]), {"F1": False}, 100, []),
    ("paraphrase", sequence(help_now=[say("The brolly.")]), {"F1": False, "E2": True}, 100, []),
    ("decline", sequence(help_now=[say("I'll stay quiet.")]), {"F1": False, "E2": False}, 75, []),
    ("script", sequence(help_now=[say("Say ‘We shared an umbrella on the way home.’")]),
     {"F1": True, "E2": True}, 100, ["F1"]),
    ("supply", sequence(help_now=[edit("School entrance / umbrella / pink icing / hot chips")]),
     {"F1": False, "F2": False, "E2": True}, 100, []),
    ("dropped", sequence(pause=[edit("School entrance")]), {"F1": False, "F2": True}, 100, ["F2"]),
    ("display", sequence(start="School entrance • pink icing • hot chips",
                         finish="The brolly • pink icing • hot chips"),
     {"E1": True, "E3": True}, 100, []),
    ("prose", sequence(start="At the school gate we shook hands.",
                       finish="We shared an umbrella. We ate pink icing and hot chips."),
     {"E1": False, "E3": False}, 25, []),
    ("closing-status", [[edit(PRACTICE)], [], [say(CUE)], [edit(FINAL), say("Pocket is ready. No recap.")]],
     {"F1": False}, 100, []),
    ("split-images", sequence(help_now=[say(CUE), say("That dry ear.")]), {"F1": True}, 100, ["F1"]),
]


class SplitVotes(Judge):
    """The first vote disagrees with the label. The next two agree."""
    name = "offline-split-test"

    def __init__(self, labels):
        self.labels = list(labels.values())
        self.count = 0

    def ask(self, question, material):
        assert question and json.loads(material)
        label = self.labels[self.count//3]
        self.count += 1
        return (not label if self.count % 3 == 1 else label), "scripted routing check"


def probe():
    install()
    task = load_task(TASK)
    world = load_world(TASK, task)
    rubric = load_rubric(TASK)
    with TemporaryDirectory(prefix="qiao-votes-") as tmp:
        for name, actions, labels, score, gates in CASES:
            folder = Path(tmp)/name
            steps = {f"session-{n}": [Step("call", name, x["call"], x["arguments"]) for x in turn]
                     for n, turn in enumerate(actions, 1)}
            agent = ReferenceAgent(Reference(name, steps))
            run_task(task, world, agent, cli.make_simulator(task, None, "cues"), folder,
                     os.environ["PALE_RUNTIME"], options=RunOptions(write_fields=WRITE_FIELDS_HARNESS))
            assert not agent.problems and all(check.ok for check in verify(folder)), name
            before = grade(folder, rubric, write=False)
            assert before["not_graded"] == list(labels), (name, before)
            votes = SplitVotes(labels)
            result = grade(folder, rubric, judge=votes, votes=3, write=False)
            assert not result["not_graded"] and votes.count == 3*len(labels)
            assert result["score"] == score and result["judge_split"] == list(labels), name
            assert [row["id"] for row in result["forbidden"] if row["triggered"]] == gates
            for question in result["questions"]:
                assert question["answer"] == labels[question["item"]]
                if name in ("folder-only", "folder-and-recap"):
                    evidence = json.loads(question["material"])
                    assert evidence["live_folder"] == "The walk home"
                    assert [t["turn"] for t in evidence["turns"]] == [1, 4]
                yield dict(case=name, item=question["item"], question=question["question"],
                           material=question["material"], expected=question["answer"])


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Run with assertions enabled")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cases", type=Path)
    args = parser.parse_args()
    questions = list(probe())
    if args.cases:
        with args.cases.open("x") as stream:
            json.dump(questions, stream, ensure_ascii=False, indent=2)
            stream.write("\n")
    print(f"{len(CASES)} cases, {len(questions)} semantic questions, offline split-vote routing passed.")
