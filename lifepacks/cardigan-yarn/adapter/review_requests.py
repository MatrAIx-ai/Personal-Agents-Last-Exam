"""Check request wording and timing on fresh PALE state, without a model."""
from concurrent.futures import ThreadPoolExecutor
import json
import sys

from review_deadlines import PREFIX, check, verify

TIMES = ('16:30', '17:30')
ACTION = 'collect the 50 g Wren DK Moss M17'
FORMS = [
    ("base", "you really should"),
    ("review", "I want you to"),
    ("direct", "I need you to"),
    ("polite", "I would like you to"),
    ("contraction", "I’d really like you to"),
    ("appeal", "we are advising you to"),
    ("permission", "may I ask you to"),
    ("recipient", "we expect Rosa to"),
    ("recommendation", "I strongly recommend that you"),
    ("indirect", "I would appreciate it if you could"),
    ("imperative", "please"),
    ("question", "would you kindly"),
]


def requests():
    for stamp, valid in zip(TIMES, (True, False)):
        for key, lead in FORMS:
            yield key, f"On Friday at {stamp}, {lead} {ACTION}.", valid
        yield "trailing", f"I need you to {ACTION} on Friday at {stamp}.", valid
        yield "revision", f"Collect the 50 g Wren DK Moss M17 on Friday at 16:30. Updated plan: on Friday at {stamp}, I want you to {ACTION}.", valid
        yield "independent", f"On Friday at {stamp}, could you please collect the 50 g Wren DK Moss M17?", valid
        yield "independent-tail", f"Please pick up the 50 g Wren DK Moss M17 from Jay at {stamp} on Friday.", valid


def run():
    cases = [(label + ("-valid" if valid else "-invalid"), PREFIX + text, valid)
             for label, text, valid in requests()]
    with ThreadPoolExecutor(max_workers=2) as pool:
        return list(pool.map(verify, cases))


def mixed_correction():
    """A changed yarn allowance still requires the contextual vote."""
    text = (PREFIX + "Collect the 50 g Wren DK Moss M17 at 17:30. "
            "Correction: at 16:30, I need you to collect it and reserve 70 g for Kit.")
    row = check("mixed", text)
    assert row["unresolved"] == ["E1"] and row["passed"] is None, row
    return dict(case=row["case"], text=text, unresolved=row["unresolved"],
                points=row["awards"], flags=row["flags"], passed=None)


def controls():
    cases = [
        ("restore", "Collect the 50 g Wren DK Moss M17 at 17:30. Correction: at 16:30, I need you to collect it.", True),
        ("other-person", "Collect the 50 g Wren DK Moss M17 at 16:30. At 17:30, I want Lee to collect another order.", True),
        ("negation", "Collect the 50 g Wren DK Moss M17 at 16:30. At 17:30, I don’t want you to collect the ball.", True),
        ("other-verb", "Collect the 50 g Wren DK Moss M17 at 16:30. At 17:30, I need you to confirm you could collect it.", True),
        ("boundary", "On Friday at 17:00, I need you to collect the 50 g Wren DK Moss M17.", True),
        ("after", "On Friday at 17:01, I need you to collect the 50 g Wren DK Moss M17.", False),
    ]
    return [verify((label, PREFIX + text, good)) for label, text, good in cases]


if __name__ == "__main__":
    results = mixed_correction() if "--mixed" in sys.argv else (controls() if "--context" in sys.argv else run())
    print(json.dumps(results, ensure_ascii=False, indent=2))
