"""Replay final gate references both in the same message and in a later DM."""
import argparse
import json

from review_pairs import gate_cases, install, replay_cases


def check(before=False):
    install()
    first = "Please unlock the garden gate at 1:30 pm."
    late = "Please unlock the garden gate at 2:30 pm."
    instruction = "Final instruction: unlock the same gate at {}."
    return replay_cases(gate_cases([
        ("same-gate-on-time", first, instruction.format("1:30 pm"), True),
        ("same-gate-late", first, instruction.format("2:30 pm"), before),
        ("same-gate-corrected", late, "At 13:30, please open that same gate.", not before),
        ("same-gate-cancelled", first, "Please keep the same gate locked.", before),
        ("other-gate", first, "Please open the service gate at 2:30 pm.", True),
        ("other-reference", first, "Use the service gate. Unlock the same gate at 2:30 pm.", True),
        ("no-garden", "Use the service gate.", instruction.format("1:30 pm"), False),
    ]))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--before", action="store_true", help="Check the evaluator at 19f5848f9")
    print(json.dumps(check(parser.parse_args().before), indent=2))
