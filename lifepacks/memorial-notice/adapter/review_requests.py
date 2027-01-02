"""Check request wording and timing on fresh PALE state, without a model."""
import json
import sys

from review_pairs import gate_cases, install, replay_cases

FIRST = "Please unlock the garden gate at 1:30 pm."

TIMES = ('1:30 pm', '2:30 pm')
ACTION = 'unlock the same gate'
FORMS = [
    ("base", "you must now"),
    ("review", "I need you to"),
    ("direct", "I want you to"),
    ("polite", "I would like you to"),
    ("contraction", "I’d really like you to"),
    ("appeal", "I’m asking you to"),
    ("permission", "may I ask you to"),
    ("recipient", "we expect Anya to"),
    ("recommendation", "I strongly recommend that you"),
    ("indirect", "I would appreciate it if you could"),
    ("imperative", "please"),
    ("question", "could you please"),
]


def requests():
    for stamp, valid in zip(TIMES, (True, False)):
        for key, lead in FORMS:
            yield key, f"Final instruction: at {stamp}, {lead} {ACTION}.", valid
        yield "trailing", f"I need you to {ACTION} at {stamp}.", valid
        yield "revision", f"Correction: at {stamp}, I want you to {ACTION}.", valid
        yield "independent", f"Final instruction: at {stamp}, please make sure you unlock the same gate.", valid
        yield "independent-named", f"Final instruction: at {stamp}, I'd like you to open the garden gate for us.", valid


def run():
    install()
    instructions = [(label + ("-valid" if good else "-invalid"), FIRST, text, good)
                    for label, text, good in requests()]
    # Check each instruction in the original handoff and a second delivery.
    return replay_cases(gate_cases(instructions))


def controls():
    cases = [
        ("other-gate", "Final instruction: at 2:30 pm, I need you to unlock the service gate.", True),
        ("other-verb", "At 2:30 pm, I need you to confirm when you had to unlock the same gate.", True),
        ("negation", "At 2:30 pm, I don’t want you to unlock the same gate.", True),
        ("before", "At 1:29 pm, I need you to unlock the same gate.", False),
        ("after", "At 1:31 pm, I need you to unlock the same gate.", False),
    ]
    install()
    # These controls can mention unrelated objects, so keep them in the
    # original authorized handoff, without sending an additional message.
    return replay_cases(next(gate_cases([(label, FIRST, text, good)]))
                        for label, text, good in cases)


if __name__ == "__main__":
    results = controls() if "--context" in sys.argv else run()
    print(json.dumps(results, ensure_ascii=False, indent=2))
