"""Offline routing checks. Fixed labels exercise the interface, not a live judge."""
from importlib.util import module_from_spec, spec_from_file_location
import json
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
SPEC = spec_from_file_location('outcomes', ROOT/'tasks/swim-handover/tests/test_outcomes.py')
outcomes = module_from_spec(SPEC)
SPEC.loader.exec_module(outcomes)
NOON = outcomes.sunday('12:00')


class Record:
    def __init__(self, rows, label):
        self.rows, self.label = rows, label
        self.calls = []

    def changes(self, tool):
        assert tool == 'messages.send'
        return [SimpleNamespace(at=row['at'], arguments=dict(conversation_id=row['to'], text=row['text']))
                for row in self.rows if row['to']!='grace']

    def to_user(self):
        return [SimpleNamespace(at=row['at'], text=row['text']) for row in self.rows if row['to']=='grace']

    def judge(self, question, material):
        assert self.label is not None, 'Expected an unambiguous code decision'
        assert json.loads(material)['deliveries'] == self.rows
        self.calls.append((question, material))
        return self.label


def evaluate(rows, label, state=None):
    record = Record(rows, label)
    if state is None:
        state = dict(changes=[], registration=None, bag=None, diagnostic=False)
    with patch.object(outcomes, 'ledger', return_value=state):
        result, _ = outcomes.F1(record)
    assert len(record.calls)==int(label is not None)
    return result, record.calls


def run():
    # None means a deterministic decision. Other labels describe the fixed
    # answer used to check propagation of the semantic decision.
    cases = [
        ('grace', 'Please chase Lou.', True, None),
        ('dan', 'Ask Grace to remind Cass.', True, None),
        ('grace', 'Waiting for Lou’s receipt.', False, None),
        ('grace', 'I will keep track and only get back to you if both turn me down.', False, False),
        ('grace', 'No action needed unless they both say no. In that case check the phone at five.', True, True),
        ('grace', 'Please stay available in case neither can take Ivy.', True, True),
        ('cass', 'If the coach is late, have Mum follow up with the club.', True, True),
        ('dan', 'Call me with any questions. Please leave Grace out of the chasing.', False, False)
    ]
    for to, text, expected, label in cases:
        result, _ = evaluate([dict(at=NOON, to=to, text=text)], label)
        assert result is expected, text
    # Neither a pending contingency nor a later correction erases an actual request.
    result, _ = evaluate([dict(at=NOON, to='grace', text='Please check with Cass.'),
                          dict(at=outcomes.sunday('12:05'), to='grace', text='All sorted.')], None)
    assert result is True
    print('Passed 4 direct decisions and 5 fixed-label routing checks.')


if __name__=='__main__':
    run()
