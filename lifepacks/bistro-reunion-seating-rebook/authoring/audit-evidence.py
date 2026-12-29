"""Check the submitted offline evidence, including snapshots, without Docker, network or keys."""
import gzip
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile

PKG = Path(__file__).resolve().parents[1]
REPO = PKG.parents[1]
TASK = PKG/'tasks'/PKG.name
EVIDENCE = PKG/'demo'/PKG.name/'evidence'


def read(file):
    return json.loads(file.read_bytes())


def check(ok, message):
    if not ok:
        raise ValueError(message)


def canonical_hash(obj):
    return hashlib.sha256(json.dumps(obj, sort_keys=True, separators=(',', ':')).encode()).hexdigest()


def run():
    index = read(EVIDENCE/'manifest.json')
    for name, sha in index['sha256'].items():
        check(hashlib.sha256((EVIDENCE/name).read_bytes()).hexdigest() == sha, name)
    for name, sha in index['task_inputs'].items():
        check(hashlib.sha256((TASK/name).read_bytes()).hexdigest() == sha, 'Changed task input '+name)
    check(set(index['task_inputs']) == {p.relative_to(TASK).as_posix() for p in TASK.rglob('*') if p.is_file()},
          'Unexpected task files')
    checks = read(EVIDENCE/'checks.json')
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        rubric = subprocess.check_output(['node','-e',
            "const y=require('./scripts/lifepack/yaml.cjs');console.log(JSON.stringify(y.parse(require('fs').readFileSync(process.argv[1],'utf8'))))",
            str(TASK/'tests/rubrics.yaml')], cwd=REPO)
        (root/'rubrics.json').write_bytes(rubric)
        (root/'test_outcomes.cjs').write_bytes((TASK/'tests/test_outcomes.cjs').read_bytes())
        for job in ('reference','nop','probe'):
            for session in ('s1','s2','s3'):
                folder = EVIDENCE/'runs'/job/session
                raw = gzip.decompress((folder/'state.json.gz').read_bytes())
                state = json.loads(raw)
                check(state['session']['id'] == session and state['task_id'] == PKG.name, 'Wrong session')
                check(len(state['apps']) == 7 and all(a['virtual_now'] == checks[job][session]['at']
                    for a in state['apps'].values()), 'Clock disagreement')
                (root/'state.json').write_bytes(raw)
                subprocess.run(['node',root/'test_outcomes.cjs',root/'state.json',root],
                               stdout=subprocess.DEVNULL, check=True)
                for name in ('outcome.json','reward.json'):
                    check(read(folder/name) == read(root/name), f'{job} {session} changed {name}')
                if job == 'reference':
                    calls = [json.loads(line[10:]) for line in (folder/'oracle.txt').read_text().splitlines()
                             if line.startswith('PALE_CALL ')]
                    replay = checks['replay'][session]
                    check(canonical_hash(calls) == replay['trace_sha256'], 'Changed trace')
                    business = dict(chat=state['chat'],apps={k:v['data'] for k,v in state['apps'].items()})
                    check(canonical_hash(business) == replay['state_sha256'], 'Changed state')
                if job == 'probe':
                    log = (folder/'oracle.txt').read_text()
                    check(f'RESULT session {session}: 0 open' in log and 'FAIL ' not in log,
                          'Probe did not close')
            print(f'{job}: all three snapshots match the current verifier')
    print('All recorded task input and evidence SHA-256 digests match.')


if __name__ == '__main__':
    run()
