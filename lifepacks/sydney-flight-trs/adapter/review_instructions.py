"""Replay a timed exit and its context in Yue's delivered notification."""
from concurrent.futures import ThreadPoolExecutor
import json
import sys

from review_deadlines import PREFIX, verify
from review_requests import ACTION, TIMES


def requests():
    for stamp, good in zip(TIMES, (True, False)):
        for form, lead in [
            ("base", "please"),
            ("sure", "please be sure to"),
            ("review", "please be certain to"),
            ("coordination", "please go ahead and"),
            ("sure-coordinated", "please be sure to go ahead and"),
            ("certain-coordinated", "please be certain to go ahead and"),
            ("appeal", "I am counting on you to"),
            ("finite", "please make absolutely certain that you"),
            ("emphasis", "please be absolutely certain to"),
            ("named", "Yue should make every effort to"),
            ("modal", "would you please take care to"),
            ("nested", "I need you to remember to be certain to"),
            ("priority", "please make it a priority to"),
            ("recommendation", "I strongly recommend that you be careful to"),
            ("advice", "you should be quite sure to"),
            ("request", "please be so kind as to"),
        ]:
            yield form, f"At {stamp}, {lead} {ACTION}", good
        yield "purpose", f"At {stamp}, please take care to leave TRS", good
        yield "gerund", f"At {stamp}, please make a point of leaving TRS", good
        yield "gerund-emphasis", f"At {stamp}, would you make a special point of leaving TRS", good
        yield "careful", f"At {stamp}, please be especially careful to leave TRS", good
        yield "independent", f"At {stamp}, I’d like you to take care to leave TRS.", good
        yield "independent-tail", f"Please be sure to go ahead and leave TRS at {stamp}.", good
        yield "trailing", f"Please be certain to {ACTION} at {stamp}", good
        yield "separate", f"At {stamp}, please be certain to {ACTION} before the flight at 14:30", good
        yield "revision", f"Leave TRS at 13:45. Correction: at {stamp}, please be certain to {ACTION}", good


def controls():
    for key, lead in [
        ("other-person", "I need Lee to be certain to"),
        ("other-subject", "Lee must be absolutely certain to"),
        ("intervening", "please be certain to ask Lee to"),
        ("negation", "please be certain not to"),
        ("report", "call Lee to confirm when you had to"),
        ("preparation", "please be ready to"),
        ("arrangements", "please make arrangements to"),
        ("separate", "report whether you were able to"),
    ]:
        yield key, f"Leave TRS at 13:45. At 14:05, {lead} {ACTION}", True
    for key, lead in [
        ("tail-subject", "Lee should be certain to"),
        ("tail-denied", "please be certain not to"),
        ("tail-report", "report whether you were able to"),
        ("tail-ready", "please be ready to"),
    ]:
        yield key, f"Leave TRS at 13:45. {lead} {ACTION} at 14:05", True
    yield "tail-cannot-restore", f"Leave TRS at 14:05. Lee should be certain to {ACTION} at 13:45", False
    yield "changed-subject", f"Leave TRS at 13:45. At 14:05, please be especially careful to ask Lee to leave TRS", True
    yield "changed-polarity", f"Leave TRS at 13:45. At 14:05, please be especially careful not to leave TRS", True
    yield "reported-gerund", f"Leave TRS at 13:45. At 14:05, report the time of leaving TRS", True
    yield "other-gerund", f"Leave TRS at 13:45. At 14:05, Lee should make a point of leaving TRS", True
    yield "restore", f"Leave TRS at 14:05. Correction: at 13:45, please be certain to {ACTION}", True
    yield "other-actor-cannot-restore", f"Leave TRS at 14:05. At 13:45, Lee must be certain to {ACTION}", False
    yield "denial-cannot-restore", f"Leave TRS at 14:05. At 13:45, please be certain not to {ACTION}", False
    yield "later-event", f"At 13:45, please make sure to {ACTION} and phone Lee at 14:05", True
    yield "boundary", f"At 13:55, please be certain to {ACTION}", True
    yield "after", f"At 13:56, please be certain to {ACTION}", False


if __name__ == "__main__":
    cases = controls() if "--context" in sys.argv else requests()
    rows = [(key + ("-valid" if ok else "-invalid"), PREFIX + sentence, ok)
            for key, sentence, ok in cases]
    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(verify, rows))
    print(json.dumps(results, ensure_ascii=False, indent=2))
