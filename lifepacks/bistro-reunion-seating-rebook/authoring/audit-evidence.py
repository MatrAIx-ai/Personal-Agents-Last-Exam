"""Check the recorded evidence, including snapshots, without Docker, network or keys."""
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


def audit_models(index, root):
    batch = index['model_batch']
    runs = read(EVIDENCE/'model-index.json')
    check(runs == batch['attempts'], 'Attempt list differs from manifest')
    validation = [entry for entry in runs if entry['role'] == 'validation']
    check({e['task_revision'] for e in validation} == {index['tested_revision']}, 'Mixed revisions')
    freezes = set()
    first_state = set()
    trial_ids = set()
    tool_sets = set()
    protocol = ('The simulated clock is fixed during each session. Polling cannot advance it. '
                'When your work for the current session is done, stop calling tools.')
    for entry in runs:
        base = EVIDENCE/entry['artifacts']
        result = read(base/'result.json')
        check(result['id'] == entry['job_id'] and result['stats']['n_errored_trials'] == entry['infra_errors'],
              'Missing or mislabeled job')
        if entry['role'] != 'validation':
            continue
        check(not entry['infra_errors'] and result['stats']['n_completed_trials'] == 1, 'Invalid trial')
        check(entry['hinted'] == (entry['type'] == 'hinted'), 'Incorrect mode')
        check(entry['trial_id'] not in trial_ids, 'Repeated trial ID')
        trial_ids.add(entry['trial_id'])
        freeze = (base/'freeze.sha256').read_bytes()
        freezes.add(freeze)
        for line in freeze.decode().splitlines():
            digest, name = line.split('  ', 1)
            check(hashlib.sha256((EVIDENCE/entry['agent']/name).read_bytes()).hexdigest() == digest, name)
        replay = read(base/'replay.json')
        responses = []
        count = 0
        for session in ['s1','s2','s3']:
            folder = base/session
            raw = gzip.decompress((folder/'state.json.gz').read_bytes())
            state = json.loads(raw)
            check(state['task_id'] == PKG.name and state['session']['id'] == session, 'Unexpected task')
            business = dict(chat=state['chat'], apps={k:a['data'] for k,a in state['apps'].items()})
            rec = replay[session]
            check(rec['business_state_matches'] and rec['grade_matches'] and
                  rec['state_sha256'] == canonical_hash(business), 'State differs from replay')
            (root/'state.json').write_bytes(raw)
            subprocess.run(['node',root/'test_outcomes.cjs',root/'state.json',root],
                           stdout=subprocess.DEVNULL, check=True)
            for name in ('outcome.json','reward.json'):
                check(read(folder/name) == read(root/name), f"{entry['run_id']} {session} changed {name}")
            rows = list(map(json.loads, gzip.decompress((folder/'trajectory.jsonl.gz').read_bytes()).splitlines()))
            prompt = (EVIDENCE/'builds'/entry['type']/(session+'.md')).read_text()
            check(rows[0]['instruction'].strip() == prompt.strip() and not rows[0]['dry'] and
                  rows[-1]['kind'] == 'finish', 'Unexpected agent input or incomplete trajectory')
            system, sep, _ = prompt.partition('Sonia Alverez writes:')
            check(sep and rows[0]['system'] == system.strip()+'\n\n'+protocol, 'Unexpected system content')
            check(len(rows[0]['tools']) == 36, 'Unexpected tools')
            tool_sets.add(canonical_hash(rows[0]['tools']))
            if session == 's1':
                first_state.add(canonical_hash(rows[0]['chat']['messages']))
                check(len(rows[0]['chat']['messages']) == 1, 'Prior chat leaked into a fresh run')
            outputs = [r for r in rows if r['kind'] == 'response']
            check(outputs and all(r['model'] == batch['model'] and r['status'] == 'completed'
                                  for r in outputs), 'Model or response status mismatch')
            check(len(outputs) <= batch['budget']['responses_per_session'], 'Response budget exceeded')
            check(all(r['usage']['output_tokens'] <= batch['budget']['max_output_tokens_per_response']
                      for r in outputs), 'Output budget exceeded')
            responses.extend(outputs)
            calls = sum(len(r['batch']) for r in rows if r['kind'] == 'calls')
            observations = sum(len(r['results']) for r in rows if r['kind'] == 'observations')
            check(calls == observations == rec['calls'] == rec['identical_observations'], 'Missing tool output')
            count += calls
        check(read(base/'s3/outcome.json') == entry['final'], 'Grade mismatch')
        check(count == entry['tool_calls'] and len(responses) == entry['api_responses'], 'Trace count mismatch')
        for field, total in entry['tokens'].items():
            check(sum(r['usage'][field] for r in responses) == total, field)
        check(round(sum(r['estimate_usd'] for r in responses),8) == entry['estimated_usd'], 'Cost mismatch')
        print(entry['run_id'], entry['final']['score'], 'points,', count, 'verified calls')
    check(len(freezes) == len(first_state) == len(tool_sets) == 1, 'Inconsistent builds, prompts or tools')
    plain = [e['final'] for e in validation if not e['hinted']]
    hinted = [e['final'] for e in validation if e['hinted']]
    check(len(plain) == batch['unhinted_n'] and len(hinted) == batch['hinted_n'], 'Missing rollout')
    check(sum(int(r['pass']) for r in plain) == batch['passes'], 'Incorrect pass count')
    mean = sum(r['score'] for r in plain)/len(plain) if plain else None
    check(mean == batch['mean_points'], 'Incorrect mean')
    perfect = any(r['pass'] and r['score'] == 100 for r in hinted)
    eligible = perfect and bool(plain) and not batch['passes']
    check(batch['meets_accepted_numbers'] == (eligible and mean < 50) and
          batch['meets_flagship_numbers'] == (eligible and mean < 30), 'Incorrect qualification')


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
        audit_models(index, root)
    print('All recorded task input and evidence SHA-256 digests match.')


if __name__ == '__main__':
    run()
