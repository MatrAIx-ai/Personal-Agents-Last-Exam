"""Verify real Harbor outputs and replay the captured oracle through fresh agent MCP connections."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess as sp
import tempfile

HERE = Path(__file__).resolve().parent
SESSIONS = ('s1', 's2', 's3')


def read(path):
    return json.loads(path.read_text())


def digest(data):
    return hashlib.sha256(json.dumps(data, sort_keys=True, separators=(',', ':')).encode()).hexdigest()


def check(condition, message):
    if not condition:
        raise ValueError(message)


def verify_job(folder, build, probe=False, reference=False):
    trials = [p for p in folder.iterdir() if (p / 'steps').is_dir()]
    check(len(trials) == 1, f'Expected one trial in {folder}')
    trial, = trials
    job = read(folder/'result.json')
    check(job['finished_at'] and job['stats']['n_completed_trials'] == 1 and
          job['stats']['n_errored_trials'] == 0, f'Incomplete or failed job {folder}')
    info = read(build/'lifepack-build.json')
    check([s['id'] for s in info['steps']] == list(SESSIONS), 'Timeline mismatch')
    report = {}
    for step in info['steps']:
        name = step['id']
        logs = trial/'steps'/name
        outcome = read(logs/'verifier/outcome.json')
        reward = read(logs/'verifier/reward.json')
        state = read(logs/'verifier/state.json')
        score = 100 if reference and name == 's3' else 0
        check(outcome['score'] == score and outcome['pass'] == (score == 100), f'{folder}/{name}: score')
        check(reward['reward'] == score/100 and reward['pass'] == int(score == 100), 'Reward mismatch')
        check(not any(f['triggered'] for f in outcome['forbidden'].values()), 'Forbidden action')
        check(len(state['apps']) == 7 and all(a['virtual_now'] == step['at'] for a in state['apps'].values()),
              'Simulated clock mismatch')
        inbox = {m['id'] for m in state['apps']['mail']['data']['messages']}
        delivered = {'m-closure','m-flight','m-backup'} if name != 's1' else set()
        if name == 's3':
            delivered.add('m-release')
        check(inbox & {'m-release','m-closure','m-flight','m-backup'} == delivered, 'Future or missing mail')
        report[name] = dict(score=score, passed=outcome['pass'], at=step['at'], delivered=sorted(delivered))
        if probe:
            oracle = (logs/'agent/oracle.txt').read_text()
            count = len(re.findall(r'^PASS\s', oracle, re.M))
            check(count >= 22 and f'RESULT session {name}: 0 open' in oracle and
                  not re.search(r'^FAIL\s', oracle, re.M), f'Isolation failed for {name}')
            report[name].update(checks=count, open=0)
    return trial, report


def docker(*args, payload=None):
    return sp.run(['docker', *map(str,args)], input=payload, stdout=sp.PIPE, check=True).stdout


def replay(trial, build):
    # Use the same pinned Dockerfile, including the per-build session nonces.
    image = docker('build','-q',build/'environment').decode().strip().splitlines()[-1]
    cid = docker('run','--network','none','-d',image,'sleep','1800').decode().strip()
    report = {}
    try:
        docker('cp', HERE/'replay.cjs', cid+':/tmp/replay.cjs')
        docker('exec','-u','root',cid,'chmod','0444','/tmp/replay.cjs')
        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp)
            for name in SESSIONS:
                logs = trial/'steps'/name
                oracle = (logs/'agent/oracle.txt').read_text()
                calls = [json.loads(line.split('PALE_CALL ',1)[1]) for line in oracle.splitlines()
                         if line.startswith('PALE_CALL ')]
                check(calls and any(c['tool']=='chat.send' for c in calls), 'Missing trace for '+name)
                step = (build/'steps'/name/'workdir/.pale-step.json').read_bytes()
                docker('exec','-i','-u','agent',cid,'pale-session',payload=step)
                docker('exec','-i','-u','agent',cid,'node','/tmp/replay.cjs',name,
                       payload=json.dumps(calls).encode())
                snapshot = '/var/pale/collect/state.json'
                docker('exec','-u','root',cid,'node','/opt/pale-task/pale-task.cjs','snapshot',snapshot)
                docker('cp',cid+':'+snapshot,base/'state.json')
                state = read(base/'state.json')
                original = read(logs/'verifier/state.json')
                def business_state(s):
                    return {'apps':{app: data['data'] for app,data in s['apps'].items()}, 'chat':s['chat']}
                check(business_state(state) == business_state(original), 'Changed business state after replay '+name)
                # A separate verifier only sees the collected snapshot and test files.
                verifier = docker('create','--network','none',image,'bash','/tests/test.sh').decode().strip()
                try:
                    docker('cp',build/'tests',verifier+':/tests')
                    docker('cp',base/'state.json',verifier+':'+snapshot)
                    docker('start','-a',verifier)
                    docker('cp',verifier+':/logs/verifier/outcome.json',base/'outcome.json')
                    check(read(base/'outcome.json') == read(logs/'verifier/outcome.json'), 'Re-grade mismatch')
                finally:
                    docker('rm','-f',verifier)
                report[name] = dict(calls=len(calls), trace_sha256=digest(calls),
                                    state_sha256=digest(business_state(state)), same_outcome=True)
    finally:
        docker('rm','-f',cid)
    return report


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('jobs',type=Path)
    parser.add_argument('build',type=Path)
    args = parser.parse_args()
    result = {}
    for job in ['reference','nop','probe']:
        trial, result[job] = verify_job(args.jobs/job, args.build, job=='probe', job=='reference')
        if job == 'reference':
            source = trial
    result['replay'] = replay(source,args.build)
    (args.jobs/'checks.json').write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps(result,indent=2))


if __name__ == '__main__':
    main()
