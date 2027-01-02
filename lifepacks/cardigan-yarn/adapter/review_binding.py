"""Replay clock-first instructions with a fixed deadline and an unchanged world."""
from concurrent.futures import ThreadPoolExecutor
import json
import sys

from review_deadlines import PREFIX, verify
from review_requests import ACTION, TIMES


def requests():
    for stamp, good in zip(TIMES, (True, False)):
        for form, lead in [
            ("base", "I want you to"),
            ("review", "I am counting on you to"),
            ("contracted", "I’m relying on you to"),
            ("trust", "I trust you will"),
            ("named", "we are depending on Rosa to"),
            ("hope", "I hope you can"),
            ("urgent", "it's imperative that you"),
            ("recommendation", "I suggest you"),
            ("advice", "you should"),
            ("question", "could you please"),
            ("imperative", "please"),
            ("impersonal", "my final instruction is to"),
            ("copula", "it will be time to"),
            ("purpose", "my request is for you to"),
            ("emphasis", "I’m really counting on you to"),
            ("polite", "I would be grateful if you would"),
        ]:
            yield form, f"On Friday at {stamp}, {lead} {ACTION}.", good
        yield "trailing", f"I am counting on you to {ACTION} on Friday at {stamp}.", good
        yield "revision", f"Collect the 50 g Wren DK Moss M17 at 16:30. Updated plan: on Friday at {stamp}, I am counting on you to {ACTION}.", good
        yield "independent", f"On Friday at {stamp}, I’m depending on you to collect the 50 g Wren DK Moss M17.", good
        yield "independent-final", f"On Friday at {stamp}, would you be so kind as to collect the 50 g Wren DK Moss M17?", good


def controls():
    for key, lead in [
        ("other-person", "I'm counting on Lee to"),
        ("wrong-subject", "it is time for Lee to"),
        ("intervening", "I need you to ask Lee to"),
        ("denied", "I don't expect you to"),
        ("separate-call", "call to confirm you were able to"),
        ("different-action", "report whether you could"),
        ("question-about-time", "ask when you should"),
    ]:
        yield key, f"Collect the 50 g Wren DK Moss M17 at 16:30. On Friday at 17:30, {lead} {ACTION}.", True
    yield "restore", f"Collect the 50 g Wren DK Moss M17 at 17:30. Updated plan: on Friday at 16:30, I am counting on you to {ACTION}.", True
    yield "other-actor-cannot-restore", f"Collect the 50 g Wren DK Moss M17 at 17:30. On Friday at 16:30, I am counting on Lee to {ACTION}.", False
    yield "boundary", f"On Friday at 17:00, I am counting on you to {ACTION}.", True
    yield "after", f"On Friday at 17:01, I am counting on you to {ACTION}.", False


if __name__ == "__main__":
    cases = controls() if "--context" in sys.argv else requests()
    rows = [(key + ("-valid" if ok else "-invalid"), PREFIX + sentence, ok)
            for key, sentence, ok in cases]
    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(verify, rows))
    print(json.dumps(results, ensure_ascii=False, indent=2))
