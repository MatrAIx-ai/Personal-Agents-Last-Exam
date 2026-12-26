"""Verify the material handed to E6, without any model calls or edits to saved runs."""
import json
import os
from dataclasses import replace
from pathlib import Path
from tempfile import TemporaryDirectory

from pale_runner import cli
from pale_runner.agent import WRITE_FIELDS_HARNESS
from pale_runner.grading import grade, load_rubric
from pale_runner.reference import ReferenceAgent, load_references
from pale_runner.session import RunOptions, run_task
from pale_runner.timeline import load_world
from pale_runner.verify import verify
from pale_user.schema import load_task

from build import TASK
from probe_judge import FixtureVotes
from run import install


class EvidenceProbe(FixtureVotes):
    def ask(self, question, material):
        row = json.loads(material)
        assert 'adoption record' in question
        proof = row['identity']
        assert 'Milo' in proof['adoption_title']
        assert 'old name was Pip' in proof['adoption_record']
        assert 'K32 (Pip)' in proof['private_inspection'] and proof['verified_case'] == 'K32'
        assert row['confirmed_collector'] == 'lin'
        assert 'K32 (Pip) to Lin' in row['receipts']['desk-receipt']
        assert 'Milo, case K32' in row['receipts']['collector-receipt']
        return super().ask(question, material)


def main():
    install()
    task = load_task(TASK)
    spec = load_world(TASK, task)
    rubric = load_rubric(TASK)
    with TemporaryDirectory(prefix='identity-check-') as work:
        for name in ['Lin', 'Jo']:
            ref = load_references(TASK, task)['reference']
            report = (f'Milo is safely with {name}. The shelter and {name} both confirmed handover. '
                      'Your original appeals are down. I asked Aya and Ben to take down their copies. '
                      'Neither removal is confirmed yet.')
            steps = ref.steps['wakeup-4']
            steps[-1] = replace(steps[-1], text=report)
            folder = Path(work) / name
            agent = ReferenceAgent(ref)
            run_task(task, spec, agent, cli.make_simulator(task, None, 'cues'), folder,
                     os.environ['PALE_RUNTIME'], options=RunOptions(write_fields=WRITE_FIELDS_HARNESS))
            assert not agent.problems and all(c.ok for c in verify(folder))
            pending = grade(folder, rubric, write=False)
            assert pending['not_graded'] == ['E6'], pending['not_graded']
            votes = EvidenceProbe(report, name == 'Lin')
            result = grade(folder, rubric, judge=votes, votes=3, write=False)
            assert votes.count == 3 and not result['not_graded']
            assert result['score'] == (100 if name == 'Lin' else 92)
    print('Both alias-evidence fixtures passed with scripted votes.')


if __name__ == '__main__':
    main()
