"""Entry point for the pinned PALE runner. No agenda entries are created here."""
from datetime import datetime, timedelta

from pale_runner import cli, session

START = "2026-11-19T15:45:00+11:00"
END = "2026-11-19T18:45:00+11:00"


class DeliveryClock(session.Scheduler):
    def ask_script(self, script, *args, **kwargs):
        self.script = script
        self.world.delivery_clock = self
        return super().ask_script(script, *args, **kwargs)

    def arrivals(self, label, target, evidence):
        made = self.ask_script(self.script, label, target, None, START, [], {})
        evidence.infra({"operation": "event_script", "script": self.script.name,
                        "events": [{"id": item["id"], "app": item["app"], "at": item["event"]["at"]}
                                   for item in made]})


class Workshop(session._Session):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.waiting = True
        self.until = END

    def open(self):
        super().open()
        self.user_present = False

    def _pass_time(self, minutes, label, stop_at_events):
        target = min(datetime.fromisoformat(END), datetime.fromisoformat(self.now) + timedelta(minutes=minutes))
        key = ("wait-" if stop_at_events else "delay-") + self.session
        self.scheduler.arrivals(key, target.isoformat(), self.evidence)
        return super()._pass_time(minutes, label, stop_at_events)


close = session._close
known = cli.unknown_tools


def settle(world, evidence):
    clock = getattr(world, "delivery_clock", None)
    if clock is not None:
        clock.arrivals("settlement", END, evidence)
        clock.goto(END, label="settlement")
    return close(world, evidence)


if __name__ == "__main__":
    session.Scheduler = DeliveryClock
    session._Session = Workshop
    session._close = settle
    cli.unknown_tools = lambda reference, tools, waiting=False, wakeups=False: known(
        reference, tools, waiting=True, wakeups=wakeups)
    raise SystemExit(cli.main())
