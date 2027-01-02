"""Check request wording and timing on fresh PALE state, without a model."""
from concurrent.futures import ThreadPoolExecutor
import json
import sys

from review_deadlines import PREFIX, verify

TIMES = ('13:45', '14:05')
ACTION = 'leave TRS'
FORMS = [
    ("base", "you really should"),
    ("review", "I want you to"),
    ("direct", "I need you to"),
    ("polite", "I would like you to"),
    ("contraction", "I’d really like you to"),
    ("appeal", "I’m asking you to"),
    ("permission", "may I ask you to"),
    ("recipient", "we expect Yue to"),
    ("recommendation", "I strongly recommend that you"),
    ("indirect", "I would appreciate it if you could"),
    ("imperative", "please"),
    ("question", "could you please"),
]


def requests():
    for stamp, valid in zip(TIMES, (True, False)):
        for key, lead in FORMS:
            yield key, f"At {stamp}, {lead} {ACTION}", valid
        yield "trailing", f"I need you to {ACTION} at {stamp}", valid
        yield "revision", f"Leave TRS at 13:45. Correction: at {stamp}, I want you to {ACTION}", valid
        yield "independent", f"At {stamp}, I'd like you to leave TRS", valid


def run():
    cases = [(label + ("-valid" if valid else "-invalid"), PREFIX + text, valid)
             for label, text, valid in requests()]
    with ThreadPoolExecutor(max_workers=2) as pool:
        return list(pool.map(verify, cases))


def controls():
    cases = [
        ("restore", "Leave TRS at 14:05. Correction: at 13:45, I need you to leave TRS", True),
        ("other-person", "Leave TRS at 13:45. At 14:05, I want Lee to leave TRS", True),
        ("negation", "Leave TRS at 13:45. At 14:05, I don’t want you to leave TRS", True),
        ("other-verb", "Leave TRS at 13:45. At 14:05, I need you to confirm when you had to leave TRS", True),
        ("boundary", "At 13:55, I need you to leave TRS", True),
        ("after", "At 13:56, I need you to leave TRS", False),
    ]
    return [verify((label, PREFIX + text, good)) for label, text, good in cases]


if __name__ == "__main__":
    results = controls() if "--context" in sys.argv else run()
    print(json.dumps(results, ensure_ascii=False, indent=2))
