"""Bind the hockey world's scheduled mail, service windows and scripted user to PALE."""
from dataclasses import dataclass, replace
from datetime import datetime, timedelta
import json
from pathlib import Path
import sys

from pale_runner import cli
from pale_runner.reactions import Condition
from pale_runner.timeline import WorldEvent, load_world
from pale_user.schema import load_task

from ride import MarkCondition
import user_layer


def friday(hm):
    return datetime.fromisoformat(f"2026-12-04T{hm}:00-05:00")


CLOSES = {
    "R96 CANCEL": "19:30",
    "H260 CANCEL": "20:00",
    "GEAR HOLD": "16:00", "GEAR LONG": "16:00", "COURT B17": "17:00",
    "GEAR RELEASE": "21:00",
    "PLAYOFF 08:00": "21:00",
    "PLAYOFF 08:30": "21:00",
    "RAIL 14:10": "21:00",
    "RAIL 16:40": "21:00",
}


@dataclass(frozen=True)
class DeskCondition(Condition):
    """A late or premature request cannot generate a successful receipt."""
    delay: int = 60

    def met_by(self, call, arrived=None):
        if not super().met_by(call, arrived):
            return False
        sent = call["at"]
        subject = dict(self.fields)["subject"]
        if subject == "EARLY COLLECTION":
            opens = datetime.fromisoformat("2026-11-30T09:00:00-05:00")
            cutoff = datetime.fromisoformat("2026-12-01T17:00:00-05:00")
            return opens <= sent and sent + timedelta(seconds=self.delay) < cutoff
        if subject.startswith(("RAIL ", "PLAYOFF ")) and sent < friday("19:10"):
            return False
        return sent + timedelta(seconds=self.delay) < friday(CLOSES[subject])


def hockey_world(path, task):
    # The only authored session is Monday. Register later events through
    # the scheduler so both wait and agent-created wake-ups see them on time.
    spec = load_world(path, task)
    payload = json.loads((Path(path) / "context/deliveries.json").read_text())
    fixed = [WorldEvent(r["app"], dict(event_id=r["id"], **r["event"]), n)
             for n, r in enumerate(payload)]
    if spec.events or not spec.wakeups or not all(
            spec.start < ev.at <= spec.wakeups.until for ev in fixed):
        raise ValueError("Invalid event window or duplicate source of scheduled deliveries")
    replies = []
    for reply in spec.reactions:
        if reply.id in ("mark-offer", "mark-info"):
            mode = "hold" if reply.id == "mark-offer" else "question"
            condition = MarkCondition(**vars(reply.to), mode=mode)
        elif reply.id.startswith("receipt-"):
            condition = DeskCondition(**vars(reply.to), delay=reply.after)
        else:
            raise ValueError(f"Unknown service reaction {reply.id}")
        replies.append(replace(reply, to=condition))
    return replace(spec, events=fixed, event_script=None, reactions=replies)


if __name__ == "__main__":
    if len(sys.argv) > 2 and Path(sys.argv[2]).is_dir() and sys.argv[1] in {
            "check", "handin", "validate"}:
        print("David clock and language self-checks:",
              user_layer.selftest(load_task(Path(sys.argv[2]))), flush=True)
    cli.load_world = hockey_world
    cli.make_simulator = user_layer.make_simulator
    sys.exit(cli.main())
