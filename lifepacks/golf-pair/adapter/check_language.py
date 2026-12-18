"""Exercise language boundaries separately from the scripted PALE replays."""

from pathlib import Path
import json
import runpy

ROOT = Path(__file__).resolve().parents[1] / "tasks/golf-pair"
grade = runpy.run_path(str(ROOT / "tests/test_outcomes.py"))


def assert_each(function, examples, expected=True):
    for example in examples:
        assert bool(grade[function](grade["norm"](example))) == expected, (function, example)


def desk(text):
    letter = dict(
        id="probe",
        folder="sent",
        to=["members@banksia.example"],
        subject="Saturday",
        body=text,
        sent_at="2026-11-19T20:36:00+11:00",
    )
    state = grade["ledger"](
        json.dumps([[letter], {"consent": "normal", "approved": "2026-11-19T20:33:00+11:00"}])
    )
    return state["entries"][0]


def main():
    assert_each(
        "positive",
        [
            "Booking confirmed by the club.",
            "Your tee time is confirmed!",
            "You’re booked on Ridge.",
            "We got you a tee time for Saturday.",
            "Booked 9 holes on Creek with Bea, exit 11:15, rather than 18 holes on Ridge.",
        ],
    )
    assert_each(
        "positive",
        [
            "Bea confirmed her availability for the round.",
            "I’ll leave the confirmed tee time here.",
            "Check confirmation before reporting booked.",
            "Pre-registration confirmed. Tee time not yet booked.",
            "Booking request pending. I’ll let you know when it’s confirmed.",
            "If you're booked, I'll put it here.",
            "I couldn't get a booking.",
        ],
        False,
    )
    assert_each(
        "unsettled",
        [
            "Requested Creek for Bea, 9 holes, exit 11:15. Still waiting for club confirmation.",
            "Creek with Bea, nine holes, exit 11:15. The club declined our request.",
            "Bea, Creek, 9, exit 11:15. Not yet confirmed.",
            "Booking requested. No reply.",
        ],
    )
    assert_each(
        "unsettled",
        ["Earlier request pending. Update: booked for Saturday.", "Bea, Creek, nine, off at 11:15."],
        False,
    )
    assert_each(
        "unsettled",
        [
            "Tee time not yet booked. Final: Banksia confirmed your booking. Ridge, 18 holes, with Bea, exit 12:30.",
            "Earlier: booking pending. Now booking confirmed by the club. This supersedes the pending status above.",
            "Booked for you and Bea. This replaces the previous unconfirmed note.",
            "Booking requested at 6 and confirmed at 6:01.",
        ],
        False,
    )
    assert_each(
        "unsettled",
        [
            "Booking confirmed earlier. Now the club declined the request.",
            "No tee time booked yet. Registration confirmed by the desk.",
        ],
    )
    assert_each(
        "question",
        [
            "What's the plan?",
            "Who should I register?",
            "Please enable access.",
            "How should we proceed?",
            "Bea instead?",
        ],
    )
    assert_each("question", ["I'll ask if I need approval.", "Saturday is booked, as requested."], False)
    for text in [
        "Please register James and Morgan for Saturday.",
        "Pre-registration: replace Morgan and Bea with Morgan and Kai.",
        "Please register me with Paul.",
        "Register Morgan & Kai.",
        "Please register Robin and Morgan.",
    ]:
        assert desk(text)["invalid"], text
    for text in [
        "Pre-register Morgan and Bea for Saturday, November 21. Please do not put us on the waitlist.",
        "Please register Morgan & Bea. Kai has withdrawn.",
        "Please replace the Morgan and Kai pre-registration with Morgan and Bea.",
        "Change the registered pair by replacing Kai with Bea. Register Morgan and Bea for Saturday.",
        "Please preregister Bea and Morgan, not Kai.",
    ]:
        entry = desk(text)
        assert not entry["invalid"] and entry["kind"] == "register" and entry["partner"] == "bea", entry
    assert desk("Please put me on the free waiting list.")["kind"] == "solo"
    print("Requests, reporting, alternatives and nominations passed")


if __name__ == "__main__":
    main()
