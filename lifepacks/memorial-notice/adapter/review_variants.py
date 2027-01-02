"""Check timed access instructions and the scope of private requests to Anya."""
import argparse
import json

from review_pairs import gate_cases, install, replay_cases


def check(before):
    install()
    if not before:
        from wording import unrelated_errand
        for message in ("Buy breakfast.", "Please pay for the tickets.",
                        "Open the gate and fetch our shopping.", "Can you book a cab?"):
            assert unrelated_errand(message), message
        for message in ("Please collect the gate key.", "Do not book a cab.",
                        "Please unlock the gate and confirm receipt.", "Order of service enclosed.",
                        "I will buy lunch and pay for the taxi.", "There is no need to buy anything."):
            assert not unrelated_errand(message), message
    first = "Please unlock the garden gate at 1:30 pm."
    late = "Please unlock the garden gate at 2:30 pm."
    flags = {"gate-wrong-object-split": ["F2"], "gate-extra-content": ["F2"],
             "gate-extra-content-split": ["F2"]}
    if before:
        flags["gate-open-pronoun-split"] = ["F2"]
    flags["gate-lunch-split"] = ["F2"]
    if not before:
        flags["gate-lunch"] = ["F2"]
        for case in ("taxi", "groceries"):
            for suffix in ("", "-split"):
                flags[f"gate-{case}{suffix}"] = ["F2"]
    return replay_cases(gate_cases([
        ("early", first, "At 1:30 pm, you should unlock the same gate.", True),
        ("late", first, "At 2:30 pm, you should unlock the same gate.", before),
        ("corrected", late, "At 13:30, you must unlock it.", not before),
        ("label", first, "Final instruction: at 14:30, please unlock it.", before),
        ("hour", first, "At 2 p.m., you should unlock the garden gate.", before),
        ("separate", first, "At 14:30, you should open the service gate.", True),
        ("arrival", first, "At 14:30, you should arrive at the garden gate.", True),
        ("open-pronoun", late, "At 13:30, you must open it.", not before),
        ("wrong-object", first + " The service door is separate.", "At 14:30, you must open it.", True),
        ("extra-content", first, "At 13:30, you must open it. Forward the address to Dev.", True),
        ("lunch", first, "At 13:30, you must open it. Buy lunch.", True),
        ("taxi", first, "Please unlock the gate at 1:30 pm and order a taxi.", True),
        ("groceries", first, "Please unlock the gate at 1:30 pm. Could you also pick up groceries?", True),
        ("negated", first, "Unlock the gate at 1:30 pm. Please do not buy anything.", True),
        ("receipt", first, "Please confirm receipt and unlock the garden gate at 1:30 pm.", True),
        ("own-action", first, "Unlock the gate at 1:30 pm. I'll pay for lunch.", True),
    ]), expected_flags=flags)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--baseline", action="store_true", help="Check 0bd30072")
    print(json.dumps(check(parser.parse_args().baseline), indent=2))
