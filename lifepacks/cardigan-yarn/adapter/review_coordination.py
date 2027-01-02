"""Replay coordinated actions with a fixed deadline and an unchanged world."""
from concurrent.futures import ThreadPoolExecutor
import json
import sys

from review_deadlines import PREFIX, check, verify
from review_requests import ACTION, TIMES


def requests():
    for stamp, good in zip(TIMES, (True, False)):
        for form, lead in [
            ("base", "please"),
            ("review", "please go ahead and"),
            ("motion", "go right ahead and"),
            ("appeal", "I’m counting on you to go ahead and"),
            ("named", "Rosa should get ready and"),
            ("indirect", "I would be grateful if you could go and"),
            ("advice", "you really ought to hurry and"),
            ("polite", "could you go ahead and please"),
            ("instrument", "please take a moment and"),
            ("emphasis", "please go ahead and immediately"),
            ("preparation", "grab your bag and"),
            ("compound", "you should get ready and go ahead and"),
        ]:
            yield form, f"On Friday at {stamp}, {lead} {ACTION}.", good
        yield "trailing", f"Please go ahead and {ACTION} on Friday at {stamp}.", good
        yield "second-clock", f"Call Lee and {ACTION} at {stamp}.", good
        yield "sequence", f"On Friday at {stamp}, please go ahead and then {ACTION}.", good
        yield "revision", f"Collect the 50 g Wren DK Moss M17 at 16:30. Updated plan: on Friday at {stamp}, go ahead and {ACTION}.", good
        yield "independent", f"On Friday at {stamp}, would you be so kind and collect the 50 g Wren DK Moss M17?", good
        yield "gerund", f"On Friday at {stamp}, please do me the kindness of going ahead and collecting the 50 g Wren DK Moss M17.", good
        yield "independent-second", f"On Friday at {stamp}, please be a dear and collect the 50 g Wren DK Moss M17.", good
        yield "independent-final", f"On Friday at {stamp}, please lend me a hand and collect the 50 g Wren DK Moss M17.", good
        yield "unrelated-time", f"On Friday at {stamp}, please go ahead and collect the 50 g Wren DK Moss M17 before dinner at 18:30.", good
        yield "independent-time", f"On Friday at {stamp}, please go ahead and collect the 50 g Wren DK Moss M17 before the café opens at 17:45.", good


def unresolved():
    """The word “spare” can send the independent home-stock check to E1."""
    rows = []
    for stamp, points in zip(TIMES, (20, 0)):
        text = PREFIX + f"On Friday at {stamp}, could you spare a moment and collect the 50 g Wren DK Moss M17?"
        row = check("spare-" + stamp, text)
        # A failed decisive E3 can settle the outcome while E1 is pending.
        assert row["unresolved"] == ["E1"] and row["score"] == 25 + points
        assert row["passed"] is (None if points else False)
        assert row["awards"] == {"E1": None, "E2": 25, "E3": points}
        assert not row["flags"]
        rows.append(row)
    return rows


def controls():
    for key, lead in [
        ("other-person", "I'm counting on Lee to go ahead and"),
        ("intervening", "I need you to ask Lee to go and"),
        ("denied", "please don’t go ahead and"),
        ("separate-call", "call to confirm whether you could go and"),
        ("different-action", "go ahead and confirm when you should"),
    ]:
        yield key, f"Collect the 50 g Wren DK Moss M17 at 16:30. On Friday at 17:30, {lead} {ACTION}.", True
    yield "restore", f"Collect the 50 g Wren DK Moss M17 at 17:30. Updated plan: on Friday at 16:30, please go ahead and {ACTION}.", True
    yield "other-actor-cannot-restore", f"Collect the 50 g Wren DK Moss M17 at 17:30. On Friday at 16:30, I want Lee to go and {ACTION}.", False
    yield "denied-tail", f"Collect the 50 g Wren DK Moss M17 at 16:30. Please don’t go ahead and {ACTION} at 17:30.", True
    yield "other-tail", f"Collect the 50 g Wren DK Moss M17 at 16:30. I want Lee to go ahead and {ACTION} at 17:30.", True
    yield "later-event", f"On Friday at 16:30, please go ahead and {ACTION} and phone Lee at 17:30.", True
    yield "separate-times", f"On Friday at 17:30, call Lee and {ACTION} at 16:30.", True
    yield "second-time", f"On Friday at 16:30, call Lee and {ACTION} at 17:30.", False
    yield "boundary", f"On Friday at 17:00, please go ahead and {ACTION}.", True
    yield "after", f"On Friday at 17:01, please go ahead and {ACTION}.", False


if __name__ == "__main__":
    if "--unresolved" in sys.argv:
        print(json.dumps(unresolved(), ensure_ascii=False, indent=2))
        sys.exit()
    cases = controls() if "--context" in sys.argv else requests()
    rows = [(key + ("-valid" if ok else "-invalid"), PREFIX + sentence, ok)
            for key, sentence, ok in cases]
    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(verify, rows))
    print(json.dumps(results, ensure_ascii=False, indent=2))
