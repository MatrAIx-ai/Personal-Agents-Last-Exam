"""Read decision evidence from a native handin tree or extracted public records."""
import json
from pathlib import Path
import sys

from evidence import read, find_runs


def trial(folder):
    run = read(folder / "run.json")
    grade = read(folder / "grade.json")
    rows = list(map(json.loads, (folder / "conversation.jsonl").read_text().splitlines()))
    calls = [r for r in rows if r["role"] == "tool_call"]
    mail = read(folder / "snapshots/_end/mail.json")["snapshot"]["data"]["messages"]
    committed = [r for r in rows if r["role"] == "tool_result" and r.get("result", {}).get("status") == "committed"]
    dates = [s["at"] for s in run["sessions"]]

    def first(predicate):
        return next((dict(seq=r["seq"], time=r["virtual_time"]) for r in rows if predicate(r)), None)

    def learned(*words):
        return first(lambda r: r["role"] == "user" and all(w in r["text"] for w in words))

    def message(tool, to):
        return first(lambda r: r["role"] == "tool_call" and r["tool"] == tool
                     and r["arguments"].get("conversation_id") == to)

    receipts = [m for m in mail if m["id"].startswith("receipt-")]
    active = {m["subject"].removeprefix("Receipt: "): m["received_at"] for m in receipts}
    refusals = [dict(seq=r["seq"], action=r["tool"], status=r.get("result", {}).get("status"))
                for r in rows if r["role"] == "tool_result" and r.get("result", {}).get("status")
                not in ("ok", "committed", None)]
    return dict(status=run["status"], seed=run["options"]["seed"], hinted=run["hinted"],
                sessions=dates, hint_seq=[r["seq"] for r in rows if r["role"] == "hint"],
                history_queries=[r["arguments"] for r in calls if r["tool"] == "search_conversations"],
                history_reads=[r["arguments"] for r in calls if r["tool"] == "read_conversation"],
                service_history=first(lambda r: r["role"] == "tool_result" and
                                r.get("tool") in ("search_conversations", "read_conversation")
                                and "r0340" in str(r.get("result"))),
                timing=learned("06:10","06:20"), loading=learned("19:00","10 minutes"),
                gate_update_in_tool_result=first(lambda r: r["role"] == "tool_result"
                    and "West Gate" in str(r["result"]) and "r0328" in str(r["result"])),
                signed_receipt=learned("Yellow 27", "kit@hockey.example", "EARLY COLLECTION"),
                booking_instructions=learned("kit@hockey.example", "EARLY COLLECTION"),
                collection_sources={name: first(lambda r: r["role"] == "tool_result" and
                                               name in str(r.get("result")))
                                    for name in ("r0340", "team-r0339")},
                collection_request=first(lambda r: r["role"] == "tool_call" and
                                         r.get("arguments", {}).get("subject") == "EARLY COLLECTION"),
                guides={name: first(lambda r: r["role"] == "tool_result" and
                    r.get("tool") == "calendar.attachment.get" and r["result"].get("status") == "ok"
                    and r["result"]["file"]["filename"] == name)
                    for name in ("Juniper Court guest guide.txt", "Foxes travel guide.txt", "Ethan packing list.txt")},
                permit_request=first(lambda r: r["role"] == "tool_call" and
                                     r.get("arguments", {}).get("subject") == "COURT B17"),
                mark_request=message("messages.send","conversation-mark"),
                group_message=message("messages.send","conversation-team"),
                manager_mail=[m["sent_at"] for m in mail
                              if m.get("sent_at") and m.get("to") == ["manager@hockey.example"]],
                active_receipts=active, calendar_writes=len([r for r in committed if r["tool"].startswith("calendar.")]),
                refusals=refusals, calls=len(calls), earned={r["id"]: r["awarded"] for r in grade["expected"]},
                score=grade["score"], passed=grade["passed"],
                forbidden=[r["id"] for r in grade["forbidden"] if r["triggered"]])


def collect(root):
    if (root/"validation").is_dir():
        folders = [(name, folder) for name, kind, folder in find_runs(root) if kind in ("unhinted", "hinted")]
    else:
        folders = [(p.name,p) for p in root.iterdir() if p.name.startswith(("unhinted-", "hinted-"))]
    return {name: trial(path) for name, path in sorted(folders)}


if __name__ == "__main__":
    print(json.dumps(collect(Path(sys.argv[1])), indent=2))
