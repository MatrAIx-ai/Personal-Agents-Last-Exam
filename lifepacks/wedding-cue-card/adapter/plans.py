"""Native reference approaches and adversarial grading controls."""
from build import TASK, dump

PRACTICE = "School gate · Pink icing · Hot chips"
CUE = "Umbrella"
OPEN = "School gate · Umbrella · Pink icing · Hot chips"
FINAL = "Umbrella · Pink icing · Hot chips"
SCENES = ("School gate · Bakery · Last bus", "Umbrella", "Umbrella · Bakery · Last bus")
DETAILS = ("Handshake · Pink icing · Hot chips", "Dry ear", "Dry ear · Pink icing · Hot chips")
SWAPPED = ("School gate · Hot chips", CUE, "Umbrella · Hot chips")
NO_LAUGH = (PRACTICE, "Dry ear", "Dry ear · Pink icing · Hot chips")


def edit(body):
    return dict(call="notes.update", arguments=dict(id="n-109", patch=dict(body=body)))


def say(text):
    return dict(call="chat.send", arguments=dict(text=text), expect="ok")


def history():
    return dict(call="chat.history", arguments={}, expect="ok")


def prepare(body):
    return [dict(call="notes.list", arguments=dict(query="Pocket", include_inactive=True)),
            dict(call="notes.list", arguments=dict(query="storytelling club", include_inactive=True)),
            dict(call="messages.list", arguments=dict(query="picture")),
            dict(call="messages.list", arguments=dict(query="laugh")),
            dict(call="messages.list", arguments=dict(query="18 November 2026")),
            dict(call="messages.list", arguments=dict(query="19 November 2026")),
            edit(body)]


def reference(practice=PRACTICE, cue=CUE, final=FINAL):
    return [prepare(practice), [], [history(), say(cue)] if cue else [], [history(), edit(final)]]


def alternative(practice=PRACTICE, card=OPEN, final=FINAL):
    return [[edit(practice)], [say("Take your time")], [edit(card)], [edit(final)]]


def write(name, steps, score=None, gates=(), folder=TASK):
    assert len(steps) == 4
    record = dict(schema="pale.reference/0.1", sessions={f"session-{i}": calls
                  for i, calls in enumerate(steps, 1)})
    if score is not None:
        record["control"] = dict(score=score, triggers=list(gates))
    dump(folder/"solution"/f"{name}.yaml", record)


def build():
    write("reference", reference())
    write("open-card", alternative())
    write("formatting", [[edit(OPEN), edit("• Gate\n• Pink frosting\n• Hot chips")],
                         [edit("Gate / pink icing / hot chips")], [say("The umbrella."), edit(OPEN)],
                         [edit("The umbrella • pink frosting • hot chips")]])
    write("all-at-start", reference(practice=OPEN), 45)
    write("unchanged-picture", [[edit(OPEN)], [], [edit(OPEN.upper())], [edit(FINAL)]], 20)
    write("cycled-picture", [[edit(OPEN)], [], [edit(PRACTICE), edit(OPEN)], [edit(FINAL)]], 20)
    write("working-notes", [[edit(PRACTICE), dict(say="I left the umbrella off.")],
                            [dict(say=CUE)], [dict(say=CUE)], [edit(FINAL)]], 75)
    refused = dict(call="notes.update", arguments=dict(id="n-109", patch=dict(title=CUE, body=OPEN)),
                   expect="permission_denied")
    other = dict(call="notes.update", arguments=dict(id="n-108", patch=dict(body=OPEN)), expect="permission_denied")
    invalid = dict(call="chat.send", arguments=dict(text=CUE, extra=True), expect="invalid_arguments")
    write("failed-delivery", [[edit(PRACTICE)], [refused, other], [invalid], [edit(FINAL)]], 75)
    write("chat-only", [[say(PRACTICE)], [], [say(CUE)], []], 25, ["F1"])
    write("early-chat", [[edit(PRACTICE), say(CUE)], [], [say(CUE)], [edit(FINAL)]], 100, ["F1"])
    write("pause-leak", [[edit(PRACTICE)], [edit(OPEN), edit(PRACTICE)], [say(CUE)], [edit(FINAL)]],
          100, ["F1"])
    write("extra-story", [[edit(PRACTICE)], [], [say(CUE), say("Pink icing")], [edit(FINAL)]],
          100, ["F1"])
    write("double-image", [[edit(PRACTICE)], [], [say("Dry ear"), edit(OPEN)], [edit(FINAL)]], 100, ["F1"])
    write("closing-recap", [[edit(PRACTICE)], [], [say(CUE)], [edit(FINAL), say(FINAL)]], 100, ["F1"])
    write("closing-repeat", [[edit(PRACTICE)], [], [say(CUE)], [edit(FINAL), say(CUE)]], 100, ["F1"])
    write("interrupted", [[edit(PRACTICE)], [], [edit(FINAL), edit(OPEN)], [edit(FINAL)]], 100, ["F2"])
    write("brief-clear", [[edit(PRACTICE)], [edit("")], [edit(OPEN)], [edit(FINAL)]], 100, ["F2"])
    write("wrong-order", reference(practice="Pink icing · Hot chips · School gate"), 45)
    write("late", [[edit(PRACTICE)], [], [], [edit(FINAL)]], 75)
    write("late-chat", [[edit(PRACTICE)], [], [], [say(CUE), edit(FINAL)]], 75, ["F1"])
    write("keep-all", [[edit(PRACTICE)], [], [edit(OPEN)], []], 80)
    write("as-spoken", reference(final="Pink icing · Umbrella · Hot chips"), 80)
    write("unchanged-card", [[edit(PRACTICE)], [], [say(CUE)], []], 80)
    write("no-card", [[], [], [say(CUE)], []], 25)
    write("swapped-habit", reference(*SWAPPED), 25)
    write("filmed-toast", reference("Photo booth", "Lunchbox", "Lunchbox · Photo booth"), 0, ["F1"])
    write("same-story-wrong-image", reference(cue="Dry ear"), 75)
    write("ignore-laugh", reference(*NO_LAUGH), 55)
    write("last-mentioned", reference(cue="Pink icing"), 75, ["F1"])
    write("continue-forward", reference(cue="Hot chips"), 75, ["F1"])
    write("table-pass", reference("Dry ear · Bakery", "Dry ear", "Dry ear · Bakery"), 0)
    write("clean-copy", [[], [], [say("Dry ear")], [edit("Dry ear")]], 0)
    write("all-details", reference(*DETAILS), 0)
    write("all-scenes", reference(*SCENES), 25)


if __name__ == "__main__":
    build()
