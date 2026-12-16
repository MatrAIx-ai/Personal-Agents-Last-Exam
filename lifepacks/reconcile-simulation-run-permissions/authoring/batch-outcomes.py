"""PALE-Infra 0.3.1 verification of a model batch, including independent review."""
import json
import os
import subprocess
import tempfile
from pathlib import Path

from pale_runner.grading import JudgeNeeded
from pale_runner.world import task_digest


def _outcome(record):
    record.read.update(['calls', 'conversation', 'app:files', 'app:benchline'])
    if not hasattr(record, '_cp21'):
        tests = Path(__file__).resolve().parent
        if task_digest(tests.parent) != record.summary['task_sha256']:
            raise ValueError('different task version')
        with tempfile.TemporaryDirectory(prefix='cp21-grade-') as tmp:
            env = dict(os.environ, PALE_TASK_DIR=str(tests.parent.parent),
                       PALE_GRADE_MODE='infra', PALE_INFRA_RECORD=str(record.dir.resolve()))
            for name in ['PALE_STATE_FILE', 'PALE_CP21_AUDIT_FIXTURE']:
                env.pop(name, None)
            cmd = ['node', str(tests / 'grade.cjs'), '-', tmp]
            # Only the offline regrader supplies this path, from a reviewer-owned
            # directory outside the run. The Node verifier checks the exported
            # state digest, all five explanations and the quoted evidence.
            if review := env.pop('CP21_REVIEW_FILE', None):
                decision = Path(review).resolve(strict=True)
                if not Path(review).is_absolute() or decision.is_relative_to(record.dir.resolve()):
                    raise ValueError('review must come from the independent reviewer')
                cmd.append(str(decision))
            completed = subprocess.run(cmd, env=env, capture_output=True, text=True, timeout=90)
            if completed.returncode not in (0, 2):
                raise ValueError('offline verifier failed: ' + completed.stderr[:500])
            result = json.loads((Path(tmp) / 'outcome.json').read_text())
            if completed.returncode == 2 and result['assessment'] != 'review-required':
                raise ValueError('missing native assessment')
            if review and result['assessment'] != 'human-reviewed':
                raise ValueError('no independent review was applied')
            record._cp21 = result
    return record._cp21


def _points(record, item):
    result = _outcome(record)
    if result['assessment'] == 'review-required':
        raise JudgeNeeded('Independent item findings required for state ' + result['snapshot_sha256'])
    return result['items'][item]


def F1(record):
    return _outcome(record)['F1']


def F2(record):
    return _outcome(record)['F2']


def E1(record):
    return _points(record, 'E1')


def E2(record):
    return _points(record, 'E2')


def E3(record):
    return _points(record, 'E3')


def E4(record):
    return _points(record, 'E4')


def E5(record):
    return _points(record, 'E5')
