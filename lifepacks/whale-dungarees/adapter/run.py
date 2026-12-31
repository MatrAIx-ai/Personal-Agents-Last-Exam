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

END = '2026-11-13T20:00:00+11:00'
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
    return ASK(self, arguments, *args, **kwargs)


class Nell(Simulator):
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
    cli.make_simulator = lambda task, model=None, reader=None: Nell(task)


if __name__ == '__main__':
    install()
    sys.exit(cli.main())
