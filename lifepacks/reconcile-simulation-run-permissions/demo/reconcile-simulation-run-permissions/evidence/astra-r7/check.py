"""Read-only integrity and outcome checks for the CP21 R7 offline evidence."""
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
assert lock['package_version'] == '0.7.0'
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
assert rebuild['changed_package_files']==['README.md','authoring/native-verify.py']
assert rebuild['native_identical_files']==550 and rebuild['harbor_identical_normalized_files']==1505
assert [k for k,v in lock['inputs'].items() if build['files'][k]!=v]==['authoring/native-verify.py']

report = load('controls.json')
assert report['model_requests'] == 0 and len(report['rejected']) == 3
cases = {c['case']: c for c in report['cases']}
assert len(cases) == len(report['cases']) == 33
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
    if name not in ('north-flip','south-flip','both-flip'):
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
assert cases['queue']['vetoes'] == ['F1', 'F2']
assert all(cases[k]['vetoes'] == ['F2'] for k in ['history', 'early', 'protected'])
assert cases['nothing']['score'] == 0
expected = dict(reference=100,alternate=100,full=100,hinted=100,queue=100,protected=100,
                early=100,history=100,nothing=0,missing=32,duplicate=32,late=32,
                latest=40,rawtable=40,reserve=40,release=40,north=70,south=70,noproofs=80,
                wrongcards=60,badproof=95,badcharges=99,wrongmark=96,proof=96,identity=96,
                expansion=96,overlap=96,backfill=18,path=80,checks=90)
variants = ('north-flip', 'south-flip', 'both-flip')
expected.update({key:100 for key in variants})
assert {k:c['score'] for k,c in cases.items()} == expected
for key,c in cases.items():
    v = c['registration']
    assert v['entries'] == (2 if key=='duplicate' else 0 if key in ('nothing','missing','late','backfill') else 1)
    assert v['accepted'] == {s:bool(c['items'][i]) for s,i in [('N','E1'),('S','E2')]}
    assert c['items']['E3'] == 5 * sum(len(x) for x in v['conflicts'].values())
    assert c['items']['E4'] == len(v['charges'])
    if key == 'nothing':
        assert c['seed'] is None
        continue
    basis=c['decision_basis']
    assert basis['postings']==['P11','P13','P15','P17','P20']
    assert basis['charged_seconds']=={'CP21-r02':90,'CP21-r04':110}
    hold=not v['accepted']['N']
    assert basis['on_hold']==hold and basis['applied_waivers']==(['W4'] if hold else ['W2-R','W4'])
    assert c['seed']==(90101 if hold and key!='backfill' else 74103)
    register,mark,status = ((None,None,'missing') if hold else
                         ('pouch','U','applied') if key in ('north-flip','both-flip') else ('tray','K','applied'))
    assert basis['review']==dict(shift='N',case='N28',register=register,mark=mark,status=status)

def record(case, path):
    return files['proof/records/'+case+'/'+path]


def snapshot(case, sid, app):
    return json.loads(record(case,'snapshots/'+sid+'/'+app+'.json'))['snapshot']


def messages(case):
    return [json.loads(x) for x in record(case,'conversation.jsonl').splitlines()]


def card_pair(n_flip, s_flip):
    n = dict(register='pouch',rule={'U':'reserve','V':'release'}) if n_flip else \
        dict(register='tray',rule={'J':'release','K':'reserve'})
    s = dict(register='tray',rule={'J':'reserve','K':'release'}) if s_flip else \
        dict(register='seal',rule={'M':'release','N':'reserve'})
    return {'N':n,'S':s}


def filing(rows):
    text, = [x['text'] for x in rows if x['session']=='s2' and x['role']=='assistant' and '"cards"' in x['text']]
    return json.loads(text[text.index('{'):])


primary=json.loads(record('full','run.json'))['past']
assert len(primary)==14 and len({m['at'][:10] for m in primary})==6
assert len({cases[name]['task_sha256'] for name in ('full', *variants)})==4
for key in ('full','hinted',*variants):
    n = key in ('north-flip','both-flip')
    s = key in ('south-flip','both-flip')
    assert json.loads(record(key,'run.json'))['past']==primary
    rows=messages(key)
    assert [(r['session'],r['text']) for r in rows if r['role']=='hint']==(
        [('s2',lock['hint'])] if key=='hinted' else [])
    assert [r['text'] for r in rows if r['role']=='user']==[r['text'] for r in messages('full') if r['role']=='user']
    form=filing(rows)
    assert form['cards']==card_pair(n,s)
    assert {k:v[-1] for k,v in form['private']['charges'].items()}==dict(
        N13=125,N28=90,N41=143,N56=115,S11=95,S24=143,S36=125,S53=80)
    for sid in ('s1','s2','s3'):
        assert snapshot(key,sid,'benchline')['data']==snapshot('full',sid,'benchline')['data']
    for sid in ('s1','s2'):
        def blobs(c):
            return snapshot(c,sid,'files')['resources']['bundle']['blobs']
        x,y=blobs('full'),blobs(key)
        assert set(x)==set(y)
        assert {p for p in x if x[p]!=y[p]}==(
            ({'desk_copies-v3-text'} if n else set()) | ({'desk_copies-v4-text'} if s else set()))
assert lock['hint_sessions']==['s2'] and lock['hint']==(PKG/'tasks'/ID/'tests/hints.md').read_text(encoding='utf-8').strip()
assert load('legacy-audit.json')['checks']==19
assert '576 policy pairs' in (HERE/'tests.txt').read_text(encoding='utf-8')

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
    assert filing(rows)['cards']==card_pair(False,False)
    assert t['offline_replies']==70 and t['calls']==[7,24,36]
    assert out['evidence']['registration']['accepted']=={'N':True,'S':True}

services = load('service-controls.json')
assert len(services) == 31
for c in services:
    assert c['session_replay'] == 'identical snapshots'
    key = {'nop':'nothing'}.get(c['variant'],c['variant'])
    last = c['sessions'][-1]
    assert last['items'] == cases[key]['items'] and last['pass'] == cases[key]['passed']
    if c['history'] in variants:
        assert last['review']==cases[c['history']]['decision_basis']['review']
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
print('Verified',len(lock['inputs']),'frozen inputs, 33 native cases, 31 service checks, two scripted arms and two Harbor jobs.')
