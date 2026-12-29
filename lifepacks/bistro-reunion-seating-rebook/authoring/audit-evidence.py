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
    check(set(index['sha256']) == {p.relative_to(EVIDENCE).as_posix() for p in EVIDENCE.rglob('*')
          if p.is_file() and p != EVIDENCE/'manifest.json'}, 'Unexpected evidence files')
    checks = read(EVIDENCE/'checks.json')
    check(checks == read(EVIDENCE/'checks-18.json'), 'Host versions disagree')
    hint = (TASK/'tests/hints.md').read_text().strip()
    for session in ['s1','s2','s3']:
        plain = (EVIDENCE/'builds/normal'/(session+'.md')).read_text()
        hinted = (EVIDENCE/'builds/hinted'/(session+'.md')).read_text()
        check(hint not in plain and hinted.count(hint) == 1 and
              hinted.replace(hint + '\n\n', '') == plain, 'Unexpected hint change in '+session)
    expected_runs = {job + suffix for job in ['reference','nop','probe'] for suffix in ['','-18']}
    check({r['run_id'] for r in index['runs']} == expected_runs, 'Missing Harbor run')
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        rubric = subprocess.check_output(['node','-e',
            "const y=require('./scripts/lifepack/yaml.cjs');console.log(JSON.stringify(y.parse(require('fs').readFileSync(process.argv[1],'utf8'))))",
            str(TASK/'tests/rubrics.yaml')], cwd=REPO)
        (root/'rubrics.json').write_bytes(rubric)
        (root/'test_outcomes.cjs').write_bytes((TASK/'tests/test_outcomes.cjs').read_bytes())
        for entry in index['runs']:
            job = entry['type']
            run_id = entry['run_id']
            base = EVIDENCE/'runs'/run_id
            result = read(base/'result.json')
            check(result['id'] == entry['job_id'] and result['stats']['n_errored_trials'] == 0 and
                  result['stats']['n_completed_trials'] == 1, 'Invalid Harbor result')
            check(read(base/'s3/outcome.json') == entry['final'], 'Final grade does not match index')
            for session in ('s1','s2','s3'):
                folder = base/session
                raw = gzip.decompress((folder/'state.json.gz').read_bytes())
                state = json.loads(raw)
                check(state['session']['id'] == session and state['task_id'] == PKG.name, 'Wrong session')
                check(len(state['apps']) == 7 and all(a['virtual_now'] == checks[job][session]['at']
                    for a in state['apps'].values()), 'Clock disagreement')
                inbox = {m['id'] for m in state['apps']['mail']['data']['messages']}
                arrivals = inbox & {'m-release','m-closure','m-flight','m-backup'}
                check(sorted(arrivals) == checks[job][session]['delivered'], 'Staged mail mismatch')
                (root/'state.json').write_bytes(raw)
                subprocess.run(['node',root/'test_outcomes.cjs',root/'state.json',root],
                               stdout=subprocess.DEVNULL, check=True)
                for name in ('outcome.json','reward.json'):
                    check(read(folder/name) == read(root/name), f'{job} {session} changed {name}')
                score = 100 if job == 'reference' and session == 's3' else 0
                outcome = read(root/'outcome.json')
                check(outcome['score'] == score and outcome['pass'] == (score == 100), 'Unexpected grade')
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
            print(f'{run_id}: all three snapshots match the current verifier')
    print('All recorded task input and evidence SHA-256 digests match.')


if __name__ == '__main__':
    run()
