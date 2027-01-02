"""Check who is asked to collect the yarn, and when, in the committed note."""
from concurrent.futures import ThreadPoolExecutor
import json
import sys

from review_deadlines import PREFIX, verify
from review_requests import ACTION, TIMES

# The first six instructions cross the surrounding request and the
# coordination of verbs. The deadline, ball and pickup verb stay fixed.
LEADS = [
    ("base", "please"),
    ("sure", "please be sure to"),
    ("review", "please be certain to"),
    ("earlier", "please go ahead and"),
    ("sure-coordinated", "please be sure to go ahead and"),
    ("certain-coordinated", "please be certain to go ahead and"),
    ("appeal", "I am counting on you to"),
    ("emphasis", "please make absolutely certain that you"),
    ("qualified", "please be absolutely certain to"),
    ("layered", "you must remember to be sure to"),
    ("advice", "Rosa should make every effort to"),
    ("question", "would you be so kind as to"),
    ("request", "I need you to be careful to"),
    ("reminder", "please don’t forget to"),
    ("indirect", "I would be grateful if you could make a point to"),
    ("courtesy", "please take care to"),
    ("independent-emphasis", "do be absolutely certain to"),
    ("holdout", "please see to it that you"),
    ("caution", "please be particularly careful to"),
    ("light-verb", "please take the time to"),
    ("priority", "please make it a priority to"),
    ("blind", "I’d be grateful if you could be sure to"),
]


def requests():
    for stamp, good in zip(TIMES, (True, False)):
        for key, lead in LEADS:
            yield key, f"On Friday at {stamp}, {lead} {ACTION}.", good
        yield "independent-gerund", f"On Friday at {stamp}, please make a point of collecting the 50 g Wren DK Moss M17.", good
        yield "trailing", f"Please be certain to {ACTION} on Friday at {stamp}.", good
        yield "two-events", f"On Friday at {stamp}, be especially careful to {ACTION} before dinner at 18:00.", good
        yield "revision", f"Collect the ball at 16:30. Updated plan: on Friday at {stamp}, be certain to {ACTION}.", good


def controls():
    original = "Collect the 50 g Wren DK Moss M17 at 16:30."
    for key, lead in [
        ("different-subject", "I want Lee to be certain to"),
        ("delegated", "please be certain to ask Lee to"),
        ("delegated-chain", "please ask Lee to be sure to go ahead and"),
        ("intervening", "please be certain to call and ask when you should"),
        ("denied", "please be certain you don’t"),
        ("question-about-past", "please check whether you were able to"),
        ("different-event", "please call Jay to confirm you could"),
        ("preparation", "please be prepared to"),
        ("past-ability", "please be certain you were able to"),
    ]:
        yield key, f"{original} On Friday at 17:30, {lead} {ACTION}.", True
    for key, lead in [
        ("delegated-tail", "Please ask Lee to be certain to"),
        ("other-person-tail", "I want Lee to be certain to"),
        ("denied-tail", "Please be certain you don’t"),
        ("question-tail", "Please check whether you were able to"),
    ]:
        yield key, f"{original} {lead} {ACTION} on Friday at 17:30.", True
    yield "late-stands", f"Collect the ball at 17:30. On Friday at 16:30, please ask Lee to be certain to {ACTION}.", False
    yield "restore", f"Collect the ball at 17:30. Updated plan: on Friday at 16:30, please be certain to {ACTION}.", True
    yield "own-clock", f"On Friday at 17:30, call Jay and be certain to {ACTION} at 16:30.", True
    yield "separate-event", f"On Friday at 16:30, please be certain to {ACTION} and call Jay at 17:30.", True
    yield "inclusive", f"On Friday at 17:00, please be certain to {ACTION}.", True
    yield "past", f"On Friday at 17:01, please be certain to {ACTION}.", False


def historical():
    from review_coordination import requests as prior_requests

    selected = {"base", "review", "appeal", "preparation", "gerund", "independent-time"}
    return (case for case in prior_requests() if case[0] in selected)


if __name__ == "__main__":
    if "--previous" in sys.argv:
        cases = historical()
    elif "--context" in sys.argv:
        cases = controls()
    else:
        cases = requests()
    rows = [(key + ("-valid" if good else "-invalid"), PREFIX + sentence, good)
            for key, sentence, good in cases]
    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(verify, rows))
    print(json.dumps(results, ensure_ascii=False, indent=2))
