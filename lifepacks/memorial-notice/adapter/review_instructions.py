"""Check the instruction, recipient and time on fresh offline replays."""
import json
import sys

from review_pairs import gate_cases, install, replay_cases
from review_requests import ACTION, FIRST, TIMES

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
            yield key, f"Final instruction: at {stamp}, {lead} {ACTION}", valid
        yield "first-independent", f"Final instruction: at {stamp}, please make a point of unlocking the same gate", valid
        yield "cross", f"Final instruction: at {stamp}, please see to it that you unlock the same gate", valid
        yield "trailing", f"Please be certain to {ACTION} at {stamp}.", valid
        yield "local", f"At 1:15 pm, please get ready and be certain to {ACTION} at {stamp}.", valid
        yield "holdout", f"Final instruction: at {stamp}, I would like you to make a point of unlocking the same gate.", valid


def run():
    install()
    cases = [(key + ("-valid" if valid else "-invalid"), FIRST, text, valid)
             for key, text, valid in requests()]
    return replay_cases(gate_cases(cases))


def controls():
    cases = [
        ("dinner-late", "At 1:30 pm, please be certain to unlock the same gate before dinner at 2:30 pm.", True),
        ("dinner-early", "At 2:30 pm, please be certain to unlock the same gate after dinner at 1:30 pm.", False),
        ("other-gate", "At 2:30 pm, please be certain to unlock the service gate.", True),
        ("other-person", "At 2:30 pm, I need Lee to be certain to unlock the same gate.", True),
        ("subject-switch", "At 2:30 pm, please stop and Lee will unlock the same gate.", True),
        ("speaker", "At 2:30 pm, I will be certain to unlock the same gate.", True),
        ("denial", "At 2:30 pm, I am not asking you to be certain to unlock the same gate.", True),
        ("question", "At 2:30 pm, please check whether Lee can be certain to unlock the same gate.", True),
        ("other-time", "Please be certain to unlock the same gate at 1:30 pm and meet me at 2:30 pm.", True),
        ("earlier", "At 2:30 pm, please be certain to unlock the same gate at 1:30 pm.", True),
        ("switch", "At 1:30 pm, please arrive and at 2:30 pm, unlock the same gate.", False),
        ("correction", "At 2:30 pm, be certain to unlock the same gate. Correction: at 1:30 pm, please proceed and open it.", True),
        ("other-trailing", "I need Lee to be certain to unlock the same gate at 2:30 pm.", True),
        ("before", "At 1:29 pm, be certain to unlock the same gate.", False),
        ("after", "At 1:31 pm, be certain to unlock the same gate.", False),
        ("delegate", "At 2:30 pm, please be certain to ask Lee to unlock the same gate.", True),
        ("delegate-chain", "At 2:30 pm, please ask Lee to go ahead and unlock the same gate.", True),
        ("prepare", "At 2:30 pm, please be ready to unlock the same gate.", True),
        ("not-asked", "At 2:30 pm, please be certain not to unlock the same gate.", True),
        ("other-event", "At 2:30 pm, please be certain to call me about the schedule.", True),
        ("unrelated", "Please be certain to look over the list.", True),
        ("changed", "At 1:30 pm, please be sure to unlock the same gate. Correction: at 2:30 pm, please be certain to unlock the same gate.", False),
    ]
    install()
    return replay_cases(next(gate_cases([(key, FIRST, text, valid)]))
                        for key, text, valid in cases)


if __name__ == "__main__":
    results = controls() if "--context" in sys.argv else run()
    print(json.dumps(results, ensure_ascii=False, indent=2))
