"""PALE-Infra 0.3.1 rubric entry points. One same-record verification per grade."""
import json
import os
import subprocess
import tempfile
from pathlib import Path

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
            completed = subprocess.run(cmd, env=env, capture_output=True, text=True, timeout=90)
            if completed.returncode:
                raise ValueError('offline verifier failed: ' + completed.stderr[:500])
            result = json.loads((Path(tmp) / 'outcome.json').read_text())
            if result['assessment'] != 'structured':
                raise ValueError('missing native assessment')
            record._cp21 = result
    return record._cp21


def _points(record, item):
    result = _outcome(record)
    return result['items'][item]


def F1(record):
    return _outcome(record)['F1']


def F2(record):
    return _outcome(record)['F2']


def F3(record):
    # Infra 0.3.1 derives pass solely from a numeric threshold and forbidden
    # flags. Represent the required historical register here only when the
    # score alone would otherwise pass. This does not subtract points.
    result = _outcome(record)
    return result['score'] >= 95 and result['items']['E1'] != 18


def E7(record):
    return _points(record, 'E7')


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


def E6(record):
    return _points(record, 'E6')
