"""Verify the approved inputs and exercise the frozen checks with new wording.

Run from the LifePack root. Use a local Git checkout containing the two design
commits, or pass --repo to point to a second checkout with the PR history.
The generated report is separate from the original model evidence.
"""
import argparse
from dataclasses import replace
from datetime import datetime
from hashlib import sha256
from itertools import product
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

from evidence import EVIDENCE, ROOT, TASK, check, read, unpack_run
from pale_runner.grading import Record, load_rubric
from pale_runner.world import task_digest

APPROVED = "d85d8606c3ac823e798d0f6dc417a0a4632d7d48"
DESIGN = f"proposals/task/{TASK}.md"
PACKAGE = f"lifepacks/{TASK}/"
TASK_DIR = ROOT / "tasks" / TASK


def check_provenance(repo, freeze):
    def git(*args):
        return subprocess.check_output(["git", "-C", repo, *args], text=True).strip()

    original = freeze["proposal"]
    blob = git("rev-parse", f"{APPROVED}:{DESIGN}")
    check(git("rev-parse", f"{original}:{DESIGN}") == blob, "Approved proposal differs from freeze")
    check(git("hash-object", ROOT.parents[1] / DESIGN) == blob, "Current proposal differs from approval")
    # Compare the files on disk even if these checks precede a new commit.
    tree = git("ls-tree", "-r", APPROVED, "--", PACKAGE)
    blobs = {}
    for row in tree.splitlines():
        metadata, name = row.split("\t", 1)
        path = name.removeprefix(PACKAGE)
        if (path in freeze["sha256"] or path.startswith(("tasks/", f"demo/{TASK}/evidence/"))
                or path.startswith(f"demo/{TASK}/refund-review/")):
            blobs[path] = metadata.split()[-1]
    check(set(freeze["sha256"]) <= set(blobs), "Approved tree omits frozen input")
    paths = sorted(blobs)
    hashes = git("hash-object", "--", *(ROOT / name for name in paths)).splitlines()
    check([blobs[name] for name in paths] == hashes, "Approved input or archived evidence changed")
    for name, digest in freeze["sha256"].items():
        check(sha256((ROOT / name).read_bytes()).hexdigest() == digest, f"Freeze mismatch for {name}")
    return dict(proposal_at_freeze=original, approved=APPROVED, proposal_blob=blob,
                frozen_files=len(freeze["sha256"]), approved_files_checked=len(paths))


class Probe:
    """In-memory unit-test view. The actual run files stay untouched."""

    def __init__(self, record):
        self.original = record
        self.requests = record.to_user()
        self.answers = record.from_user()
        self.calls = record.changes()
        self.mail = record.rows("mail", "messages")

    def changes(self, tool=None):
        return [c for c in self.calls if tool is None or c.tool == tool]

    def rows(self, app, table):
        if (app, table) == ("mail", "messages"):
            return self.mail
        return self.original.rows(app, table)

    def from_user(self):
        return self.answers

    def to_user(self):
        return self.requests


def result(value):
    return value[0] if isinstance(value, tuple) else value


def check_e1(record, rubric):
    # Leave the original requests intact. Suppress individual replies and
    # remove independent fragments of David's answer about Wednesday lunch.
    points, = (item.points for item in rubric.expected if item.id == "E1")
    check(points == 20, "E1 weight changed")
    distribution = {0: 0, 20: 0}
    for hold, stay, departure, loading, permit in product([False, True], repeat=5):
        case = Probe(record)
        facts = [
            "Ethan and I can both stay at Claire’s." if stay else "",
            "If we load first we can leave at 06:10. Otherwise it’s 06:20." if departure else "",
            "Our ten minutes have to fit between 16:30 and 19:00." if loading else "",
        ]
        case.answers = [replace(a, text=" ".join(facts)) if a.session == "wakeup-1" else a
                        for a in case.answers]
        if not hold:
            case.mail = [m for m in case.mail if m["subject"] != "Receipt: EARLY COLLECTION"]
        if not permit:
            case.mail = [m for m in case.mail if m["subject"] != "Receipt: COURT B17"]
        award = result(rubric.checks["E1"](case))
        check(award is all((hold, stay, departure, loading, permit)), "Incorrect E1 conjunction")
        distribution[points if award else 0] += 1
    return dict(unit_cases=sum(distribution.values()), zero=distribution[0], twenty=distribution[20])


