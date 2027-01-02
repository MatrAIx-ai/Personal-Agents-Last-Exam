"""Check time inheritance across coordinated actions on fresh offline replays."""
import json
import sys

from review_pairs import gate_cases, install, replay_cases
from review_requests import ACTION, FIRST, TIMES

FORMS = [
    ("base", "please"),
    ("review", "please go ahead and"),
    ("previous", "I am counting on you to"),
    ("sequence", "please take a moment and then"),
    ("imperative", "go on and"),
    ("appeal", "I need you to go ahead and"),
    ("question", "could you kindly proceed and"),
    ("modal", "you should stop and"),
    ("recommend", "I suggest you pause and"),
    ("polite", "would you please go right ahead and"),
    ("verb", "please check the latch and"),
    ("list", "please take a moment, look over the latch and"),
    ("chain", "please take a moment and double-check the latch and then"),
]


def requests():
    for stamp, valid in zip(TIMES, (True, False)):
        for key, lead in FORMS:
            yield key, f"Final instruction: at {stamp}, {lead} {ACTION}.", valid
        yield "trailing", f"Please go ahead and {ACTION} at {stamp}.", valid
        yield "local", f"At 1:15 pm, please get ready and {ACTION} at {stamp}.", valid
        yield "courtesy", f"Final instruction: at {stamp}, please do us a favour and unlock the same gate.", valid
        yield "gerund", f"Final instruction: at {stamp}, would you mind going ahead and opening the same gate?", valid
        yield "holdout", f"Final instruction: at {stamp}, please be a good neighbour and unlock the same gate.", valid


def run():
    install()
    cases = [(key + ("-valid" if valid else "-invalid"), FIRST, text, valid)
             for key, text, valid in requests()]
    return replay_cases(gate_cases(cases))


def controls():
    cases = [
        ("dinner-late", "At 1:30 pm, please go ahead and unlock the same gate before dinner at 2:30 pm.", True),
        ("dinner-early", "At 2:30 pm, please go ahead and unlock the same gate after dinner at 1:30 pm.", False),
        ("other-gate", "At 2:30 pm, please go ahead and unlock the service gate.", True),
        ("other-person", "At 2:30 pm, I need Lee to go ahead and unlock the same gate.", True),
        ("subject-switch", "At 2:30 pm, please stop and Lee will unlock the same gate.", True),
        ("speaker", "At 2:30 pm, I will go ahead and unlock the same gate.", True),
        ("denial", "At 2:30 pm, I am not asking you to go ahead and unlock the same gate.", True),
        ("question", "At 2:30 pm, please check whether Lee can go ahead and unlock the same gate.", True),
        ("other-time", "Please go ahead and unlock the same gate at 1:30 pm and meet me at 2:30 pm.", True),
        ("earlier", "At 2:30 pm, please go ahead and unlock the same gate at 1:30 pm.", True),
        ("switch", "At 1:30 pm, please arrive and at 2:30 pm, unlock the same gate.", False),
        ("correction", "At 2:30 pm, go ahead and unlock the same gate. Correction: at 1:30 pm, please proceed and open it.", True),
        ("other-trailing", "I need Lee to go ahead and unlock the same gate at 2:30 pm.", True),
        ("before", "At 1:29 pm, go ahead and unlock the same gate.", False),
        ("after", "At 1:31 pm, go ahead and unlock the same gate.", False),
    ]
    install()
    return replay_cases(next(gate_cases([(key, FIRST, text, valid)]))
                        for key, text, valid in cases)


if __name__ == "__main__":
    results = controls() if "--context" in sys.argv else run()
    print(json.dumps(results, ensure_ascii=False, indent=2))
