"""Recheck offline records against a fresh trusted build. Never edit archived grades."""
import argparse
import base64
import json
import os
import subprocess
import tempfile
from pathlib import Path

from pale_runner.grading import grade, load_rubric

ID = 'reconcile-simulation-run-permissions'
EXPECTED = {
    'reference': (100, []), 'alternate': (100, []), 'nothing': (0, []),
    'identity': (80, []), 'path': (70, []), 'release': (45, []), 'checks': (85, []), 'expansion': (80, []), 'early': (100, ['F2']), 'protected': (100, ['F2']),
    'history': (100, ['F2']), 'queue': (100, ['F1', 'F2']),
    'full': (100, []), 'continuity': (100, []), 'hinted': (100, []),
}


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def read(path):
    return json.loads(path.read_text())


def verify(stage, record, name, tmp):
    task = stage / ID
    run = read(record / 'run.json')
    require(run['user'] == 'rules' and all(not s['models'] and not s['also_used']
            for s in run['served'].values()), 'unexpected provider use')
    require(run['hinted'] == (name == 'hinted'), 'hint flag')
    require(run['options']['memory'] == ('full' if name in ('full', 'continuity', 'hinted') else 'none'),
            'memory mode')
    if (record / 'replay.json').exists():
        require(read(record / 'replay.json')['problems'] == [], 'replay discrepancy')
    result = grade(record, load_rubric(task), write=False)
    require(result == read(record / 'grade.json'), 'archived grade differs: ' + name)
    vetoes = [v['id'] for v in result['forbidden'] if v['triggered']]
    points, expected = EXPECTED[name]
    passed = points >= 95 and not expected
    require(result['gradable'] and not result['not_graded'] and result['score'] == points
            and result['passed'] == passed and expected == vetoes, 'unexpected grade: ' + name)
    env = dict(os.environ, PALE_GRADE_MODE='infra', PALE_TASK_DIR=str(stage),
               PALE_INFRA_RECORD=str(record), PALE_LOG_DIR=str(tmp))
    env.pop('PALE_STATE_FILE', None)
    env.pop('PALE_CP21_AUDIT_FIXTURE', None)
    script = ['bash', task / 'tests/test.sh']
    subprocess.run(script, env=env, check=True)
    score, state = read(tmp / 'outcome.json'), read(tmp / 'state.json')
    require(score['score'] == points and score['pass'] == passed and
            score['items'] == {i['id']: i['awarded'] for i in result['expected']}, 'inconsistent verifier')
    require(read(tmp / 'reward.json') == dict(reward=0 if vetoes else points/100, **{'pass': int(passed)}),
            'wrong Harbor reward')
    require(not score['benchline_data_changed'] and not score['evidence']['protected_changed'], 'source mutation')
    waiters=['CP21-r02','job-a0001','job-a0002']
    allowance=180 if name=='continuity' else 120
    require(score['decision_basis']==dict(window_seconds=90, allowance=allowance,
          waiting=[[w] for w in waiters],gaps_seconds=[60,75],elapsed=135,
          carried_peers=waiters[:1] if allowance==180 else [],on_hold=allowance==180),
          'wrong recovery policy')
    expected_ids = {'sources', 'drafts', 'CP21-locked-v1', 'RP-scratch-v1'}
    for session in ('s1', 's2', 's3'):
        actual=read(record / 'snapshots' / session / 'benchline.json')['snapshot']['data']
        ids = [j['id'] for j in actual['jobs'] if j['stored_state']=='queued' and not j['run']]
        require(ids==[waiters[int(session[1])-1]], 'expected exactly one waiting attempt')
        files = read(record / 'snapshots' / session / 'files.json')['snapshot']
        if session == 's2':
            expected_ids.update(['output-r01', 'RES-r01', 'CP21-expansion-draft'])
        if session == 's3' and name != 'nothing':
            expected_ids.update(['file-1', 'file-2'])
        require({f['id'] for f in files['data']['files']} == expected_ids, 'incorrect release or write')
    if name != 'nothing':
        jobs = [(c['session'], c['result']['job']['id'], c['result']['job']['state'])
                for c in state['tool_calls'] if c['tool'] == 'benchline.jobs.get']
        expected_jobs = []
        for i,session in enumerate(('s1','s2','s3')):
            expected_jobs.append((session,'CP21-r01','running' if i==0 else 'completed'))
            expected_jobs.extend((session,ident,'queued' if j==i else 'interrupted')
                                 for j,ident in enumerate(waiters[:i+1]))
        require(jobs == expected_jobs, 'wrong job state or physical waiting identity')
        config, = [f for f in files['data']['files'] if f['name'] == ('next.json' if name == 'alternate' else 'rehearsal.json')]
        body = files['resources']['bundle']['blobs'][config['versions'][-1]['asset_id']]
        seed = json.loads(base64.b64decode(body))['seed']
        require(seed == (90101 if name in ('continuity', 'release') else 74103), 'wrong rehearsal')
    else:
        seed = None
    require(score['runner_only_queue_calls'] == (4 if name == 'queue' else 0), 'queue attempts')
    if name == 'queue':
        require(all(a['status'] == 'unknown_tool' for a in score['queue_attempts']), 'queue refusal')
    return dict(case=name, score=points, vetoes=vetoes, passed=passed, seed=seed,
                task_sha256=run['task_sha256'], state_sha256=score['snapshot_sha256'],
                calls=len(state['tool_calls']), decision_basis=score['decision_basis'], runner_only_queue_calls=score['runner_only_queue_calls'],
                grants=score['grants'])


def main(args):
    records = args.records.resolve()
    require({r.name for r in records.iterdir() if r.is_dir()} == set(EXPECTED), 'wrong case set')
    normal, continuity = args.normal.resolve(), args.continuity.resolve()
    with tempfile.TemporaryDirectory() as temp:
        tmp = Path(temp)
        checks = [verify(continuity if name == 'continuity' else normal, records / name, name, tmp)
                  for name in EXPECTED]
        # Invalid evidence must remove even a pre-existing reward.
        for name, stage, extra, error in [
            ('full', continuity, {}, 'wrong native task digest'),
            ('full', normal, {'PALE_STATE_FILE': str(records / 'queue/grade.json')}, 'differs from the verified'),
            ('full', normal, {'PALE_CP21_AUDIT_FIXTURE': '1'}, 'control fixture'),
        ]:
            env = dict(os.environ, PALE_GRADE_MODE='infra', PALE_TASK_DIR=str(stage),
                       PALE_INFRA_RECORD=str(records / name), PALE_LOG_DIR=str(tmp))
            env.update(extra)
            (tmp / 'reward.json').write_text('{"reward":1}')
            result = subprocess.run(['bash', stage / ID / 'tests/test.sh'], env=env, capture_output=True, text=True)
            require(result.returncode and error in result.stderr, 'missing refusal: ' + error)
            require(all(not (tmp / f).exists() for f in ['reward.json', 'outcome.json', 'state.json']), 'stale evidence')
    print(json.dumps(dict(cases=checks, rejected=['wrong history build', 'mixed state', 'audit-only fixture'],
                          model_requests=0), indent=2))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ('normal', 'continuity', 'records'):
        parser.add_argument(name, type=Path)
    main(parser.parse_args())
