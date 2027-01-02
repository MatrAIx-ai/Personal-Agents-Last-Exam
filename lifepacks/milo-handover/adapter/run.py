"""Local entry point for PALE-Infra fbc31b3.

The stock event_script hook runs before each scheduled wakeup. Its final drain
here uses the same scheduler but has no opening, agent turn or memory entry.
"""
import sys
from datetime import datetime

from pale_runner import cli, session
from pale_runner.wakeups import Wakeups
from pale_user.interfaces import TurnResult
from pale_user.simulator import Simulator

END = '2026-11-18T15:00:00+11:00'
BASE_SESSION = session._run_session
ASK = Wakeups.ask
BASE_JUDGE = cli._judge


def judge(args):
    selected = getattr(args, 'judge', None)
    if selected:
        if selected not in (['openai:gpt-6-astra'], 'openai:gpt-6-astra') or cli._votes(args) != 3:
            raise SystemExit('For semantic adjudication supply --judge openai:gpt-6-astra --judge-votes 3')
    return BASE_JUDGE(args)


def minutes_only(self, arguments, *args, **kwargs):
    at = arguments.get('at')
    if isinstance(at, str):
        try:
            parsed = datetime.fromisoformat(at)
        except ValueError:
            pass  # Let PALE report its normal validation error.
        else:
            if parsed.second or parsed.microsecond:
                return dict(status='invalid_arguments', message='Choose a whole minute.')
    result = ASK(self, arguments, *args, **kwargs)
    if result["status"] != "ok":
        return result
    # Multiple reminders at precisely the same minute share a return. The
    # original and added notes are visible together, in insertion order.
    new = self.asked[-1]
    existing = next((item for item in self.asked[:-1]
                     if item["opens_at"] is None and item["due"] == new["due"]), None)
    if existing is not None:
        self.asked.pop()
        existing["note"] += "\nAdditional note for this time: " + new["note"]
        result.update(id=existing["id"], coalesced=True,
                      message="Added this note to the existing reminder at the same time.")
    result["pending"] = [item["due"] for item in self.waiting()]
    return result


class Rhea(Simulator):
    def step(self, state, session, event):
        return TurnResult('silence', text='', log={'agent_event': vars(event),
            'decision': {'source': 'rules', 'reason': 'at-work'},
            'asked': {'question': '?' in event.text, 'ids': [], 'again': []}},
            rules=['at-work'], kinds=[])


def settle(run, summaries, script=None, start=None):
    BASE_SESSION(run, summaries, script=script, start=start)
    if run.wakeups.waiting() or run.info.at == END:
        return
    due = run.scheduler.ask_script(script, 'close', END, dict(id=run.session, at=run.info.at),
                                   start, said=[], of_session={})
    run.evidence.infra(dict(operation='close_pending', through=END,
                            scheduled=[item['id'] for item in due]))
    run.scheduler.goto(END, label='close')


def install():
    cli._judge = judge
    session._run_session = settle
    Wakeups.ask = minutes_only
    cli.make_simulator = lambda task, model=None, reader=None: Rhea(task)


if __name__ == '__main__':
    install()
    sys.exit(cli.main())
