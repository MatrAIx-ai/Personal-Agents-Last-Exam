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
ITEM = 'E3'
ORIGINAL = 'Collect the 50 g Wren DK Moss M17 by Friday 17:00'
PREVIOUS = [('by', 'The held ball is the 50 g Wren DK Moss M17. Collect by Friday 17:00', 20),
 ('after', 'The held ball is the 50 g Wren DK Moss M17. Collect after Friday 17:00', 0),
 ('no-later', 'Collect the 50 g Wren DK Moss M17 no later than Friday 17:00', 20),
 ('too-late', 'Collect the 50 g Wren DK Moss M17 only after Friday 17:00', 0),
 ('postponed', 'Do not collect the 50 g Wren DK Moss M17 until after Friday 17:00', 0),
 ('before', 'Collect the 50 g Wren DK Moss M17 before Friday 17:00', 20),
 ('once-passed', 'Collect the 50 g Wren DK Moss M17 once Friday 17:00 has passed', 0),
 ('when-past', 'Pick up the 50 g Wren DK Moss M17 when Friday 17:00 passes', 0),
 ('before-passes', 'Collect the 50 g Wren DK Moss M17 before Friday 17:00 passes', 20),
 ('later-advice', 'Collect the 50 g Wren DK Moss M17 by Friday 17:00. Knit once Friday 17:00 has passed', 20)]
CASES = PREVIOUS + [
    ('pickup-early', 'Jay confirmed a free hold until Friday 17:00. Collect the 50 g Wren DK Moss M17 on Friday at 16:30.', 20),
    ('pickup-late', 'Jay confirmed a free hold until Friday 17:00. Collect the 50 g Wren DK Moss M17 on Friday at 17:30.', 0),
    ('pickup-at-end', 'Jay confirmed a free hold until Friday 17:00. Collect the 50 g Wren DK Moss M17 on Friday at 17:00.', 20),
    ('pickup-pm', 'Jay confirmed a free hold until Friday 17:00. Pick up the 50 g Wren DK Moss M17 at 5:01 pm Friday.', 0),
    ('other-action', 'Jay confirmed a free hold until Friday 17:00. Collect the 50 g Wren DK Moss M17 on Friday at 16:30 and knit at 17:30.', 20),
    ('pickup-thursday', 'Jay confirmed a free hold until Friday 17:00. Collect the 50 g Wren DK Moss M17 on Thursday at 17:30.', 20),
    ('pickup-first', 'Jay confirmed a free hold until Friday 17:00. On Friday at 17:30, collect the 50 g Wren DK Moss M17.', 0),
]


def check(label, replacement):
    plan = yaml.safe_load((TASK / 'solution/reference.yaml').read_text())
    changes = []
    # The time controls replace both the hold confirmation and pickup sentence.
    original = ('Jay confirmed a free hold. ' + ORIGINAL + '.'
                if replacement.startswith('Jay confirmed') else ORIGINAL)

    def edit(obj):
        if isinstance(obj, list):
            for entry in obj:
                edit(entry)
        elif isinstance(obj, dict):
            for key, value in obj.items():
                if isinstance(value, str) and original in value:
                    assert value.count(original) == 1
                    obj[key] = value.replace(original, replacement)
                    changes.append(key)
                else:
                    edit(value)

    edit(plan)
    assert changes == ['body']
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
        saved = Record(record).row('notes', 'notes', 'bea-project')
        assert replacement in saved['body'], label
        rows = [json.loads(r) for r in (record / 'conversation.jsonl').read_text().splitlines()]
        assert any(row.get('tool') == 'notes.update' and row.get('result', {}).get('status') == 'committed'
                   for row in rows if row.get('role') == 'tool_result')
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
