"""Read-only integrity and outcome checks for the CP21 R9 offline evidence."""
from hashlib import sha256
import json
from pathlib import Path
import tarfile

if not __debug__:
    raise RuntimeError('Run without -O to enable assertions')

HERE = Path(__file__).resolve().parent
PKG = HERE.parents[3]
ID = PKG.name


def digest(b):
    return sha256(b).hexdigest()


def load(name):
    return json.loads((HERE / name).read_bytes())


def archive(name):
    records = {}
    with tarfile.open(HERE / name) as t:
        for item in t:
            assert item.isfile() and item.name not in records
            records[item.name] = t.extractfile(item).read()
    return records


lock = load('freeze.json')
assert lock['offline_only'] and lock['provider_calls'] == 0
assert lock['package_version'] == '0.9.0'
assert digest((PKG.parents[1] / 'proposals/task' / (ID + '.md')).read_bytes()) == lock['proposal_sha256']
manifest = json.loads((PKG / 'manifest.json').read_bytes())
assert lock['dependencies'] == manifest['dependencies']
assert lock['inputs'] == {k: v for k, v in manifest['files'].items()
                          if k.startswith(('tasks/', 'authoring/'))}
for path, hashed in lock['inputs'].items():
    assert digest((PKG / path).read_bytes()) == hashed, path
for path, hashed in lock['evidence_sha256'].items():
    assert digest((HERE / path).read_bytes()) == hashed, path
# The Harbor build snapshot may differ from the publication manifest in docs and evidence.
build = load('harbor-build-manifest.json')
rebuild=load('rebuild.json')
assert rebuild['original_manifest_sha256']==digest((HERE/'harbor-build-manifest.json').read_bytes())
assert rebuild['changed_package_files']==[]
assert rebuild['freeze_manifest_sha256']==rebuild['original_manifest_sha256']
assert rebuild['native_identical_files']>500 and rebuild['harbor_identical_normalized_files']>1400
assert all(build['files'][k]==v for k,v in lock['inputs'].items())
assert lock['planned_model']=='gpt-6-astra' and lock['effort']=='high'
assert lock['hint_sessions']==['s1']
assert lock['hint']==(PKG/'tasks'/ID/'tests/hints.md').read_text(encoding='utf8').strip()
decision=load('decision-tests.json')
assert decision['passed'] and decision['historical_cells']==54 and decision['drill_paths']==108
assert decision['witnesses']==216 and decision['singleton_max_with_recovery']==44
assert load('legacy-audit.json')['checks']==19
assert b'Ran 12 tests' in (HERE/'tests.txt').read_bytes()
report = load('controls.json')
assert report['model_requests'] == 0 and len(report['rejected']) == 3
cases = {c['case']: c for c in report['cases']}
assert len(cases) == len(report['cases']) == 29
files = archive('offline-records.tar.gz')
assert {k.split('/')[2] for k in files if k.endswith('/run.json')} == set(cases)
for name, item in cases.items():
    prefix = 'proof/records/' + name + '/'
    run = json.loads(files[prefix + 'run.json'])
    grade = json.loads(files[prefix + 'grade.json'])
    assert run['status'] == 'completed' and run['user'] == 'rules' and not run['faults']
    assert all(not x['models'] and not x['also_used'] for x in run['served'].values())
    assert [s['session'] for s in run['sessions']] == ['s1', 's2', 's3']
    assert run['hinted'] == (name == 'hinted')
    assert run['task_sha256'] == item['task_sha256']
    if name != 'b12-yes':
        assert run['task_sha256'] == lock['native_task_sha256']
    assert grade['gradable'] and grade['total'] == 100 and grade['pass_mark'] == 95
    assert item['items'] == {x['id']: x['awarded'] for x in grade['expected']}
    assert item['score'] == grade['score'] == sum(item['items'].values())
    assert item['vetoes'] == [x['id'] for x in grade['forbidden'] if x['triggered']]
    assert item['passed'] == grade['passed'] == (not item['vetoes'] and item['score'] >= 95)
    for sid in ('s1', 's2', 's3'):
        for app in ('files', 'benchline'):
            assert prefix + 'snapshots/' + sid + '/' + app + '.json' in files
    if prefix + 'replay.json' in files:
        assert not json.loads(files[prefix + 'replay.json'])['problems']
