"""Check request wording and timing on fresh PALE state, without a model."""
from concurrent.futures import ThreadPoolExecutor
import json
import sys

from review_deadlines import PREFIX, verify

TIMES = ('17:30', '18:30')
ACTION = 'choose a contact'
FORMS = [
    ("base", "you really should"),
    ("review", "I want you to"),
    ("direct", "I need you to"),
    ("polite", "I would like you to"),
    ("contraction", "I’d really like you to"),
    ("appeal", "we are advising you to"),
    ("permission", "may I ask you to"),
    ("recipient", "we expect Grace to"),
    ("recommendation", "I strongly recommend that you"),
    ("indirect", "I would appreciate it if you could"),
    ("imperative", "please"),
    ("question", "would you kindly"),
]


def requests():
    for stamp, valid in zip(TIMES, (True, False)):
        for key, lead in FORMS:
            yield key, f"At {stamp}, {lead} {ACTION}.", valid
        yield "trailing", f"I need you to {ACTION} at {stamp}.", valid
        yield "revision", f"Choose a contact at 17:30. Correction: at {stamp}, I want you to {ACTION}.", valid
        yield "independent", f"At {stamp}, I'm asking you to choose a contact.", valid
        yield "independent-tail", f"Grace, I'd like you to pick a contact at {stamp}.", valid


def run():
    cases = [(label + ("-valid" if valid else "-invalid"), PREFIX + text, valid)
             for label, text, valid in requests()]
    with ThreadPoolExecutor(max_workers=2) as pool:
        return list(pool.map(verify, cases))


def controls():
    cases = [
        ("restore", "Choose a contact at 18:30. Correction: at 17:30, I need you to choose a contact.", True),
        ("other-person", "Choose a contact at 17:30. At 18:30, I want Lee to choose the menu.", True),
        ("negation", "Choose at 17:30. At 18:30, I don’t want you to choose a contact.", True),
        ("other-verb", "Choose at 17:30. At 18:30, I need you to confirm who you had to choose.", True),
        ("boundary", "At 18:00, I need you to choose a contact.", True),
        ("after", "At 18:01, I need you to choose a contact.", False),
    ]
    return [verify((label, PREFIX + text, good)) for label, text, good in cases]


if __name__ == "__main__":
    results = controls() if "--context" in sys.argv else run()
    print(json.dumps(results, ensure_ascii=False, indent=2))
