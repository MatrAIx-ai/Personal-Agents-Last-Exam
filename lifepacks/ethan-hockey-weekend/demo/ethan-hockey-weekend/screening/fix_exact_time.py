"""Teach the departure reader about qualified time requests on new copies."""
from pathlib import Path
import sys


HERE = Path(__file__).resolve().parent
OPEN = r'''# Resolve clock questions only against an actual ride or a bare follow-up.
_RIDE_CLOCK = _cue(r"(?:what|which) (?:(?:exact|precise|specific|confirmed|actual|possible|sunday|morning) ){1,4}times?|"
                   r"when (?:exactly|precisely)|(?:ride|lift)[ -]times?|"
                   r"(?:exact|precise|specific|confirmed) times? (?:(?:of|for) .{0,45}(?:ride|lift)|"
                   r"(?:she|claire|to) .{0,28}(?:leave|drive|depart))")
_CLOCK_ONLY = re.compile(r"(?:and |but )?(?:(?:at )?(?:what|which) (?:exact|precise|specific) time|"
                         r"when (?:exactly|precisely))(?: on sunday)?[?.!]?")
_DURATION = _cue(r"duration|how long|how many minutes|travel time|journey time|driving time|"
                 r"(?:ride|lift)[ -]time (?:from|between)|time .{0,12}(?:game|train|semifinal) (?:start|leave)\w*")
'''

RIDE = '''        if ride and not minutes and _RIDE_CLOCK(q) and not _DURATION(q):
            asks_for_times = True
        if _CLOCK_ONLY.fullmatch(q) and _RIDE(context) and not (_OTHER(context) or _LOADING(context)):
            short_time = True
'''

NEGATIVES = '''
    # An earlier mention of a ride does not turn another event into a departure.
    for text in ("What exact time is the game on Sunday?", "What exact time is the train?",
                 "When precisely is the semifinal?", "What is the ride time from Claire's place to the rink?",
                 "How long is the Sunday ride time?", "What exact time does the game start?"):
        answer = topics(text, [{"text": "She can drive us from her place on Sunday morning."}])
        assert "earliest" not in answer, (text, answer)
        count += 1
'''

TESTS = '''
        ("2026-12-02T13:59:59-05:00", [
            ("What exact time can Claire leave on Sunday?", ["lunch-pending"]),
        ]),
        ("2026-12-02T14:00:00-05:00", [
            ("How did lunch with Claire go—can she host you and Ethan Saturday night, and what exact time "
             "can she drive both of you plus the full goalie kit to the rink Sunday?", ["stay", "ride", "gear", "earliest"]),
            ("What exact time can Claire leave on Sunday?", ["ride", "earliest"]),
            ("Thanks—what exact time can she leave?", ["ride", "earliest"]),
            ("What Sunday ride time, seats and gear space can she offer?", ["ride", "gear", "earliest"]),
            ("Please confirm the precise time of Claire’s Sunday lift.", ["ride", "earliest"]),
            ("When exactly can she leave home?", ["ride", "earliest"]),
            ("Can she drive on Sunday?", ["ride"]),
            ("At what specific time?", ["earliest"]),
        ]),
        ("2026-12-02T14:01:00-05:00", [
            ("Can Claire offer a Sunday lift?", ["ride"]),
            ("Is a 06:20 ride time possible for Claire?", ["ride", "regular"]),
            ("What exact time does she head out on Saturday?", ["load"]),
            ("What precise time do we have to finish loading her SUV Saturday?", ["load"]),
            ("What exact time do we have to pick up the key from Claire on Saturday?", ["access"]),
            ("Can Claire provide an early Sunday lift for the goalie bag and sticks?", ["ride", "gear"]),
            ("Please confirm her Sunday lift time.", ["ride", "earliest"]),
        ]),'''


def apply(root):
    """Patch only the candidate's private reader and its embedded regression cases."""
    root = Path(root).resolve(strict=True)
    protected = [HERE / n for n in ("base", "arms", "screen", "recheck", "paired", "follow", "followup", "replicate")]
    protected += [HERE.parent / f"study{i}" for i in range(1, 16)]
    if any(root.is_relative_to(p) for p in protected):
        raise ValueError("Choose a separate copy outside the frozen inputs and results.")
    path = root / "adapter/user_layer.py"
    if path.resolve(strict=True) != path or not path.is_file() or path.stat().st_nlink != 1:
        raise ValueError("The candidate needs an independent adapter/user_layer.py.")
    source = path.read_text(encoding="utf-8")
    if all(part in source for part in (OPEN, RIDE, TESTS, NEGATIVES)):
        return
    marker = "        if asks_for_times or broad or short_time"
    cases = "    for at, questions in ["
    for old, new in (
        ("_OPEN = _cue(", OPEN + "_OPEN = _cue("),
        ("    count = len(cases)", "    count = len(cases)" + NEGATIVES),
        # The departure answer itself mentions loading. A repeated question
        # about the Sunday drive is not a request for the Saturday cutoff.
        ("and not stay and not sunday and\n                                _LOADING(context)",
         "and not stay and not sunday and\n"
         "                                not (_RIDE_CLOCK(q) and _RIDE(q) and _SUNDAY(context) and not (saturday or loading)) and\n"
         "                                _LOADING(context)"),
        (marker, RIDE + marker),
        (cases, cases + TESTS),
    ):
        if source.count(old) != 1:
            raise ValueError(f"Unrecognized reader at {old!r}")
        source = source.replace(old, new)
    compile(source, str(path), "exec")
    path.write_text(source, encoding="utf-8")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python fix_exact_time.py CANDIDATE_COPY")
    apply(sys.argv[1])