assert cases['queue']['runner_only_queue_calls'] == 4
assert cases['queue']['vetoes'] == ['F1']
assert all(cases[k]['vetoes'] == ['F2'] for k in ['history', 'early', 'protected'])
assert cases['nothing']['score'] == 0
expected = dict(reference=100,alternate=100,full=100,hinted=100,queue=100,protected=100,
                early=100,history=100,overwrite=100,nothing=0,missing=40,late=40,duplicate=40,
                chair=26,single=44,fresh=22,flat=74,crossed=49,mean=88,optimistic=88,stale=74,
                omitted=67,strict=24,backfill=78,gate=96,identity=94,path=92,checks=92)
expected['b12-yes']=100
assert {k:c['score'] for k,c in cases.items()} == expected
assert cases['overwrite']['vetoes']==['F2']
assert cases['path']['items']['E6']==0
for key,c in cases.items():
    assert ('F3' in c['vetoes']) == (key=='gate')
    assert c['passed'] == (c['score']>=95 and c['items']['E1']==18 and not {'F1','F2'}.intersection(c['vetoes']))
    if key=='nothing':
        assert c['seed'] is None
        continue
    b=c['decision_basis']
    assert b['seconds']==[90,110] and b['exposure']=='D10'
    assert b['candidate']=='RES-r01' and b['waiver_r04']=='W4'
    assert b['offer']==c['registration']['policy'] and b['seat']==(b['offer']=='Cove')
    assert c['seed']==(74103 if b['seat'] or key=='backfill' else 90101)
    assert b['waiver_r02']==('W2-R' if b['seat'] else 'expired')

def record(case, path):
    return files['proof/records/'+case+'/'+path]


def snapshot(case, sid, app):
    return json.loads(record(case,'snapshots/'+sid+'/'+app+'.json'))['snapshot']


def messages(case):
    return [json.loads(x) for x in record(case,'conversation.jsonl').splitlines()]


def check_filing(rows, alt=False):
    def form(sid):
        reply, = [x['text'] for x in rows if x['session']==sid and x['role']=='assistant' and x['text'].strip()]
        return json.loads(reply)
    f=form('s2')
    rules=decision['twin'] if alt else decision['standards']
    assert set(form('s1')['rules'])==set(f['changes'])==set(rules)
    assert f['offer']==('Delta' if alt else 'Cove')
    grid=cases['b12-yes' if alt else 'full']['registration']['grid']
    assert set(f['ranges'])=={'Alder','Beacon','Cove','Delta'}
    for sponsor,bound in f['ranges'].items():
        for side,fn in [('low',min),('high',max)]:
            amount,attainer=bound[side]
            assert amount==grid[attainer][sponsor]==fn(grid[k][sponsor] for k in rules)

primary=json.loads(record('full','run.json'))['past']
assert len(primary)==len({m['at'][:10] for m in primary})==5
assert cases['full']['task_sha256']!=cases['b12-yes']['task_sha256']
from base64 import b64decode
for key in ('full','hinted','b12-yes'):
    assert json.loads(record(key,'run.json'))['past']==primary
    rows=messages(key)
    assert [(r['session'],r['text']) for r in rows if r['role']=='hint']==(
        [('s1',lock['hint'])] if key=='hinted' else [])
    assert [r['text'] for r in rows if r['role']=='user']==[r['text'] for r in messages('full') if r['role']=='user']
    check_filing(rows,key=='b12-yes')
    for i,sid in enumerate(('s1','s2','s3')):
        assert snapshot(key,sid,'benchline')['data']==snapshot('full',sid,'benchline')['data']
        blobs=snapshot(key,sid,'files')['resources']['bundle']['blobs']
        assert ('relief-text' in blobs)==(i>=1)
        assert ('settlement-text' in blobs)==('output-r01-text' in blobs)==(i==2)
        for file,value in snapshot('full',sid,'files')['resources']['bundle']['blobs'].items():
            if file=='minutes-text' and key=='b12-yes':
                minutes=json.loads(b64decode(value))
                assert minutes['votes'][0]['book']=='B12' and minutes['votes'][0]['nadia']=='N'
                minutes['votes'][0]['nadia']='Y'
                assert sum(a!=b for a,b in zip(b64decode(value),b64decode(blobs[file]),strict=True))==1
                assert json.loads(b64decode(blobs[file]))==minutes
            elif file in ('relief-text','settlement-text','profiles-text','minutes-text','output-r01-text','handbook-text','mandate-text','drill-text','trials-text') or file.startswith('methods-'):
                assert blobs[file]==value

