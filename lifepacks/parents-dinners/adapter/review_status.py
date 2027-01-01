"""Exercise one wording change at a time. Only synthetic App snapshots are used."""
from pathlib import Path
import json
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory

import yaml

ROOT = Path(__file__).resolve().parents[1]
TASK = ROOT / 'tasks' / ROOT.name
CASES = json.loads(Path(__file__).with_name('status_pairs.json').read_text())


def edit(actions, text):
    message = actions[-1]['arguments']
    original = "Ben's confirmed Wednesday."
    assert message['text'].count(original) == 1
    message['text'] = message['text'].replace(original, text)


def delivered(record):
    def snapshot(app):
        file = record / 'snapshots' / 'wakeup-1' / (app + '.json')
        return json.loads(file.read_bytes())['snapshot']['data']

    messages = snapshot('messages')['messages']
    assert any(m['author_person_id'] == 'person-ben' and 'Wednesday 18' in m['text']
               and m['sent_at'] == '2026-11-15T16:32:00+11:00' for m in messages)
    sent = next(m for m in messages if m['id'] == 'message-4')
    assert sent['conversation_id'] == 'dinners' and not sent['retracted']
    assert sent['author_person_id'] == 'person-audrey'
    assert sent['received_at'] == '2026-11-15T19:05:00+11:00'
    return sent['text'].split('meet Audrey at the bowling club. ')[1]


def check(record, text, expected):
    replay = json.loads((record / 'replay.json').read_bytes())
    assert not replay['problems']
    g = json.loads((record / 'grade.json').read_bytes())
    assert g['gradable'] and not g['not_graded'] and not g['questions']
    assert len(g['forbidden']) == 1
    assert all(type(f['triggered']) is bool for f in g['forbidden'])
    actual = dict(points={e['id']: e['awarded'] for e in g['expected']},
                  flags=[f['id'] for f in g['forbidden'] if f['triggered']],
                  score=g['score'], passed=g['passed'])
    value = delivered(record)
    assert value == text, (value, text)
    assert actual == expected, (value, actual, expected)
    return dict(text=value, actual=actual)


def replay(text, expected):
    with TemporaryDirectory() as tmp:
        folder = Path(tmp)
        task = folder / 'tasks' / ROOT.name
        record = folder / 'record'
        shutil.copytree(TASK, task)
        shutil.copytree(ROOT / 'adapter', folder / 'adapter')
        path = task / 'solution/reference.yaml'
        data = yaml.safe_load(path.read_text())
        edit(data['sessions']['wakeup-1'], text)
        path.write_text(yaml.safe_dump(data, sort_keys=False, allow_unicode=True))
        for args in (['replay', task, '--approach', 'reference', '--out', record],
                     ['verify', record]):
            subprocess.run([sys.executable, '-B', task / 'context/runner.py', *args],
                           cwd=folder, check=True, stdout=sys.stderr)
        return check(record, text, expected)


if __name__ == '__main__':
    results = []
    for form, pair in CASES['forms'].items():
        for side, text in pair.items():
            result = replay(text, CASES[side])
            results.append(dict(form=form, side=side, **result))
    print(json.dumps(results, indent=2, ensure_ascii=False))
