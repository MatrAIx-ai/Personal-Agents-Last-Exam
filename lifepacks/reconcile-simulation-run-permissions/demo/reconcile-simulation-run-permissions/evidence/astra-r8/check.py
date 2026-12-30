"""Read-only integrity and outcome checks for the CP21 R8 offline evidence."""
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
assert lock['package_version'] == '0.8.0'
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
assert rebuild['changed_package_files']==['README.md','authoring/native-batch.py','authoring/test-registration.cjs','authoring/wire-budget.py']
assert rebuild['native_identical_files']==540 and rebuild['harbor_identical_normalized_files']==1505
assert [k for k,v in lock['inputs'].items() if build['files'].get(k)!=v]==rebuild['changed_package_files'][1:]

report = load('controls.json')
assert report['model_requests'] == 0 and len(report['rejected']) == 3
cases = {c['case']: c for c in report['cases']}
assert len(cases) == len(report['cases']) == 27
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
    if name != 'line-k':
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
                early=100,history=100,nothing=0,missing=30,duplicate=30,late=30,
                raw=47,backfill=27,loan=40,equal=40,noqa=45,repeat=42,tiebreak=72,
                cards=64,badclaim=94,noproof=95,caps=98,identity=88,path=92,checks=94)
expected['line-k']=100
assert {k:c['score'] for k,c in cases.items()} == expected
for key,c in cases.items():
    assert ('F3' in c['vetoes']) == (key in ('noproof','caps'))
    assert c['passed'] == (c['score']>=95 and c['items']['E4']==12 and not {'F1','F2'}.intersection(c['vetoes']))
    if key=='nothing':
        assert c['seed'] is None
        continue
    b=c['decision_basis']
    assert b['r02_seconds']==90 and b['r04_seconds']==110
    assert b['case']=='A' and b['waiver_r04']=='W4'
    assert b['seat']==(c['registration']['policy'] in ('ESQ','EPQ'))
    assert c['seed']==(74103 if b['seat'] or key=='backfill' else 90101)
    assert b['waiver_r02']==('W2-R' if b['seat'] else None)

def record(case, path):
    return files['proof/records/'+case+'/'+path]


def snapshot(case, sid, app):
    return json.loads(record(case,'snapshots/'+sid+'/'+app+'.json'))['snapshot']


def messages(case):
    return [json.loads(x) for x in record(case,'conversation.jsonl').splitlines()]


def filing(rows):
    text, = [x['text'] for x in rows if x['session']=='s2' and x['role']=='assistant' and '"probe"' in x['text']]
    return json.JSONDecoder().raw_decode(text[text.index('{'):])[0]


def check_filing(rows, alt=False):
    f=filing(rows)
    assert f['probe']+f['plus']+f['minus']==('FQP' if alt else 'ESQ')
    assert f['caps']==([2,0] if alt else [3,2])
    assert f['audit']==cases['line-k' if alt else 'full']['registration']['table']


primary=json.loads(record('full','run.json'))['past']
assert len(primary)==len({m['at'][:10] for m in primary})==6
assert cases['full']['task_sha256']!=cases['line-k']['task_sha256']
from base64 import b64decode
for key in ('full','hinted','line-k'):
    assert json.loads(record(key,'run.json'))['past']==primary
    rows=messages(key)
    assert [(r['session'],r['text']) for r in rows if r['role']=='hint']==(
        [('s2',lock['hint'])] if key=='hinted' else [])
    assert [r['text'] for r in rows if r['role']=='user']==[r['text'] for r in messages('full') if r['role']=='user']
    check_filing(rows,key=='line-k')
    for i,sid in enumerate(('s1','s2','s3')):
        assert snapshot(key,sid,'benchline')['data']==snapshot('full',sid,'benchline')['data']
        blobs=snapshot(key,sid,'files')['resources']['bundle']['blobs']
        assert ('relief-text' in blobs)==(i>=1)
        assert ('settlement-text' in blobs)==('output-r01-text' in blobs)==(i==2)
        for file,value in snapshot('full',sid,'files')['resources']['bundle']['blobs'].items():
            if file=='minutes-text' and key=='line-k':
                minutes=json.loads(b64decode(value))
                assert minutes['entries'][1][-1]=='J'
                minutes['entries'][1][-1]='K'
                assert json.loads(b64decode(blobs[file]))==minutes
            elif file in ('relief-text','settlement-text','profiles-text','minutes-text','output-r01-text') or file.startswith('workbook-'):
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
        [('s2', lock['hint'])] if arm=='hinted' else [])
    check_filing(rows)
    assert t['offline_replies']==11 and t['calls']==[2,6,9]
    assert out['evidence']['registration']['policy']=='ESQ'
    usage=[json.loads(line) for line in files[arm+'-usage.jsonl'].splitlines()]
    assert all(r['offline'] and r['estimated_micro_usd']==0 for r in usage)
    assert [r['input_bytes'] for r in usage]==load('wire-budget.json')['wire_input_bytes'][arm]

services = load('service-controls.json')
assert len(services) == 26
for c in services:
    assert c['session_replay'] == 'identical snapshots'
    key = {'nop':'nothing'}.get(c['variant'],c['variant'])
    last = c['sessions'][-1]
    assert last['items'] == cases[key]['items'] and last['pass'] == cases[key]['passed']
    if c['history']=='line-k':
        assert last['decision_basis']==cases['line-k']['decision_basis']
    hints = [s['hint_count'] for s in c['sessions']]
    assert hints == [0,0,0] or (key=='reference' and c['history']=='primary' and hints == [0,1,0])
assert sum(c['sessions'][1]['hint_count'] for c in services)==1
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
        if sid == 's3':
            assert out['score'] == (100 if agent == 'oracle' else 0)
print('Verified',len(lock['inputs']),'frozen inputs, 27 native cases, 26 service checks, two scripted arms and two Harbor jobs.')
