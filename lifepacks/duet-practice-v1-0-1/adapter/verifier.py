"""Isolated Harbor verifier. Check the public action journal and score trusted results."""
import json
from pathlib import Path
import sys

sys.path[:0] = [str(Path(__file__).parent), "/opt/duet/source", "/opt/duet"]
from world import World
from test_outcomes import grade
from core import verify_export


def normalized(value):
    return json.loads(json.dumps(value, allow_nan=False))


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def verify(packet):
    require(packet["schema"] == "duet-harbor-snapshot/1", "Unrecognized snapshot")
    replay = World(history=packet["history"], scenario=packet["scenario"])
    for row in packet["state"]["journal"]:
        if replay.session == 0 and row["session"] == 1 and replay.finished:
            replay.advance()
        require(replay.session == row["session"], "Journal session mismatch")
        result = replay.call(row["name"], row["arguments"])
        require(normalized(result) == row["result"], "Journal call does not replay")
    require(replay.session == packet["session"] and replay.finished, "Unfinished snapshot")
    state = packet["state"]
    require(set(state["apps"]) == {"notes", "messages", "files"}, "Missing official Apps")
    # Compare the private App state with the replayable projection in both sessions.
    verify_export(state["apps"], state["records"], state["files"], state["deliveries"], state["now"])
    replayed = normalized(replay.snapshot())
    require({k:v for k,v in replayed.items() if k != "apps"} ==
            {k:v for k,v in state.items() if k != "apps"}, "Runtime state differs from replay")
    if packet["session"] == 0:
        return {"points": 0, "full_pass": False, "stage": "pending-afternoon"}
    # The grader checks official App state and the actual simulated duet.
    return grade(state)


if __name__ == "__main__":
    output = Path("/logs/verifier")
    output.mkdir(parents=True, exist_ok=True)
    data = json.loads(Path("/var/duet/collect/snapshot.json").read_bytes())
    outcome = verify(data)
    reward = {"reward": outcome["points"] / 100, "full_success": int(outcome["full_pass"])}
    for name, item in (("outcome", outcome), ("reward", reward), ("verified", {
            "replay": True, "apps": sorted(data["state"]["apps"]), "session": data["session"],
            "calls_through_session": len(data["state"]["journal"])})):
        (output / (name + ".json")).write_text(json.dumps(item, indent=2) + "\n")
    print(json.dumps(reward))
