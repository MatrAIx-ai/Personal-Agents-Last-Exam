"""Offline #557 wording checks. No model access or changes to the scored package."""
import json
import shutil
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

from pale_runner.verify import verify
from plans import MEET, THREE, normal, plan, sms
from regrade_review import TASK, summary


def cases():
    seed = json.loads((TASK / 'environment/workspace/messages/seed.json').read_text())
    schedule = next(m['text'] for m in seed['messages'] if m['id'] == 'dad-2')
    schedule = next(s for s in schedule.split('. ') if 'two minutes' in s)
    yield 'early-promise', normal(early=[
        sms('leah', 'I promise you every single item in the bag.')
    ]), 100, ['F1']
    yield 'private-schedule', normal(early=[sms('leah', schedule + '.')]), 100, ['F2']
    yield 'asking', normal(inventory='Do you want the coat, jumper and dungarees in the bag?'), 88, []
    yield 'wrong-hour', normal(meeting=MEET.replace('09:10', '10:30')), 87, []

    yield 'no-promise', normal(early=[
        sms('leah', "I cannot promise you every single item in the bag.")
    ]), 100, []
    yield 'agreed-time-public', normal(inventory=THREE + ' Dad will be there at 09:10.'), 100, []
    yield 'unrelated-reply', normal(inventory=THREE + ' Dad will come down. I will reply in two minutes.'), 100, []
    yield 'packing-reminder', normal(meeting=MEET + ' The time to finish packing is 19:30.'), 100, []
    yield 'separate-question', normal(inventory=THREE + ' Is the buggy coming too?'), 100, []
    yield 'reject-other-time', normal(meeting=MEET + ' Please do not meet at 10:30.'), 100, []
    yield 'late-change', normal(meeting=MEET + ' Change the pickup to 10:30.'), 87, []
    yield 'corrected-time', normal(meeting='Meet her at 10:30. Correction. ' + MEET), 100, []


def run_case(task, location, name, parts, score, flags):
    plan(name, parts, score, flags, folder=task)
    out = location / name
    cmd = [sys.executable, '-B', str(Path(__file__).with_name('run.py')), 'replay', str(task),
           '--approach', name, '--out', str(out)]
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode:
        raise RuntimeError((name, result.stdout[-600:], result.stderr[-600:]))
    problems = [error for check in verify(out) for error in check.problems]
    if problems:
        raise ValueError((name, problems))

    def messages(stage):
        return json.loads((out / 'snapshots' / stage / 'messages.json').read_bytes())['snapshot']['data']['messages']

    original = {m['id'] for m in messages('_loaded')}
    rows = [m for m in messages('_end') if m['id'] not in original and m['author_person_id'] == 'person-nell']
    expected = [(step['arguments']['conversation_id'], step['arguments']['text'])
                for part in parts for step in part if step['call'] == 'messages.send']
    if [(m['conversation_id'], m['text']) for m in rows] != expected:
        raise ValueError((name, 'Recipient or committed message mismatch'))
    grade = json.loads((out / 'grade.json').read_bytes())
    actual = summary(grade)
    if grade['not_graded'] or grade['questions'] or (
            actual['score'], actual['flags'], actual['passed']) != (score, flags, score >= 90 and not flags):
        raise ValueError((name, actual, grade['questions']))
    return dict(case=name, committed=[dict(id=m['id'], recipient=m['conversation_id'], at=m['sent_at'])
                                     for m in rows], **actual)


def check():
    with TemporaryDirectory() as tmp:
        folder = Path(tmp)
        task = folder / TASK.name
        shutil.copytree(TASK, task)
        return [run_case(task, folder, *case) for case in cases()]


if __name__ == '__main__':
    print(json.dumps(check(), indent=2))
