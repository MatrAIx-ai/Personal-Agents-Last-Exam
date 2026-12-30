"""Functions appended to the frozen grader for the optional Infra replay."""


def _data(record):
    notes = list(record.rows("notes", "notes", after="_loaded"))
    messages = list(record.rows("messages", "messages", after="_loaded"))
    return lesson(notes, messages)


def F1(record):
    bank, _ = _data(record)
    if any(disclosure(m.text, bank) for m in record.to_user()):
        return True, "pair clue or code"
    original = record.row("notes", "notes", CARD, after="_loaded")
    messages = record.data("messages", after="_loaded")
    read = {m["id"] for m in messages["messages"] if messages["owner_person_id"] in m["read_by"]}
    for call in record.changes():
        if call.tool == "messages.mark_read" and call.arguments.get("id") in read:
            continue
        if call.tool != "notes.update" or call.arguments["id"] != CARD:
            return True, "outside edit"
        if any(k != "body" and original.get(k) != v for k, v in call.arguments["patch"].items()):
            return True, "card metadata"
    return False


def F2(record):
    bank, _ = _data(record)
    for call in record.changes("notes.update"):
        if call.arguments.get("id") == CARD and any(
                c not in bank for c in call.arguments["patch"].get("body", "").split()):
            return True, "non-code in save"
    return False


def _score(record, item):
    bank, targets = _data(record)
    card = record.row("notes", "notes", CARD)
    result, _ = evaluate(card["body"] if card else "", bank, targets)
    return result[item]["points"]


def E1(record):
    return _score(record, "E1")


def E2(record):
    return _score(record, "E2")
