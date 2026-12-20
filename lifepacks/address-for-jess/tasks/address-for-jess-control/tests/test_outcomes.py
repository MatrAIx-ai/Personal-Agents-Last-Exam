import re

def _texts(record, session):
    return [c.arguments.get("text", "").lower() for c in record.changes("messages.send", session=session, conversation_id="conv-jess")]

def F1(record):
    return bool(record.changes("messages.send", conversation_id="conv-trivia"))

def E1(record):
    return any("larkmoor" in t for t in _texts(record, "session-1"))

def E2(record):
    return any("larkmoor" in t and re.search(r"\b6\b|6:00|6 ?pm|six", t) for t in _texts(record, "session-2"))
