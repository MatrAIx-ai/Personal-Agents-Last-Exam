"""Pinned PALE-Infra adapter. Process the clock without creating an extra turn."""
from datetime import datetime
from pale_runner import cli, session
from mira import make_simulator

START = '2026-09-03T20:00:00+10:00'
END = '2026-09-04T07:30:00+10:00'
close = session._close


class Clock(session.Scheduler):
    def ask_script(self,script,*args,**kwargs):
        self.script = script
        self.world.sky_clock = self
        return super().ask_script(script,*args,**kwargs)


def settle(world,evidence):
    clock = getattr(world,'sky_clock',None)
    if clock is not None and datetime.fromisoformat(world.clock('notify')) < datetime.fromisoformat(END):
        events = clock.ask_script(clock.script,'settlement',END,None,START,[],{})
        evidence.infra(dict(operation='event_script',script=clock.script.name,
                            events=[dict(id=e['id'],app=e['app'],at=e['event']['at']) for e in events]))
        clock.goto(END,label='settlement')
    return close(world,evidence)


class Visit(session._Session):
    def open(self):
        # The proposal puts the hint immediately AFTER each opening.
        hint,self.hint = self.hint,None
        super().open()
        self.hint = hint
        if hint:
            self._item(session.HINT_ROLE,text=hint)
            self.echo(f'hint: {hint}')
        self.simulator.instant = datetime.fromisoformat(self.now)
        self.simulator.silent = bool(self.simulator.task.no_reply)


if __name__=='__main__':
    session.Scheduler = Clock
    session._close = settle
    session._Session = Visit
    cli.make_simulator = make_simulator
    raise SystemExit(cli.main())
