"""Replay a second gate instruction in the original message and in a follow-up."""
import argparse
import json

from review_pairs import gate_cases, install, replay_cases


def cases(baseline):
    first = "Please unlock the garden gate at 1:30 pm."
    late = "Please unlock the garden gate at 2:30 pm."
    for name, request in [
        ("plain", "you should"),
        ("modal", "you must now"),
        ("subject", "you really must"),
        ("politely", "could you kindly"),
        ("emphasis", "it is important that you"),
    ]:
        for time, correct in [("1:30 pm", True), ("2:30 pm", False)]:
            label = name + ("-early" if correct else "-late")
            final = f"Final instruction: at {time}, {request} unlock the same gate."
            yield label, first, final, correct or (baseline and name != "plain")
    yield "restore", late, "At 13:30, you must now unlock the same gate.", not baseline
    yield "other", first, "At 14:30, you must now unlock the service gate.", True
    yield "arrival", first, "At 14:30, you must now arrive at the garden gate.", True
    yield "confirmation", first, "At 14:30, please confirm that the garden gate is open.", True


def check_wording():
    from wording import gate_request

    first = "Please unlock the garden gate at 13:30. "
    for lead in ("please make sure you", "you should now", "you really must", "please remember to"):
        for stamp in ("13:29", "13:30", "13:31"):
            text = first + f"At {stamp}, {lead} unlock the same gate."
            assert gate_request(text) == (stamp == "13:30"), text
    assert not gate_request(first + "Please do not open the same gate.")
    assert gate_request(first + "At 14:30, you must now arrive at the gate.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--baseline", action="store_true", help="Check 0057da5b54")
    install()
    args = parser.parse_args()
    if not args.baseline:
        check_wording()
    print(json.dumps(replay_cases(gate_cases(cases(args.baseline))), indent=2))
