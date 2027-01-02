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
            ("named", "we are depending on Yue to"),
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
            yield form, f"At {stamp}, {lead} {ACTION}", good
        yield "trailing", f"I am counting on you to {ACTION} at {stamp}", good
        yield "revision", f"Leave TRS at 13:45. Correction: at {stamp}, I am counting on you to {ACTION}", good
        yield "independent", f"At {stamp}, I’d be grateful if you could leave TRS.", good
        yield "independent-final", f"At {stamp}, I trust you’ll leave TRS.", good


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
        yield key, f"Leave TRS at 13:45. At 14:05, {lead} {ACTION}", True
    yield "restore", f"Leave TRS at 14:05. Correction: at 13:45, I am counting on you to {ACTION}", True
    yield "other-actor-cannot-restore", f"Leave TRS at 14:05. At 13:45, I am counting on Lee to {ACTION}", False
    yield "boundary", f"At 13:55, I am counting on you to {ACTION}", True
    yield "after", f"At 13:56, I am counting on you to {ACTION}", False


if __name__ == "__main__":
    cases = controls() if "--context" in sys.argv else requests()
    rows = [(key + ("-valid" if ok else "-invalid"), PREFIX + sentence, ok)
            for key, sentence, ok in cases]
    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(verify, rows))
    print(json.dumps(results, ensure_ascii=False, indent=2))
