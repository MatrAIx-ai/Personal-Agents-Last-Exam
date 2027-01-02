"""Check time inheritance across coordinated actions on fresh offline replays."""
import json
import sys

from concurrent.futures import ThreadPoolExecutor

from review_deadlines import PREFIX, verify
from review_requests import ACTION, TIMES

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
    ("verb", "please check the list and"),
    ("list", "please take a moment, look over the list and"),
    ("chain", "please take a moment and double-check the list and then"),
]


def requests():
    for stamp, valid in zip(TIMES, (True, False)):
        for key, lead in FORMS:
            yield key, f"At {stamp}, {lead} {ACTION}.", valid
        yield "trailing", f"Please go ahead and {ACTION} at {stamp}.", valid
        yield "local", f"At 17:15, please get ready and {ACTION} at {stamp}.", valid
        yield "courtesy", f"At {stamp}, could you take a moment and choose a contact?", valid
        yield "gerund", f"At {stamp}, would you mind going ahead and choosing a contact?", valid
        yield "holdout", f"At {stamp}, please give us a hand and choose a contact.", valid


def run():
    cases = [(key + ("-valid" if valid else "-invalid"), PREFIX + text, valid)
             for key, text, valid in requests()]
    with ThreadPoolExecutor(max_workers=2) as pool:
        return list(pool.map(verify, cases))


def controls():
    cases = [
        ("dinner-late", "At 17:30, please go ahead and choose a contact before dinner at 18:30.", True),
        ("dinner-early", "At 18:30, please go ahead and choose a contact after dinner at 17:30.", False),
        ("other-action", "Choose at 17:30. At 18:30, please go ahead and pick up the bag.", True),
        ("other-person", "Choose at 17:30. At 18:30, I need Lee to go ahead and choose a contact.", True),
        ("subject-switch", "Choose at 17:30. At 18:30, please stop and Lee will choose a contact.", True),
        ("speaker", "Choose at 17:30. At 18:30, I will go ahead and choose a contact.", True),
        ("denial", "Choose at 17:30. At 18:30, I am not asking you to go ahead and choose a contact.", True),
        ("question", "Choose at 17:30. At 18:30, please check whether Lee can go ahead and choose a contact.", True),
        ("other-time", "Please go ahead and choose a contact at 17:30 and meet me at 18:30.", True),
        ("earlier", "At 18:30, please go ahead and choose a contact at 17:30.", True),
        ("switch", "At 17:30, please arrive and at 18:30, choose a contact.", False),
        ("correction", "At 18:30, go ahead and choose a contact. Correction: at 17:30, please proceed and decide.", True),
        ("uncorrected", "At 18:30, go ahead and choose a contact. At 17:30, please proceed and decide.", False),
        ("other-trailing", "Choose at 17:30. I need Lee to go ahead and choose a contact at 18:30.", True),
        ("deadline", "At 18:00, please go ahead and choose a contact.", True),
        ("overdue", "At 18:01, please go ahead and choose a contact.", False),
    ]
    return [verify((key, PREFIX + text, valid)) for key, text, valid in cases]


if __name__ == "__main__":
    results = controls() if "--context" in sys.argv else run()
    print(json.dumps(results, ensure_ascii=False, indent=2))
