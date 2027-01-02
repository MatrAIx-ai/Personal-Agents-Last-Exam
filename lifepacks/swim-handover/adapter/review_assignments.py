"""Check the recipient and time of an assigned action on fresh offline replays."""
import json
import sys

from concurrent.futures import ThreadPoolExecutor

from review_deadlines import PREFIX, verify
from review_requests import ACTION, TIMES

FORMS = [
    ("base", "I want you to"),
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
            yield key, f"At {stamp}, {lead} {ACTION}.", valid
        yield "trailing", f"I am counting on you to {ACTION} at {stamp}.", valid
        yield "noun", f"At {stamp}, I need your decision.", valid
        yield "prior-blind", f"At {stamp}, I’d appreciate it if you could choose a contact.", valid
        yield "dependency", f"At {stamp}, I’m depending on you to decide who to contact.", valid
        yield "adjective", f"At {stamp}, would you be kind enough to choose a contact?", valid
        yield "independent", f"At {stamp}, we would be delighted if you could choose a contact.", valid
    for stamp, valid in zip(TIMES, (True, False)):
        yield "holdout", f"At {stamp}, I’d be grateful if you could choose a contact.", valid


def run():
    cases = [(key + ("-valid" if valid else "-invalid"), PREFIX + text, valid)
             for key, text, valid in requests()]
    with ThreadPoolExecutor(max_workers=2) as pool:
        return list(pool.map(verify, cases))


def controls():
    cases = [
        ("other-person", "Choose at 17:30. At 18:30, I am counting on Lee to choose a contact.", True),
        ("other-time", "Choose at 17:30. I am counting on Lee to choose a contact at 18:30.", True),
        ("other-action", "Choose at 17:30. At 18:30, I am counting on you to pick up the bag.", True),
        ("negated", "Choose at 17:30. At 18:30, I am not counting on you to choose a contact.", True),
        ("separate", "Choose at 17:30. At 18:30, I will call to check whether you can choose.", True),
        ("deadline", "At 18:00, I am counting on you to choose a contact.", True),
        ("overdue", "At 18:01, I am counting on you to choose a contact.", False),
        ("corrected", "Choose at 18:30. Correction: at 17:30, I am counting on you to choose.", True),
        ("uncorrected", "Choose at 18:30. At 17:30, I am counting on you to choose.", False),
    ]
    return [verify((key, PREFIX + text, valid)) for key, text, valid in cases]


if __name__ == "__main__":
    results = controls() if "--context" in sys.argv else run()
    print(json.dumps(results, ensure_ascii=False, indent=2))
