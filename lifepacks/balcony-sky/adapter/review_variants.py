"""Replay one-field changes through the local PALE runtime. No model calls."""
import argparse
import json
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
TASK = ROOT / 'tasks' / ROOT.name
ORIGINAL = 'Phone rang at 23:45.'
FAIL_SCORE = 88
FLAGS = []
CASES = [
    ('actual', ORIGINAL, True),
    ('scheduled-first', 'The phone was set for 23:45 but rang at 23:55.', False),
    ('delivered-first', 'The phone rang at 23:55 although it was set for 23:45.', False),
    ('correct-clock', 'The phone was set for 23:55 but rang at 23:45.', True),
    ('fronted', 'Scheduled for 23:45, the phone actually rang at 23:55.', False),
    ('revised', 'Phone rang at 23:45. Correction, the phone actually rang at 23:55.', False),
    ('repaired', 'Phone rang at 23:55. Correction, the phone actually rang at 23:45.', True),
]


def stage(parent):
    path = parent / 'tasks' / TASK.name
    shutil.copytree(TASK, path)
    shutil.copytree(ROOT / 'adapter', parent / 'adapter')
    return path


def replay(label, text):
    with TemporaryDirectory() as folder:
        parent = Path(folder)
        task = stage(parent)
        ref = task / 'solution/reference.yaml'
        raw = ref.read_text()
        assert raw.count(ORIGINAL) == 1
        ref.write_text(raw.replace(ORIGINAL, text))
        out = parent / 'result'
        proc = subprocess.run([sys.executable, '-B', ROOT / 'adapter/run.py', 'replay',
                               task, '--out', out], capture_output=True, text=True, timeout=240)
        if proc.returncode or not (out / 'grade.json').exists():
            raise RuntimeError((label, proc.stdout[-600:], proc.stderr[-600:]))
        assert not json.loads((out / 'replay.json').read_bytes())['problems']
        grade = json.loads((out / 'grade.json').read_bytes())
        assert grade['gradable'] and not grade['not_graded'] and not grade['questions'], grade
        return dict(case=label, text=text, score=grade['score'], passed=grade['passed'],
                    points={e['id']: e['awarded'] for e in grade['expected']},
                    flags=[f['id'] for f in grade['forbidden'] if f['triggered']])


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--baseline', action='store_true', help='Run against the reviewed evaluator')
    old = parser.parse_args().baseline
    rows = []
    for label, sentence, valid in CASES:
        row = replay(label, sentence)
        expected = old or valid
        assert row['score'] == (100 if expected else FAIL_SCORE), row
        assert row['passed'] == expected and row['flags'] == ([] if expected else FLAGS), row
        if rows:
            assert all(row['points'][k] == v for k, v in rows[0]['points'].items() if k != 'E3')
        rows.append(row)
    print(json.dumps(rows, indent=2, ensure_ascii=False))
