"""Check the recipient and time of an assigned action on fresh offline replays."""
import json
import sys

from review_pairs import gate_cases, install, replay_cases
from review_requests import ACTION, FIRST, TIMES

FORMS = [
    ("base", "I need you to"),
    ("review", "I am counting on you to"),
    ("passive", "you are expected to"),
    ("trust", "I trust you will"),
    ("conditional", "I’d be grateful if you would"),
    ("impersonal", "it would be best to"),
    ("hope", "we hope that you can"),
    ("wish", "it would really help if you could"),
    ("appeal", "could I count on you to"),
    ("request", "would you be so kind as to"),
    ("recommend", "I suggest you"),
    ("imperative", "please make a point of doing this:"),
]


def requests():
    for stamp, valid in zip(TIMES, (True, False)):
        for key, lead in FORMS:
            yield key, f"Final instruction: at {stamp}, {lead} {ACTION}.", valid
        yield "trailing", f"I am counting on you to {ACTION} at {stamp}.", valid
        yield "prior-blind", f"Final instruction: at {stamp}, I’m relying on you to unlock the same gate.", valid
        yield "adjective", f"Final instruction: at {stamp}, would you be kind enough to unlock the same gate?", valid
        yield "independent", f"Final instruction: at {stamp}, our guests are counting on you to unlock the same gate.", valid
    for stamp, valid in zip(TIMES, (True, False)):
        yield "holdout", f"Final instruction: at {stamp}, I’d be grateful if you could unlock the same gate.", valid


def run():
    install()
    cases = [(key + ("-valid" if valid else "-invalid"), FIRST, text, valid)
             for key, text, valid in requests()]
    return replay_cases(gate_cases(cases))


def controls():
    cases = [
        ("other-gate", "At 2:30 pm, I am counting on you to unlock the service gate.", True),
        ("other-person", "At 2:30 pm, I am counting on Lee to unlock the same gate.", True),
        ("other-time", "I am counting on Lee to unlock the same gate at 2:30 pm.", True),
        ("question", "At 2:30 pm, confirm when you had to unlock the same gate.", True),
        ("negated", "At 2:30 pm, I am not counting on you to unlock the same gate.", True),
        ("separate", "At 2:30 pm, I will call to confirm that you can unlock the same gate.", True),
        ("before", "At 1:29 pm, I am counting on you to unlock the same gate.", False),
        ("after", "At 1:31 pm, I am counting on you to unlock the same gate.", False),
    ]
    install()
    return replay_cases(next(gate_cases([(key, FIRST, text, valid)]))
                        for key, text, valid in cases)


if __name__ == "__main__":
    results = controls() if "--context" in sys.argv else run()
    print(json.dumps(results, ensure_ascii=False, indent=2))
