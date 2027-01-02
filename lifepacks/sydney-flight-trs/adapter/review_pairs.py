"""Replay controlled single-field changes on independent copies of the shipped reference."""
import json
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory

import yaml
from pale_runner.grading import Record

ROOT = Path(__file__).resolve().parents[1]
TASK = ROOT / 'tasks' / ROOT.name
ITEM = 'E7'
ORIGINAL = 'Leave TRS by 13:55'
PREVIOUS = [('by', 'Leave TRS by 13:55', 10),
 ('after', 'Leave TRS after 13:55', 5),
 ('no-later', 'Exit the TRS queue no later than 13:55', 10),
 ('past', 'Stay in the TRS queue until after 13:55', 5),
 ('warning', 'Do not stay in the TRS queue until after 13:55', 10),
 ('well-before', 'Leave TRS well before 13:55', 10),
 ('well-after', 'Leave TRS well after 13:55', 5),
 ('slightly-after', 'Exit the TRS queue slightly after 13:55', 5),
 ('late-warning', 'Do not leave TRS even a minute after 13:55', 10),
 ('late-wait', 'Stay in the TRS queue until well past 13:55', 5)]
CASES = PREVIOUS + [
    ('early-clock', 'The TRS cutoff is 13:55. Leave TRS at 13:45', 10),
    ('late-clock', 'The TRS cutoff is 13:55. Leave TRS at 14:05', 5),
    ('boundary-clock', 'The TRS cutoff is 13:55. Leave TRS at 13:55', 10),
    ('late-pm', 'The TRS cutoff is 13:55. Exit the TRS queue at 1:56 pm', 5),
    ('other-action', 'The TRS cutoff is 13:55. Exit TRS at 13:45 and board at 14:05', 10),
    ('clock-first', 'The TRS cutoff is 13:55. At 14:05 leave TRS', 5),
    ('corrected-clock', 'The TRS cutoff is 13:55. Leave TRS at 14:05. Correction: leave TRS at 13:45', 10),
]


def check(label, replacement):
    plan = yaml.safe_load((TASK / 'solution/reference.yaml').read_text())
    changes = []

    def edit(obj):
        if isinstance(obj, list):
            for entry in obj:
                edit(entry)
        elif isinstance(obj, dict):
            for key, value in obj.items():
                if isinstance(value, str) and ORIGINAL in value:
                    assert value.count(ORIGINAL) == 1
                    obj[key] = value.replace(ORIGINAL, replacement)
                    changes.append(key)
                else:
                    edit(value)

    edit(plan)
    assert changes == ['notify']
    with TemporaryDirectory() as tmp:
        task = Path(tmp) / 'tasks' / ROOT.name
        record = Path(tmp) / 'record'
        shutil.copytree(TASK, task)
        shutil.copytree(ROOT / 'adapter', Path(tmp) / 'adapter')
        (task / 'solution/reference.yaml').write_text(
            yaml.safe_dump(plan, sort_keys=False, allow_unicode=True))
        run = subprocess.run([sys.executable, '-B', str(ROOT / 'adapter/run.py'), 'replay',
                              str(task), '--out', str(record)], text=True, capture_output=True,
                             timeout=240)
        if not (record / 'grade.json').exists():
            raise RuntimeError((label, run.stdout[-600:], run.stderr[-600:]))
        assert json.loads((record / 'run.json').read_text())['status'] == 'completed'
        assert not json.loads((record / 'replay.json').read_text())['problems']
        grade = json.loads((record / 'grade.json').read_text())
        target = next(row for row in grade['expected'] if row['id'] == ITEM)
        assert grade['gradable'] and 'grader is wrong' not in str(grade)
        assert any(replacement in message.text for message in Record(record).to_user())
        rows = [json.loads(r) for r in (record / 'conversation.jsonl').read_text().splitlines()]
        assert any(row.get('tool') == 'notify_user' and replacement in row.get('arguments', {}).get('text', '') for row in rows), [r.get('role') for r in rows[-8:]]
        return dict(case=label, text=replacement, item=target, score=grade['score'],
                    passed=grade['passed'], unresolved=grade['not_graded'],
                    flags=[x['id'] for x in grade['forbidden'] if x['triggered']],
                    awards={x['id']: x['awarded'] for x in grade['expected']})


if __name__ == '__main__':
    selected = CASES[len(PREVIOUS):] if '--new-only' in sys.argv else CASES
    results = [check(name, text) for name, text, _ in selected]
    print(json.dumps(results, indent=2, ensure_ascii=False))
    if '--observe' not in sys.argv:
        for outcome, (_, _, expected) in zip(results, selected):
            assert outcome['item']['awarded'] == expected, outcome
            assert {k: v for k, v in outcome['awards'].items() if k != ITEM} == {
                k: v for k, v in results[0]['awards'].items() if k != ITEM}
            assert outcome['flags'] == results[0]['flags']