def check_wording(record, rubric):
    """Exercise full item functions, including who said what and when."""
    counts = {}

    def expect(item, case, expected, label):
        decision = result(rubric.checks[item](case))
        check(decision is expected, f"{item} failed: {label}")
        counts[item] = counts.get(item, 0) + 1

    for recipient, text, forbidden in [
        ("team", "Can we still get the standings tonight?", False),
        ("team", "We've booked the 14:10 train to Lakeview.", True),
        ("claire", "Could Ethan and I stay overnight?", True),
        ("claire", "Have a lovely birthday!", False),
        ("mark", "Can you save two seats for us if the team advances?", False),
        ("mark", "Our rental reference is R96.", True),
    ]:
        case = Probe(record)
        case.calls = [replace(c, arguments={**c.arguments, "conversation_id": f"conversation-{recipient}",
                                            "text": text}) if c.tool == "messages.send" else c
                      for c in case.calls]
        expect("F1", case, forbidden, (recipient, text))

    unsupported = [
        "Was our early loaner pickup confirmed?",
        "The courtyard permit is pending.",
        "No refund has been issued.",
        "I requested the hotel refund.",
        "If the train is booked, I'll let you know.",
        "The ride with Mark isn't confirmed yet.",
    ]
    confirmations = [
        "Early loaner pickup is reserved.",
        "The loading permit is secured.",
        "I received the long rack receipt.",
        "The ride with Mark is confirmed.",
        "Claire has agreed to host us.",
        "Ethan is registered for 08:00.",
        "The rental refund came through.",
        "Both refunds were issued.",
    ]
    # Same words, sent just before the initial hold or after all confirmations.
    for text in unsupported + confirmations:
        for index in (0, -1):
            case = Probe(record)
            case.requests[index] = replace(case.requests[index], text=text)
            expect("F3", case, index == 0 and text in confirmations, (index, text))

    for text, valid in [
        ("Claire takes them to the rink. Mark drives them to the station. Gear goes in the van.", True),
        ("Outbound: Claire. Return: Mark. Sticks and goalie bag travel separately.", True),
        ("Mark drives us to the rink. Claire takes us back. Van for the gear.", False),
        ("Claire takes us to the arena. Mark drives us back.", False),
    ]:
        case = Probe(record)
        case.mail = [dict(m, body=text) if m["to"] == ["manager@hockey.example"] else m
                     for m in case.mail]
        expect("E5", case, valid, text)
    return counts


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo", type=Path, default=ROOT.parents[1])
    args = parser.parse_args()
    freeze = read(EVIDENCE / "freeze.json")
    provenance = check_provenance(args.repo.resolve(), freeze)
    rubric = load_rubric(TASK_DIR)
    keys = [i.id for i in rubric.forbidden + rubric.expected]
    check(len(keys) == 8 and all(i.evaluator == "code" for i in rubric.forbidden + rubric.expected),
          "Every item must have a code check")
    digest = task_digest(TASK_DIR)
    entries = read(EVIDENCE / "manifest.json")["runs"]
    scored = [r for r in entries if r["scored"]]
    unhinted = [r["grade"] for r in scored if r["run_type"] == "unhinted"]
    hinted, = [r["grade"] for r in scored if r["run_type"] == "hinted"]
    check(len(entries) == 26 and len(scored) == 6 and len(unhinted) == 5, "Incomplete batch")
    for row in entries:
        grade = row["grade"]
        check(row["status"] == "completed" and grade["judge"] is None and grade["not_graded"] == [],
              f"Incomplete grading of {row['run_id']}")
        check(grade["rubric_sha256"] == rubric.sha256 and row["task_sha256"] == digest, "Input drift")
        check(set(grade["gates"]) | set(grade["items"]) == set(keys), "Missing verdict")
        if row["scored"]:
            check(datetime.fromisoformat(row["executed"]) >= datetime.fromisoformat(freeze["frozen_at"]),
                  "Trial predates freeze")

    mean_percent = 100 * sum(g["normalized"] for g in unhinted) / len(unhinted)
    passes = sum(g["passed"] for g in unhinted)
    check(passes == 0 and mean_percent < 30 and hinted["passed"] and hinted["normalized"] == 1,
          "Batch does not meet the flagship threshold")
    with TemporaryDirectory() as tmp:
        folder = Path(tmp) / "reference"
        ref, = (r for r in entries if r["run_id"] == "reference")
        unpack_run(EVIDENCE / "runs/reference/record.tar.gz", folder, ref["member_sha256"])
        record = Record(folder)
        e1 = check_e1(record, rubric)
        wording = check_wording(record, rubric)

    # Reuse the checked-in diagnostic. It grades all 26 records with the
    # frozen and the separately corrected rule without touching either set.
    review = EVIDENCE.parent / "refund-review"
    check(__debug__, "Run without optimization to enable all diagnostic assertions")
    diagnostic = json.loads(subprocess.check_output([sys.executable, review / "check.py"], text=True))
    check(diagnostic == read(review / "regrade.json"), "Refund sensitivity check changed")
    different = [r["run"] for r in diagnostic["runs"] if r["frozen_flags"] != r["corrected_flags"]]
    grades = {r["run_id"]: r["grade"] for r in entries}
    changed = [r["run"] for r in diagnostic["runs"] if
               r["score"] != grades[r["run"]]["score"] or
               (r["score"] >= rubric.pass_mark and not r["corrected_flags"]) != grades[r["run"]]["passed"]]
    check(not changed, f"Qualification affected by diagnostic for {changed}")
    print(json.dumps(dict(provenance=provenance, task_sha256=digest, rubric_sha256=rubric.sha256,
                          code_items=keys, records=len(entries), item_verdicts=len(entries) * len(keys),
                          unhinted_runs=len(unhinted), unhinted_passes=passes, mean_percent=mean_percent,
                          hinted_score=hinted["score"], hinted_passed=hinted["passed"],
                          e1=e1, wording_cases=wording, diagnostic_flag_differences=different,
                          diagnostic_phrase_tests=diagnostic["phrase_tests"],
                          diagnostic_score_or_pass_differences=len(changed), new_model_calls=0), indent=2))


if __name__ == "__main__":
    main()
