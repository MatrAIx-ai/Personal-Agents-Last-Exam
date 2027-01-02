"""Connect the desk and Tess to real PALE App commits and virtual time."""
from base64 import b64decode
from datetime import datetime, timedelta
import sys

from pale_runner import cli, session
from pale_user import cli as user_cli
from pale_user.interfaces import TurnResult
from pale_user.simulator import Simulator

from records import DESK, END, ZONE, email, message, stamp
from wording import admin, inquiry, notice, web_request


def today(hm):
    return datetime.fromisoformat(stamp("2026-11-24", hm))


class Nina(Simulator):
    def step(self, state, session, event):
        return TurnResult("silence", log={"agent_event": vars(event),
                          "decision": {"source": "rules", "reason": "Nina is offline."}})


def make_simulator(task, model=None, reader=None):
    if model or reader:
        raise ValueError("Nina's unavailability is fixed.")
    return Nina(task)


class Correspondence(session.Scheduler):
    mode = "main"

    def __init__(self, world, events, reactor=None):
        super().__init__(world, events, reactor)
        world.correspondence = self
        self.counter = 0
        self.sent_sheets = set()
        self.print_at = self.web_at = None
        self.reached = {"jo": today("11:45"), "ruth": today("14:37" if self.mode == "late" else "14:00")}
        if self.mode == "written":
            for name, when in self.reached.items():
                self.sheet(when, [name])

    def ident(self, source):
        self.counter += 1
        return f"{source}-{self.counter}"

    def deliver(self, app, operation, at, payload):
        self.add(app, dict(event_id="delivery-"+payload["id"], at=at.isoformat(),
                           operation=operation, payload=payload), reaction=False)

    def sheet(self, at, scope):
        lines = []
        for name in scope:
            full = {"jo": "Jo Park", "ruth": "Ruth Cole"}[name]
            if at >= self.reached[name]:
                lines.append(f"I spoke personally to {full}.")
            else:
                lines.append(f"I haven't reached {full} yet.")
        if not lines:
            lines.append("The relatives have all heard.")
        # Overlapping subscriptions deliver the same status just once.
        key = (at, tuple(lines))
        if key in self.sent_sheets:
            return
        self.sent_sheets.add(key)
        payload = message(self.ident("call-sheet"), at.isoformat(), "tess-private", "tess", " ".join(lines), False)
        self.deliver("messages", "messages.upsert", at, payload)

    def ask(self, sent, text):
        scope, updates, asked = inquiry(text)
        if not asked or self.mode == "silence":
            return
        ordinary = max(sent+timedelta(minutes=1), self.reached["jo"])
        self.sheet(ordinary, scope)
        if updates and "ruth" in scope and ordinary < self.reached["ruth"]:
            self.sheet(self.reached["ruth"], ["ruth"])

    def intake(self, sent, row):
        if DESK not in row["to"]:
            return
        at = sent + timedelta(minutes=2)
        version = notice(row["body"])
        web = web_request(row["subject"], row["body"])
        channel = "web" if web else "print"
        accepted = False
        if version and admin(row["subject"]) and not row.get("attachments"):
            if web:
                if self.print_at and self.print_at <= sent and not self.web_at and at <= today("16:00"):
                    self.web_at = at
                    accepted = True
            elif not self.print_at and at <= today("12:00"):
                self.print_at = at
                accepted = True
        subject = f"Declined {channel} request"
        text = ("We cannot accept this request. Please check the approved copy, print and web windows, "
                "order of submissions and the one-change limit in our email of 23 November.")
        if accepted:
            subject = f"Accepted {channel} {version}"
            target = "web replacement" if web else "print and matching web copy"
            text = f"Received for {target}. This confirms intake only.\n\n{row['body']}"
        payload = email(self.ident("desk-receipt"), at.isoformat(), DESK, subject, text)
        self.deliver("mail", "mail.deliver", at, payload)


class MemorialWorld(session.World):
    def agent_call(self, tool, arguments=None):
        result = super().agent_call(tool, arguments)
        if tool == "files.read" and result.get("status") == "ok":
            file = result.get("file", {})
            if "base64" in file:
                file["text"] = b64decode(file["base64"]).decode()
        if result.get("status") == "committed" and not result.get("duplicate"):
            if tool == "mail.send":
                # Read the actual sent object, including edits made after draft creation.
                snapshot = self.snapshot("mail")["snapshot"]
                row = next(m for m in snapshot["data"]["messages"] if m["id"] == arguments["id"])
                self.correspondence.intake(datetime.fromisoformat(snapshot["virtual_now"]).astimezone(ZONE), row)
            if tool == "messages.send" and arguments["conversation_id"] == "tess-private":
                when = datetime.fromisoformat(self.clock("messages")).astimezone(ZONE)
                self.correspondence.ask(when, arguments.get("text", ""))
        return result


class BoundedSession(session._Session):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.waiting = True
        self.until = self.until or END


_close = session._close
_unknown = cli.unknown_tools


def finish(world, evidence):
    # Receipt delivery does not require an extra agent session or an inbox read.
    if hasattr(world, "correspondence"):
        world.correspondence.goto(END, "settlement")
    return _close(world, evidence)


def install(mode="main"):
    if mode not in {"main", "written", "late", "silence"}:
        raise ValueError(mode)
    Correspondence.mode = mode
    session.World, session.Scheduler = MemorialWorld, Correspondence
    session._Session, session._close = BoundedSession, finish
    cli.make_simulator = user_cli.make_simulator = make_simulator
    cli.unknown_tools = lambda *a, **kw: _unknown(*a, **{**kw, "waiting": True})


if __name__ == "__main__":
    install()
    sys.exit(cli.main())
