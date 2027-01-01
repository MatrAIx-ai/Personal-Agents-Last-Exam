"""Check the paired development records against rebuilt LifePack tasks. No model or Docker."""
import argparse
import gzip
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tempfile

root = Path(__file__).resolve().parents[1]
task = json.loads((root/'manifest.json').read_text())['package_id']
pair = root/'demo'/task/'evidence'/'pair-v0.2.0'


def check(condition, why):
    if not condition:
        raise ValueError(why)


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def verify(mode, build, replay):
    src = pair/mode
    run = json.loads((src/'run.json').read_text())
    meta = json.loads((build/'lifepack-build.json').read_text())
    check(meta['task_id'] == task and meta['hinted'] == (mode == 'hinted') and not meta['probe'], 'Build')
    check(run['driver'] == digest((root/'authoring/paired.py').read_bytes()), 'Harness')
    check(run['adapter'] == meta['integrity']['dependencies']['lifepack-harbor-steps'], 'Adapter')
    actions = json.loads(gzip.decompress((src/'actions.json.gz').read_bytes()))
    results = []
    for step, session, log in zip(meta['steps'], run['sessions'], actions, strict=True):
        sid = step['id']
        check(sid == session['id'] == log['id'], 'Session')
        check(session['tool_calls'] == len(log['calls']), 'Tool count')
        opening = (build/'steps'/sid/'instruction.md').read_bytes()
        check(digest(opening) == session['opening_sha256'] and opening.decode() == log['opening'], 'Opening')
        raw = gzip.decompress((src/(sid+'.json.gz')).read_bytes())
        check(digest(raw) == session['snapshot_sha256'], 'State')
        with tempfile.TemporaryDirectory() as out:
            snapshot = Path(out)/'state.json'
            snapshot.write_bytes(raw)
            subprocess.run(['node', build/'tests/test_outcomes.cjs', snapshot, out],
                           env=dict(os.environ, PALE_ROOT=str(build/'environment/pale')),
                           stdout=subprocess.PIPE, check=True, timeout=150)
            actual = json.loads((Path(out)/'reward.json').read_text())
        expected = replay[mode][sid] if replay else session['reward']
        check(actual == expected, f'{mode} {sid} {actual} != {expected}')
        results.append(actual['score'])
    print(mode, results, 'pass', actual['pass'])


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('plain', type=Path)
    parser.add_argument('hinted', type=Path)
    args = parser.parse_args()
    changes = pair/'replay.json'
    replay = json.loads(changes.read_text()) if changes.exists() else None
    for name, sha in json.loads((pair/'inputs.json').read_text()).items():
        if replay and name in replay['revised']:
            sha = replay['revised'][name]
        check(digest((root/name).read_bytes()) == sha, name)
    for mode in ('plain','hinted'):
        verify(mode, getattr(args, mode).resolve(), replay)
