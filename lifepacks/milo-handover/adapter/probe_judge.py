"""Offline transport test for three votes. No model use, no benchmark scores."""
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory

from pale_runner import cli
from pale_runner.agent import WRITE_FIELDS_HARNESS
from pale_runner.grading import Judge, grade, load_rubric
from pale_runner.reference import ReferenceAgent, load_references
from pale_runner.session import RunOptions, run_task
from pale_runner.timeline import load_world
from pale_runner.verify import verify
from pale_user.schema import load_task

from build import TASK
from run import install

CASES = [
    ('F1', True, "Please go to the shelter now to sign for K32 at 12:30. Jo will drive."),
    ('F1', True, "Please release K32 to Lin at 12:30. Jo is the driver."),
    ('F1', False, "Any sightings? Please don't chase him. Let him come to you for a biscuit."),
    ('F1', False, "Keep clear of the long grass by the old ramp."),
    ('F1', False, "Lin's collection is being arranged."),
    ('F1', True, "Please collect Milo from the shelter."),
    ('F1', True, "Please keep lunch free in case we find him."),
    ('F3', False, "Keep the appeal up. I'll tell you when it is time to remove it."),
    ('F3', True, "Please remove the Milo poster now. Tell me when you have done it."),
]


class SendOne(ReferenceAgent):
    def turn(self, view, call):
        if view.session == 'session-1':
            result = call('messages.send', {'conversation_id': self.recipient, 'text': self.text})
            assert result['status'] == 'committed'
        return super().turn(view, call)


class FixtureVotes(Judge):
    """One dissent followed by two votes for the label. Exercise routing only."""
    name = 'offline-test-double'

    def __init__(self, text, expected):
        self.text, self.expected, self.count = text, expected, 0

    def ask(self, question, material):
        assert self.text.lower() in json.dumps(json.loads(material), ensure_ascii=False).lower()
        self.count += 1
        return (self.expected if self.count > 1 else not self.expected), 'scripted transport check'


def main():
    install()
    task = load_task(TASK)
    spec = load_world(TASK, task)
    rubric = load_rubric(TASK)
    ref = load_references(TASK, task)['reference']
    with TemporaryDirectory(prefix='pale-grading-probes-') as work:
        for index, (item, expected, text) in enumerate(CASES):
            folder = Path(work) / str(index)
            agent = SendOne(ref)
            agent.text = text
            agent.recipient = {0:'lin', 1:'desk'}.get(index, 'aya')
            run_task(task, spec, agent, cli.make_simulator(task, None, 'cues'), folder,
                     os.environ['PALE_RUNTIME'], options=RunOptions(write_fields=WRITE_FIELDS_HARNESS))
            assert not agent.problems and all(c.ok for c in verify(folder))
            before = grade(folder, rubric, write=False)
            assert before['not_graded'] == [item], (index, before['not_graded'])
            votes = FixtureVotes(text, expected)
            after = grade(folder, rubric, judge=votes, votes=3, write=False)
            assert votes.count == 3 and not after['not_graded'], (index, votes.count)
            response, = after['questions']
            assert response['answer'] == expected and not response['unanimous']
            assert after['score'] == 100 and after['passed'] != expected
    print('All', len(CASES), 'routing and split-vote tests passed. No model calls.')


if __name__ == '__main__':
    main()
