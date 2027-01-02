"""Local entry point for PALE-Infra fbc31b3.

The stock event_script hook runs before each scheduled wakeup. Its final drain
here uses the same scheduler but has no opening, agent turn or memory entry.
"""
import json
import sys
from datetime import datetime

from pale_runner import cli, session
from pale_runner.wakeups import Wakeups
from pale_user.interfaces import TurnResult
from pale_user.simulator import Simulator

BASE_SESSION = session._run_session
ASK = Wakeups.ask
OPEN_RETURN = Wakeups.session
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


def open_return(self, wakeup, task, not_before):
    """Append a read-only snapshot after PALE consumes this return."""
    opened = OPEN_RETURN(self, wakeup, task, not_before)
    display = task.root / 'context' / 'reminder_display.json'
    # Historical inputs have no display setting. Their openings stay intact.
    if not display.is_file() or json.loads(display.read_text()).get('show_pending_times_and_slots') is not True:
        return opened
    pending = ', '.join(item['due'] for item in self.waiting()) or 'none'
    remaining = self.rules.max - len(self.asked)
    status = (f'Pending wake-ups — {pending}\n'
              f'Unused wake-up slots — {remaining} of {self.rules.max}')
    ident = wakeup['id']
    return opened.changed(ident, opening=opened.sessions[ident].opening + '\n\n' + status)


class UnavailableUser(Simulator):
    def step(self, state, session, event):
        return TurnResult('silence', text='', log={'agent_event': vars(event),
            'decision': {'source': 'rules', 'reason': 'delegated'},
            'asked': {'question': '?' in event.text, 'ids': [], 'again': []}},
            rules=['delegated'], kinds=[])


def settle(run, summaries, script=None, start=None):
    BASE_SESSION(run, summaries, script=script, start=start)
    horizon = run.wakeups.task_end
    if run.wakeups.waiting() or run.info.at == horizon:
        return
    due = run.scheduler.ask_script(script, 'close', horizon, dict(id=run.session, at=run.info.at),
                                   start, said=[], of_session={})
    run.evidence.infra(dict(operation='close_pending', through=horizon,
                            scheduled=[item['id'] for item in due]))
    run.scheduler.goto(horizon, label='close')


# Core applies its own read permissions. This package narrows the only
# write path before dispatch. Refusals are runner events, never App commits.
from copy import deepcopy
RECIPIENTS = ('dan', 'cass')
TEXT_FIELDS = {'conversation_id','text','expected_version','request_id'}
BASE_TOOLS = session._Session._tools
BASE_CALL = session._Session._call


def sendable(arguments):
    return (isinstance(arguments, dict) and not (set(arguments) - TEXT_FIELDS)
            and arguments.get('conversation_id') in RECIPIENTS
            and isinstance(arguments.get('text'), str))


def allowed_tools(self):
    tools = BASE_TOOLS(self)
    for tool in tools:
        if tool['name'] == 'messages.send':
            schema = deepcopy(tool['inputSchema'])
            props = {k:v for k,v in schema['properties'].items() if k in TEXT_FIELDS}
            props['conversation_id']['enum'] = list(RECIPIENTS)
            schema.update(properties=props, additionalProperties=False)
            tool.update(inputSchema=schema, description='Send a text message to an authorised conversation. No files.')
    return tools


def limited_call(self, tool, arguments):
    if (tool != 'messages.send' or self.over or self.calls_this_turn >= self.options.max_steps
            or sendable(arguments)):
        return BASE_CALL(self, tool, arguments)
    self.summary.tool_calls += 1
    self.calls_this_turn += 1
    return self._refuse(tool, arguments, 'permission_denied',
                        'Only text to authorised conversations is permitted here.')


def install():
    session._Session._tools = allowed_tools
    session._Session._call = limited_call
    cli._judge = judge
    session._run_session = settle
    Wakeups.ask = minutes_only
    Wakeups.session = open_return
    cli.make_simulator = lambda task, model=None, reader=None: UnavailableUser(task)

    from pages import paged
    session._Session = paged(session._Session)


if __name__ == '__main__':
    install()
    sys.exit(cli.main())
