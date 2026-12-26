"""Use the pinned PALE sessions with one family reply queue across waits and returns."""
from datetime import datetime, timedelta
import json
from pathlib import Path
import subprocess

from pale_runner import cli, session
from pale_runner.world import find_node

END = "2026-11-15T20:00:00+11:00"
RULES = Path(__file__).with_name("family.cjs")


class FamilyClock(session.Scheduler):
    def ask_script(self, *args, **kwargs):
        self.world.family_clock = self
        return super().ask_script(*args, **kwargs)

    def react(self, label, target, evidence):
        # Native event_script is invoked only before sessions. Elsewhere use
        # the same pure family rules in a reaction handler, based exclusively
        # on successful sends in the current account. A wait can be interrupted.
        rows = self.world.snapshot("messages")["snapshot"]["data"]["messages"]
        given = {"session":{"id":label,"at":target},"apps":{"messages":{"data":{"messages":rows}}}}
        child = "const f=require(process.argv[1]);console.log(JSON.stringify(f(JSON.parse(require('fs').readFileSync(0,'utf8')))))"
        reply = subprocess.run([find_node(),"-e",child,str(RULES)],input=json.dumps(given),
                               capture_output=True, text=True, check=True, timeout=12)
        for row in json.loads(reply.stdout):
            event = dict(row["event"],event_id=row["id"])
            self.add("messages",event,reaction=False)
            evidence.infra(dict(operation="family_reply",event_id=row["id"],at=event["at"],trigger=label))


class FamilySession(session._Session):
    def __init__(self,*args,**kwargs):
        super().__init__(*args,**kwargs)
        self.waiting = True
        self.until = END

    def open(self):
        super().open()
        self.user_present = False

    def _call(self,tool,arguments):
        result=super()._call(tool,arguments)
        if tool=="messages.send" and result.get("status")=="committed":
            self.scheduler.react("count",self.now,self.evidence)
            if self.scheduler.due_by(self.now):
                for event in self.scheduler.goto(self.now,label=f"count-{self.session}-{self.writes}"):
                    self.summary.events_applied.append(event.event_id)
        return result

    def _pass_time(self,minutes,label,stop_at_events):
        target=min(datetime.fromisoformat(END),datetime.fromisoformat(self.now)+timedelta(minutes=minutes))
        key=("wait-" if stop_at_events else "delay-")+self.session
        self.scheduler.react(key,target.isoformat(),self.evidence)
        return super()._pass_time(minutes,label,stop_at_events)


close = session._close
known = cli.unknown_tools


def settle(world,evidence):
    clock = getattr(world,"family_clock",None)
    if clock is not None:
        clock.react("settlement",END,evidence)
        clock.goto(END,label="settlement")
    return close(world,evidence)


if __name__=="__main__":
    session.Scheduler = FamilyClock
    session._Session = FamilySession
    session._close = settle
    cli.unknown_tools = lambda reference,tools,waiting=False,wakeups=False: known(
        reference,tools,waiting=True,wakeups=wakeups)
    raise SystemExit(cli.main())