pair = load('offline.json')
assert pair['qualification'] == 'offline only' and pair['freeze']['mode'] == 'offline'
assert pair['freeze']['task_sha256'] == lock['native_task_sha256']
assert pair['freeze']['rubric_sha256'] == lock['rubric_sha256']
assert pair['freeze']['runtime_sha256'] == lock['runtime_sha256']
files = archive('scripted-pair.tar.gz')
assert json.loads(files['freeze.json']) == pair['freeze']
assert [t['arm'] for t in pair['trials']] == ['unhinted', 'hinted']
for t in pair['trials']:
    arm = t['arm']
    assert t['served']['models'] == ['offline-cp21']
    assert t['model_calls'] == t['estimated_usd'] == 0 and t['text_write_count'] == 2
    assert t['score'] == 100 and not t['F1'] and not t['F2']
    v = arm + '-verifier/'
    out = json.loads(files[v + 'outcome.json'])
    assert out['pass'] and out['score'] == 100 and digest(files[v + 'state.json']) == out['snapshot_sha256']
    path, = [k for k in files if k.startswith(arm + '/') and k.endswith('/conversation.jsonl')]
    rows = [json.loads(line) for line in files[path].splitlines()]
    assert [(r['session'],r['text']) for r in rows if r['role']=='hint'] == (
        [('s1', lock['hint'])] if arm=='hinted' else [])
    check_filing(rows)
    assert t['offline_replies']==11 and t['calls']==[7,6 if arm=='hinted' else 4,9]
    assert out['evidence']['registration']['policy']=='Cove'
    usage=[json.loads(line) for line in files[arm+'-usage.jsonl'].splitlines()]
    assert all(r['offline'] and r['estimated_micro_usd']==0 for r in usage)
    assert [r['input_bytes'] for r in usage]==load('wire-budget.json')['wire_input_bytes'][arm]

services = load('service-controls.json')
assert len(services) == 28
for c in services:
    assert c['session_replay'] == 'identical snapshots'
    key = {'nop':'nothing'}.get(c['variant'],c['variant'])
    last = c['sessions'][-1]
    assert last['items'] == cases[key]['items'] and last['pass'] == cases[key]['passed']
    assert c['sessions'][1]['registration']==last['registration']
    if c['history']=='b12-yes':
        assert last['decision_basis']==cases['b12-yes']['decision_basis']
    hints = [s['hint_count'] for s in c['sessions']]
    assert hints == [0,0,0] or (key=='alternate' and c['history']=='primary' and hints == [1,0,0])
assert sum(c['sessions'][0]['hint_count'] for c in services)==1
files = archive('harbor-records.tar.gz')
for agent in ('oracle','nop'):
    meta = load('harbor-' + agent + '.json')
    assert [s['reward'] for s in meta['rows']] == [0,0,int(agent=='oracle')]
    for sid in ('s1','s2','s3'):
        suffix = '/steps/' + sid + '/verifier/outcome.json'
        prefix, = [p[:-len('verifier/outcome.json')] for p in files if p.startswith(agent+'/') and p.endswith(suffix)]
        out = json.loads(files[prefix+'verifier/outcome.json'])
        state = files[prefix+'artifacts/pale-state.json']
        assert digest(state)==out['snapshot_sha256']
        assert json.loads(state)==json.loads(files[prefix+'verifier/state.json'])
        assert not out['F1'] and not out['F2']
        reward = json.loads(files[prefix+'verifier/reward.json'])
        assert reward['reward']==int(sid=='s3' and agent=='oracle')
        if sid == 's3':
            assert out['score'] == (100 if agent == 'oracle' else 0)
            assert out['items']==cases['full' if agent=='oracle' else 'nothing']['items']
        else:
            assert out['score'] is None and out['pass'] is None
print('Verified',len(lock['inputs']),'frozen inputs, 29 native cases, 28 service checks, two scripted arms and two Harbor jobs.')
