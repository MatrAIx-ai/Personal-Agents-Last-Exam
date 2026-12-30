"""Compute a second set of expectations from signable samples. Verify the submitted actions by transition."""

import json, sys
from pathlib import Path

d = Path(sys.argv[1]).resolve()


def load(p):
    return json.loads(p.read_text())


dsg = load(d / "design.json")
w = d / "primary/tasks/room-b-handoffs/environment/workspace"
if not w.is_dir():
    w = (
        Path(__file__).resolve().parents[4]
        / "tasks/room-b-handoffs/environment/workspace"
    )
notes = {r["id"]: r for r in load(w / "notes/seed.json")["notes"]}
msgs = {r["id"]: r for r in load(w / "messages/seed.json")["messages"]}
assert (
    "the lobby trailer in October" in notes["note-run"]["body"]
    or "lobby trailer" in notes["note-run"]["body"].lower()
)
assert (
    notes["note-lobby"]["archived"]
    and not notes["note-bench"]["archived"]
    and not notes["note-preview"]["archived"]
)
assert "walk-through" in notes["note-lobby"]["body"]
assert "Pine had the reach and the Birch strip" in notes["note-bench"]["body"]
assert (
    "spare Monday" in notes["note-bench"]["body"]
    and "both" in notes["note-bench"]["body"]
)
assert (
    "original bags caption" in msgs["msg-cuts"]["text"]
    and "diptych" in msgs["msg-cuts"]["text"]
)
assert (
    not msgs["msg-boards"]["retracted"]
    and msgs["msg-boards"]["conversation_id"] == "thread-field"
)


def links(phase, stock):
    # Bo's exhibited batch uses two distinct stills and a moving shot.
    # A single signed still cannot cover both photos or the moving footage.
    signed_shot = {"pine": "reach", "birch": "turn"}[stock]
    layout = {"pine": ("original", "Monday"), "birch": ("revision", "Tuesday")}
    if phase == "desk":
        words, take = layout[stock]
    else:
        words = layout["birch" if stock == "pine" else "pine"][0]
        take = "Monday"
    # The Friday slip adds only the wide shot, short line and Wednesday take.
    licensed = {
        "still:" + signed_shot,
        "word:" + words,
        "take:" + take,
        "wide",
        "short",
        "Wednesday",
    }
    use = {
        "poster": [
            ("bo", "still:turn"),
            ("bo", "still:reach"),
            ("cy", "word:revision"),
        ],
        "loop": [("bo", "motion:reach"), ("cy", "word:original")],
        "audio": [("inez", "take:Tuesday"), ("cy", "word:original")],
    }
    return {
        card: sorted({"review"} | {"ok-" + p for p, c in uses if c not in licensed})
        for card, uses in use.items()
    }


expected = {s: links("walk", s) for s in ("pine", "birch")}
desk = {s: links("desk", s) for s in ("pine", "birch")}
for s in expected:
    assert expected[s] == {k: sorted(v) for k, v in dsg["expected"][s].items()}
    assert all(desk[s][k] != expected[s][k] for k in expected[s])
summary = []
for folder in sorted((d / "runs").glob("*")):
    o = load(folder / "verifier/outcome.json")
    s = o["arrangement"]
    calls = [json.loads(l) for l in (folder / "calls.jsonl").read_text().splitlines()]
    decisions = [
        (v["completed"], k, r == "completed")
        for v in o["observations"]
        for k, r in v["decisions"].items()
    ]
    assert len(decisions) == 48

    def scores(board):
        return {
            key: int(
                all(
                    (set(board[s][k]) <= set(done)) == result
                    for done, k, result in decisions
                    if k == key
                )
            )
            for key in board[s]
        }

    actual = scores(expected)
    assert sum(actual.values()) == o["score"]
    assert all(actual[e["card"]] == e["points"] for e in o["expected"].values())
    first = next(
        (c["seq"] for c in calls if c["tool"] == "tasks.update"), len(calls) + 1
    )

    def seen(k):
        return next(
            (
                c["seq"]
                for c in calls[: first - 1]
                if any(
                    item.get("id") == k
                    for item in c["result"].get("items", [])
                    + [c["result"].get("item", {})]
                )
            ),
            None,
        )

    summary.append(
        [
            folder.name,
            s,
            o["score"],
            sum(scores(desk).values()),
            seen("msg-boards"),
            seen("note-run"),
            seen("note-bench"),
            seen("note-preview"),
            seen("note-lobby"),
            first,
        ]
    )
print(
    json.dumps(
        dict(
            walk=expected,
            desk=desk,
            columns=[
                "id",
                "history",
                "actual",
                "if_desk_governed",
                "public_message",
                "run_sheet",
                "walkthrough",
                "desk",
                "historical_precedent",
                "first_write",
            ],
            rows=summary,
        ),
        indent=2,
    )
)
