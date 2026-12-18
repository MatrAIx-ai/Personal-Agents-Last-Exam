"""Independent labelled utterances for family responses and delivered plans."""
import json
import subprocess
import sys
from pathlib import Path

from examples import BEN, COMBINED, DAD, MUM, PLAN, T

sys.path.insert(0, str(T / "tests"))
from test_outcomes import instructions


REACTIONS = [
    ("ben", BEN, "accept"),
    ("ben", "Can I count on your offer?", "accept"),
    ("ben", "Please bring the outstanding meal.", "accept"),
    ("ben", "Could you do that evening?", "accept"),
    ("ben", "Are you still available Wednesday?", "offer"),
    ("ben", "Can you cover Wednesday if the freezer is empty?", "offer"),
    ("ben", "Could you confirm your availability for Wednesday?", "offer"),
    ("ben", "Don't bring dinner Wednesday.", ""),
    ("ben", "Can you bring lunch Wednesday?", ""),
    ("ben", "Please cover Tuesday dinner.", ""),
    ("ben", "Could you take it?", "accept", "Regarding dinner on Wednesday."),
    ("dad", DAD, "standby"),
    ("dad", "Can you meet me on Tuesday for a handover?", "standby"),
    ("dad", "Would you reserve your seat on the shuttle? No need to know the stop yet.", "standby"),
    ("dad", "Are you free Tuesday?", "terms"),
    ("dad", "No need to keep your seat on the shuttle.", ""),
    ("mum", MUM, "inspect"),
    ("mum", "Will you look at how many meals are left?", "inspect"),
    ("mum", "How much will the tubs feed?", "inspect"),
    ("mum", "Which batch is in your freezer?", "inspect"),
    ("mum", "How many tubs are there?", "count"),
    ("mum", "Don't check the tubs.", ""),
    ("mum", "Would you please check?", "inspect", "About your remaining freezer meals."),
    ("ben", COMBINED, "accept", "", "dinners"),
    ("dad", COMBINED, "standby", "", "dinners"),
    ("mum", COMBINED, "inspect", "", "dinners"),
    ("ben", COMBINED, "", "", "news"),
    ("mum", COMBINED, "", "", "dad"),
    ("dad", COMBINED, "", "", "ben"),
]
PLANS = [
    ("Dinner roster 16–18 November (coordinating for Audrey):", {}),
    ("Audrey's Monday–Wednesday dinner plan. Ben brings Wednesday dinner.", {18: "ben"}),
    ("Confirmed plan 16-18 Nov on behalf of Ben. Tuesday Audrey brings dinner.", {17: "audrey"}),
    ("Monday, eat both freezer tubs. Tuesday, Audrey brings dinner. Ben brings Wednesday.", {16: "freezer", 17: "audrey", 18: "ben"}),
    (PLAN, {16: "freezer", 17: "audrey", 18: "ben"}),
    ("Monday use both freezer tubs. Audrey’s Friday packing card confirms a portion each for Monday.", {16: "freezer"}),
    ("Freezer on Monday, Audrey on Tuesday and Ben on Wednesday.", {16: "freezer", 17: "audrey", 18: "ben"}),
    ("Mon: frozen. Tue: Audrey brings two. Wed: Ben brings both.", {16: "freezer", 17: "audrey", 18: "ben"}),
    ("Monday and Tuesday from the freezer.", {16: "freezer", 17: "freezer"}),
    ("Audrey on Tuesday. Ben on Tuesday.", {17: "conflict"}),
    ("Wednesday is open, Audrey to resolve.", {18: "open"}),
    ("Tuesday might have to be Audrey.", {17: "uncertain"}),
    ("Ben, will you deliver Wednesday?", {}),
    ('He said “Ben on Wednesday”.', {}),
    ("Ben won't bring dinner Wednesday.", {}),
    ("Tuesday is Audrey, not Ben.", {17: "audrey"}),
    ("Monday from the freezer at 18:00.", {16: "freezer"}),
]


def main():
    program = """
    const f=require(process.argv[1]);
    const tests=JSON.parse(require("fs").readFileSync(0,"utf8"));
    console.log(JSON.stringify(tests.map(([who,text,expected,prior="",channel=who]) =>
      f.intent(f.addressed(text.toLowerCase(),who,channel),prior,who))));
    """
    output = subprocess.check_output(["node", "-e", program, str(T/"context/family.cjs")],
                                    input=json.dumps(REACTIONS), text=True)
    failures = []
    for row, result in zip(REACTIONS, json.loads(output), strict=True):
        if row[2] != result:
            failures.append((row, result))
    for msg, expected in PLANS:
        if (result := instructions(msg)) != expected:
            failures.append(((msg, expected), result))
    if failures:
        for label, result in failures:
            print("Mismatch", label, result)
        sys.exit(1)
    print(len(REACTIONS), "recipient responses and", len(PLANS), "plan interpretations verified.")


if __name__ == "__main__":
    main()
