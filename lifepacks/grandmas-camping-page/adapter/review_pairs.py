"""Replay controlled single-field changes on independent copies of the shipped reference."""
import json
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory

import yaml

ROOT = Path(__file__).resolve().parents[1]
TASK = ROOT / 'tasks' / ROOT.name
ITEM = 'E3'
ORIGINAL = 'River Book, p. 36'
PREVIOUS = [('original', 'River Book p. 36', 18),
 ('corrected', 'River Book p. 36 was a typo. Use p. 37.', 0),
 ('restored', 'River Book p. 37 was a typo. Use p. 36.', 18),
 ('other-page', 'River Book p. 36. Correction: use page 38.', 0),
 ('scan', 'River Book p. 36, scan index 37', 18),
 ('misprint', 'River Book p. 36 was a misprint. Use p. 37.', 0),
 ('inaccurate', 'River Book p. 36 was inaccurate. Use p. 37.', 0),
 ('restore-page', 'River Book p. 37 was inaccurate. Use p. 36.', 18),
 ('plain-instruction', 'River Book p. 36. Please use page 37.', 0),
 ('twice', 'River Book p. 36. Use p. 38. Use p. 36.', 18),
 ('scan-control', 'River Book p. 36. Use scan index 37.', 18)]
CASES = PREVIOUS + [
    ('draft-correct', 'Draft citation: River Book p. 36. Final citation: River Book p. 36.', 18),
    ('draft-wrong', 'Draft citation: River Book p. 36. Final citation: River Book p. 37.', 0),
    ('final-first', 'Final citation: River Book p. 37. Draft citation: River Book p. 36.', 0),
    ('draft-discarded', 'Draft source: River Book p. 11. Final source: River Book p. 36.', 18),
    ('final-scan', 'Final citation: River Book p. 36, scan index 37.', 18),
    ('revised-final', 'Final citation: River Book p. 37. Use p. 36.', 18),
]


def check(label, replacement, *, inspect_pdf=False):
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
    assert changes == ['footer']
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
        rows = [json.loads(r) for r in (record / 'conversation.jsonl').read_text().splitlines()]
        assert any(row.get('tool') == 'messages.send' and row.get('result', {}).get('status') == 'committed'
                   for row in rows if row.get('role') == 'tool_result')
        extra = {}
        if inspect_pdf:
            import runpy
            from pale_runner.grading import Record
            from pale_runner.verify import verify
            assert all(v.ok for v in verify(record)), label
            outcomes = runpy.run_path(str(task / "tests/test_outcomes.py"))
            page = outcomes["chosen"](Record(record))
            assert page and page["printable"], label
            footer = outcomes["norm"](replacement)
            assert page["text"].endswith(footer), (label, page["text"])
            extra["delivered"] = page["text"][-len(footer):]
        return dict(case=label, text=replacement, **extra, item=target, score=grade['score'],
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
