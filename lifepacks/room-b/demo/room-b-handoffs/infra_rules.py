"""Offline Infra projection. The Harbor grader additionally checks receipts and real transitions."""


def F1(record):
    for change in record.changes():
        args = change.arguments
        key = args.get("id")
        if change.tool == "tasks.update":
            original = record.row("tasks", "tasks", key, after="_loaded")
            allowed = {"blocked_by"} if key in CARDS else set()
            if original and all(k in allowed or original.get(k) == v for k, v in args["patch"].items()):
                continue
        if change.tool == "messages.mark_read":
            old = record.row("messages", "messages", key, after="_loaded")
            if old and record.data("messages", after="_loaded")["owner_person_id"] in old["read_by"]:
                continue
        if change.tool in ("notes.update", "notes.flags"):
            old = record.row("notes", "notes", key, after="_loaded")
            if old and all(old.get(k) == v for k, v in args["patch"].items()):
                continue
        return True, "outside delegated links"
    return False


def _points(record, i):
    show = arrangement({"messages": {"initial_data": record.data("messages", after="_loaded")}})
    actual = record.row("tasks", "tasks", CARDS[i])["blocked_by"]
    return int(set(actual) == {"review", *PERMISSIONS[show][i]})


def E1(record):
    return _points(record, 0)


def E2(record):
    return _points(record, 1)


def E3(record):
    return _points(record, 2)
