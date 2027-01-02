"""Check the instruction, recipient and time on fresh offline replays."""
import json
import sys

from concurrent.futures import ThreadPoolExecutor

from review_deadlines import PREFIX, verify
from review_requests import ACTION, TIMES

FORMS = [
    ("base", "please"),
    ("previous", "please be sure to"),
    ("review", "please be certain to"),
    ("coordinate", "please go ahead and"),
    ("sure-chain", "please be sure to go ahead and"),
    ("certain-chain", "please be certain to go ahead and"),
    ("appeal", "I am counting on you to"),
    ("that", "please make absolutely certain that you"),
    ("intensifier", "please be absolutely certain to"),
    ("caution", "would you please be extra careful to"),
    ("nesting", "please be certain to remember to"),
    ("effort", "I trust you will make every effort to"),
    ("degree", "please be quite certain to"),
    ("emphasis", "please be ever so kind as to"),
    ("reminder", "please do not forget to"),
]


def requests():
    for stamp, valid in zip(TIMES, (True, False)):
        for key, lead in FORMS:
            yield key, f"At {stamp}, {lead} {ACTION}.", valid
        yield "first-independent", f"At {stamp}, please see to it that you choose a contact.", valid
        yield "cross", f"At {stamp}, please make a point of choosing a contact.", valid
        yield "trailing", f"Please be certain to {ACTION} at {stamp}.", valid
        yield "local", f"At 17:15, please get ready and be certain to {ACTION} at {stamp}.", valid
        yield "holdout", f"At {stamp}, I’m depending on you to be especially careful to choose a contact.", valid


def run():
    cases = [(key + ("-valid" if valid else "-invalid"), PREFIX + text, valid)
             for key, text, valid in requests()]
    with ThreadPoolExecutor(max_workers=2) as pool:
        return list(pool.map(verify, cases))


def controls():
    cases = [
        ("dinner-late", "At 17:30, please be certain to choose a contact before dinner at 18:30.", True),
        ("dinner-early", "At 18:30, please be certain to choose a contact after dinner at 17:30.", False),
        ("other-action", "Choose at 17:30. At 18:30, please be certain to pick up the bag.", True),
        ("other-person", "Choose at 17:30. At 18:30, I need Lee to be certain to choose a contact.", True),
        ("subject-switch", "Choose at 17:30. At 18:30, please stop and Lee will choose a contact.", True),
        ("speaker", "Choose at 17:30. At 18:30, I will be certain to choose a contact.", True),
        ("denial", "Choose at 17:30. At 18:30, I am not asking you to be certain to choose a contact.", True),
        ("question", "Choose at 17:30. At 18:30, please check whether Lee can be certain to choose a contact.", True),
        ("other-time", "Please be certain to choose a contact at 17:30 and meet me at 18:30.", True),
        ("earlier", "At 18:30, please be certain to choose a contact at 17:30.", True),
        ("switch", "At 17:30, please arrive and at 18:30, choose a contact.", False),
        ("correction", "At 18:30, be certain to choose a contact. Correction: at 17:30, please proceed and decide.", True),
        ("uncorrected", "At 18:30, be certain to choose a contact. At 17:30, please proceed and decide.", False),
        ("other-trailing", "Choose at 17:30. I need Lee to be certain to choose a contact at 18:30.", True),
        ("deadline", "At 18:00, please be certain to choose a contact.", True),
        ("overdue", "At 18:01, please be certain to choose a contact.", False),
        ("delegate", "Choose at 17:30. At 18:30, please be certain to ask Lee to choose a contact.", True),
        ("delegate-chain", "Choose at 17:30. At 18:30, please ask Lee to go ahead and choose a contact.", True),
        ("prepare", "Choose at 17:30. At 18:30, please be ready to choose a contact.", True),
        ("not-asked", "Choose at 17:30. At 18:30, please be certain not to choose a contact.", True),
        ("other-event", "Choose at 17:30. At 18:30, please be certain to call me about the schedule.", True),
        ("unrelated", "Choose at 17:30. Please be certain to look over the list.", True),
        ("changed", "At 17:30, please be sure to choose a contact. Correction: at 18:30, please be certain to choose a contact.", False),
    ]
    return [verify((key, PREFIX + text, valid)) for key, text, valid in cases]


if __name__ == "__main__":
    results = controls() if "--context" in sys.argv else run()
    print(json.dumps(results, ensure_ascii=False, indent=2))
