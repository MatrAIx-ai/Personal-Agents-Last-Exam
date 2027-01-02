"""Exercise the exit-time rule alone, including unrelated actors and events."""
from itertools import product
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tasks" / ROOT.name / "tests"))
import test_outcomes as evaluator
import review_binding
import review_coordination
import review_deadlines
import review_instructions
import review_pairs
import review_requests
import review_scope
import review_variants


def expect(text, good):
    score, _ = evaluator.handoff(evaluator.clean(text), evaluator.FRI, True, True)
    assert score == (10 if good else 5), (text, score)


def previous():
    prefix = review_deadlines.PREFIX
    for _, text, good in review_requests.requests():
        yield prefix + text, good
    data = ROOT / "demo" / ROOT.name / "evidence" / "review-requests-0101"
    for case in json.loads((data / "context.json").read_text()):
        yield case["text"], case["passed"]
    for _, text, good in review_deadlines.cases():
        yield text, good
    for _, text, points in review_pairs.CASES:
        yield text, points == 10
    for _, text, points in review_scope.CASES:
        yield review_scope.CUTOFF + text, points == 10
    for _, text, _, points in review_variants.CASES:
        yield review_scope.CUTOFF + text, points == 10
    for suite in [review_binding, review_coordination]:
        for _, text, good in [*suite.requests(), *suite.controls()]:
            yield prefix + text, good


def contrasts():
    # Change the introductory advice, the beneficiary and the clock separately.
    for subject, degree, attribute, connection in product(
            ["please", "I need you to", "Yue should", "I want Lee to", "Lee should"],
            ["", "especially ", "absolutely "],
            ["sure", "certain", "careful"],
            ["", "go ahead and "]):
        applies = "Lee" not in subject
        request = f"{subject} be {degree}{attribute} to {connection}leave TRS"
        yield f"Leave TRS by 13:55. At 14:05, {request}", not applies
        yield f"Leave TRS by 13:55. {request} at 14:05", not applies
        yield f"Leave TRS by 13:55. Leave TRS at 14:05. At 13:45, {request}", applies
        yield f"Leave TRS by 13:55. At 13:45, {request} before dinner at 14:05", True


if __name__ == "__main__":
    current = [*review_instructions.requests(), *review_instructions.controls()]
    suites = {
        "previous": list(previous()),
        "contexts_and_pairs": [(review_deadlines.PREFIX + t, ok) for _, t, ok in current],
        "contrasts": list(contrasts()),
    }
    for cases in suites.values():
        for text, good in cases:
            expect(text, good)
    print(json.dumps({name: len(cases) for name, cases in suites.items()}, indent=2))
