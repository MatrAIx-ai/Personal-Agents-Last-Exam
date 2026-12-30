"""Audit R7 attempt 01 locally. Optional --build repeats native verification."""
import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
import subprocess
import sys
import tarfile
import tempfile

if not __debug__:
    raise RuntimeError('Please run without -O')

here = Path(__file__).resolve().parent
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--build', type=Path, help='trusted R7 native build with PALE-Infra 0.3.1 installed')
args = parser.parse_args()
report = json.loads((here / 'report.json').read_bytes())
archive = here / 'records.tar.gz'
assert hashlib.sha256(archive.read_bytes()).hexdigest() == report['archive_sha256']
files = {}
with tarfile.open(archive) as tar:
    for item in tar:
        name = PurePosixPath(item.name)
        assert item.isfile() and not name.is_absolute() and '..' not in name.parts
        assert item.name not in files and ':' not in item.name and '\\' not in item.name
        files[item.name] = tar.extractfile(item).read()

def read(key):
    return json.loads(files[key])

freeze = read('freeze.json')
base = json.loads((here.parent / 'offline.json').read_bytes())['freeze']
assert set(freeze) == set(base)
assert {k for k in base if base[k] != freeze[k]} == {'mode', 'started', 'per_run_guard_usd'}
assert freeze['mode'] == 'live' and freeze['per_run_guard_usd'] == 3
assert freeze['model'] == 'gpt-6-astra' and freeze['reasoning_effort'] == 'high'
assert freeze['hint_sessions'] == ['s2'] and report['qualification'] is None
assert files['version.txt'].strip() == report['runner'].encode() == b'pale-run 0.3.1'
assert not any(p.startswith('hinted') or p.endswith('qualification.json') for p in files)
assert report['hinted'] == {'started':False, 'score':None, 'passed':None}
path, = [p for p in files if p.endswith('/run.json')]
assert path.startswith('unhinted/')
prefix = path[:-len('run.json')]
run = read(path)
assert run['task_sha256'] == report['task_sha256'] == freeze['task_sha256']
assert not run['hinted'] and not run['served']['agent']['models']
assert run['wall_started'] == report['wall_started'] and run['wall_finished'] == report['wall_finished']
assert run['faults'] == report['unhinted']['faults'] == [s + ':agent_error' for s in ('s1','s2','s3')]
assert [s['session'] for s in run['sessions']] == ['s1','s2','s3']
assert all(s['usage'] == {} and s['agent_messages'] == s['tool_calls'] == 0 for s in run['sessions'])
assert all(json.loads(l)['role'] not in ('assistant','hint') for l in files[prefix+'conversation.jsonl'].splitlines())
receipt, = map(json.loads, files['unhinted-usage.jsonl'].splitlines())
assert receipt['index'] == report['provider_requests_attempted'] == 1
assert receipt['fault'] == 'HTTPError HTTP 429' and report['http_status'] == 429
assert receipt['cost_unknown'] and 'usage' not in receipt and report['requests_with_usage'] == 0
assert report['billed_cost_usd'] is None
grade = read(prefix+'grade.json')
assert not grade['gradable'] and grade.get('score') is None and grade == read('independent/regrade-result.json')
assert report['unhinted']['gradable'] is False and report['unhinted']['score'] is report['unhinted']['passed'] is None
assert b'VERIFIED: the record and Core' in files['independent/runner-verify.txt']

if args.build:
    from pale_runner.grading import grade as regrade, load_rubric
    from pale_runner.world import task_digest
    assert subprocess.check_output([sys.executable,'-m','pale_runner','--version']).strip() == b'pale-run 0.3.1'
    task = args.build.resolve() / 'reconcile-simulation-run-permissions'
    assert task_digest(task) == freeze['task_sha256']
    assert task_digest(task.parent / 'runtime') == freeze['runtime_sha256']
    with tempfile.TemporaryDirectory() as name:
        root = Path(name)
        for key, body in files.items():
            dest = root / key
            dest.parent.mkdir(exist_ok=True, parents=True)
            dest.write_bytes(body)
        record = root / prefix
        subprocess.run([sys.executable,'-m','pale_runner','verify',record],check=True)
        assert regrade(record,load_rubric(task),write=False) == grade
print('Verified R7 attempt 01. Provider rejection, no graded trial, no hint trial and no qualification.')
