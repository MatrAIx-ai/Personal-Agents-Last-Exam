"""Adapter for PALE-Infra 0.3.1. No model access to the user script or outcome checks."""
from datetime import datetime
import json
from pathlib import Path
import sys
from pale_runner import cli, session
from pale_runner.world import World
from airline import deliver
from yue import make_simulator


class SydneyWorld(World):
    """Bridge the App's outbox and capture reminder instants even between scheduled sessions."""
    def apply_event(self, app, event):
        result = super().apply_event(app,event)
        if app == 'paleair':
            deliver(self)
        return result

    def agent_call(self, tool, arguments=None):
        result = super().agent_call(tool,arguments)
        if tool.startswith('paleair.') and result.get('status') == 'committed':
            deliver(self)
        return result

    def advance_all(self,to,label):
        before = datetime.fromisoformat(self.clock('calendar'))
        after = datetime.fromisoformat(to)
        times = ['2026-10-16T09:45:00+11:00','2026-10-16T16:45:00+11:00','2026-10-17T09:45:00+11:00']
        snapshots = [dt for dt in times if before < datetime.fromisoformat(dt) <= after]
        # A task reminder is determined by the event in force when due.
        for target in snapshots:
            self.capture(target,'departure-boundary')
        return super().advance_all(to,label)

    def capture(self,at,kind):
        data = {a:self.snapshot(a)['snapshot']['data'] for a in ('mail','paleair','calendar')}
        self._log(dict(operation=kind,at=at,
                      calendar=data['calendar']['events'],
                      drafts=[x for x in data['mail']['messages'] if x['folder']=='drafts'],
                      active=[s['listing_id'] for t in data['paleair']['trips'] for s in t['segments']
                              if s['status']=='active']))


def main():
    session.World = SydneyWorld
    cli.make_simulator = make_simulator
    return cli.main()


if __name__=='__main__':
    sys.exit(main())
