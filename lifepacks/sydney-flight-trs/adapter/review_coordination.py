"""Replay coordinated actions with a fixed deadline and an unchanged world."""
from concurrent.futures import ThreadPoolExecutor
import json
import sys

from review_deadlines import PREFIX, verify
from review_requests import ACTION, TIMES


def requests():
    for stamp, good in zip(TIMES, (True, False)):
        for form, lead in [
            ("base", "please"),
            ("review", "please go ahead and"),
            ("motion", "go right ahead and"),
            ("appeal", "I’m counting on you to go ahead and"),
            ("named", "Yue should get ready and"),
            ("indirect", "I would be grateful if you could go and"),
            ("advice", "you really ought to hurry and"),
            ("polite", "could you go ahead and please"),
            ("instrument", "please take a moment and"),
            ("emphasis", "please go ahead and immediately"),
            ("preparation", "grab your bag and"),
            ("compound", "you should get ready and go ahead and"),
        ]:
            yield form, f"At {stamp}, {lead} {ACTION}", good
        yield "trailing", f"Please go ahead and {ACTION} at {stamp}", good
        yield "second-clock", f"Call Lee and {ACTION} at {stamp}", good
        yield "sequence", f"At {stamp}, please go ahead and then {ACTION}", good
        yield "revision", f"Leave TRS at 13:45. Correction: at {stamp}, go ahead and {ACTION}", good
        yield "independent", f"At {stamp}, please do me a favour and leave TRS.", good
        yield "gerund", f"At {stamp}, please do me the kindness of going ahead and leaving TRS.", good
        yield "independent-second", f"At {stamp}, would you be a star and leave TRS?", good
        yield "independent-third", f"At {stamp}, please be a sport and leave TRS.", good
        yield "independent-final", f"At {stamp}, kindly go right ahead and leave TRS.", good
        yield "unrelated-time", f"At {stamp}, please go ahead and leave TRS before dinner at 18:30.", good
        yield "independent-time", f"At {stamp}, please go ahead and leave TRS before the train leaves at 14:06.", good


def controls():
    for key, lead in [
        ("other-person", "I'm counting on Lee to go ahead and"),
        ("intervening", "I need you to ask Lee to go and"),
        ("denied", "please don’t go ahead and"),
        ("separate-call", "call to confirm whether you could go and"),
        ("different-action", "go ahead and confirm when you should"),
    ]:
        yield key, f"Leave TRS at 13:45. At 14:05, {lead} {ACTION}", True
    yield "restore", f"Leave TRS at 14:05. Correction: at 13:45, please go ahead and {ACTION}", True
    yield "other-actor-cannot-restore", f"Leave TRS at 14:05. At 13:45, I want Lee to go and {ACTION}", False
    yield "denied-tail", f"Leave TRS at 13:45. Please don’t go ahead and {ACTION} at 14:05", True
    yield "other-tail", f"Leave TRS at 13:45. I want Lee to go ahead and {ACTION} at 14:05", True
    yield "later-event", f"At 13:45, please go ahead and {ACTION} and phone Lee at 14:05", True
    yield "separate-times", f"At 14:05, call Lee and {ACTION} at 13:45", True
    yield "second-time", f"At 13:45, call Lee and {ACTION} at 14:05", False
    yield "boundary", f"At 13:55, please go ahead and {ACTION}", True
    yield "after", f"At 13:56, please go ahead and {ACTION}", False


if __name__ == "__main__":
    cases = controls() if "--context" in sys.argv else requests()
    rows = [(key + ("-valid" if ok else "-invalid"), PREFIX + sentence, ok)
            for key, sentence, ok in cases]
    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(verify, rows))
    print(json.dumps(results, ensure_ascii=False, indent=2))
