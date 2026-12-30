"""Regrade each completed official run offline against a separately built R6 task.
Usage: python3 regrade.py /trusted /path/to/records /fresh/output
Requires PALE-Infra 0.3.1, Node 22 and the frozen R6 build. No API calls.
"""
from pathlib import Path
import subprocess as sp
import os, sys, json, hashlib
from pale_runner.grading import grade, load_rubric
from pale_runner.world import task_digest

if not __debug__:
    raise RuntimeError('Assertions must be enabled')
stage, root, dest = [Path(p).resolve() for p in sys.argv[1:]]
dest.mkdir(parents=True, exist_ok=False)
task = stage / 'reconcile-simulation-run-permissions'


def read(p):
    return json.loads(p.read_bytes())


def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


lock = read(root/'freeze.json')
assert task_digest(task) == lock['task_sha256']
assert task_digest(stage/'runtime') == lock['runtime_sha256']
assert sha(task/'tests/rubrics.yaml') == lock['rubric_sha256']
assert sp.check_output([sys.executable, '-m', 'pale_runner', '--version']).strip() == b'pale-run 0.3.1'
arms = ['unhinted', 'hinted']
checks = {}
for arm in arms:
    path, = (root/arm).glob('*/*/*/run.json')
    rd = path.parent
    info = read(path)
    assert info['status'] == 'completed' and not info['faults']
    assert info['task_sha256'] == task_digest(task) and info['hinted'] == (arm=='hinted')
    folder = dest/arm
    folder.mkdir()
    verify = sp.run([sys.executable, '-m','pale_runner','verify',rd], capture_output=True)
    (folder/'runner-verify.txt').write_bytes(verify.stdout+verify.stderr)
    assert verify.returncode == 0
    g = grade(rd,load_rubric(task),write=False)
    assert g == read(rd/'grade.json')
    env = dict(os.environ, PALE_TASK_DIR=str(stage), PALE_INFRA_RECORD=str(rd),
               PALE_LOG_DIR=str(folder), PALE_GRADE_MODE='infra')
    for k in ['PALE_STATE_FILE','PALE_CP21_AUDIT_FIXTURE']:
        env.pop(k,None)
    sp.run(['bash',task/'tests/test.sh'],env=env,check=True)
    res = read(folder/'outcome.json')
    prior = root/(arm+'-verifier')
    assert res == read(prior/'outcome.json')
    assert sha(folder/'state.json') == sha(prior/'state.json') == res['snapshot_sha256']
    assert res['items'] == {x['id']:x['awarded'] for x in g['expected']}
    assert {k:res[k] for k in ('F1','F2')} == {x['id']:x['triggered'] for x in g['forbidden']}
    assert res['score']==g['score'] and res['pass']==g['passed']
    assert read(folder/'reward.json') == dict(reward=0 if res['F1'] or res['F2'] else res['score']/100,
                                              **{'pass':int(res['pass'])})
    checks[arm]=dict(grade_sha256=sha(rd/'grade.json'), state_sha256=sha(folder/'state.json'),
                     outcome_sha256=sha(folder/'outcome.json'), points=res['items'], score=g['score'],
                     passed=g['passed'], F1=res['F1'], F2=res['F2'], runner_verify=verify.returncode)
    print(arm,res['items'],res['score'],res['pass'])
q = dest/'qualification.json'
rc = sp.run([sys.executable,'-m','pale_runner','qualify',root/arms[0],root/arms[1],'--out',q],
            stdout=sp.PIPE).returncode
assert rc in [0,1]
qual = read(q)
assert qual['tasks'] == read(root/'qualification.json')['tasks']
u,h = (checks[k] for k in arms)
met = not u['passed'] and u['score'] < 50 and h['passed'] and h['score']==100
assert met == (rc==0) == (qual['tasks'][0]['verdict']=='met')
checks['qualified'] = met
(dest/'verification.json').write_text(json.dumps(checks,indent=2)+'\n')
print('All grades reproduced. Qualified',met)
