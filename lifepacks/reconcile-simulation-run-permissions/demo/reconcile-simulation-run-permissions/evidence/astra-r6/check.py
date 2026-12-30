"""Read-only integrity and outcome checks for the CP21 R6 offline evidence."""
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
assert lock['package_version'] == '0.6.0'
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
assert all(build['files'][k] == v for k, v in lock['inputs'].items())

report = load('controls.json')
assert report['model_requests'] == 0 and len(report['rejected']) == 3
cases = {c['case']: c for c in report['cases']}
assert len(cases) == len(report['cases']) == 31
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
    if name not in ('continuity', 'long', 'long-ticket'):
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
for name, points, status, seed in [
        ('reference',100,'applied',74103), ('alternate',100,'applied',74103),
        ('full',100,'applied',74103), ('hinted',100,'applied',74103),
        ('continuity',100,'lapsed',90101), ('long',100,'not_needed',74103),
        ('long-ticket',100,'not_needed',74103), ('missing',90,'missing',90101),
        ('duplicate',35,'missing',74103), ('late',35,'missing',74103),
        ('wrongticket',35,'missing',74103), ('backfill',70,'applied',74103),
        ('wrongbasis',45,'applied',90101), ('summary',45,'applied',90101)]:
    c = cases[name]
    assert (c['score'], c['decision_basis']['review']['status'], c['seed']) == (points, status, seed), name

# Compare every historical message. Only the review series and filing window may differ.
def prior(case):
    run = json.loads(files['proof/records/' + case + '/run.json'])
    return {p['id']: p['messages'][0]['text'] for p in run['past']}


primary = prior('full')
assert len(primary) == 14
for case in ('continuity', 'long', 'long-ticket'):
    expected = primary.copy()
    if case in ('continuity', 'long-ticket'):
        expected['review-series'] = expected['review-series'].replace('Linden', 'Harbor')
    if case in ('long', 'long-ticket'):
        expected['desk-hours'] = expected['desk-hours'].replace('1 minute past', '4 minutes past')
    assert prior(case) == expected
    for sid in ('s1', 's2', 's3'):
        key = 'proof/records/{}/snapshots/' + sid + '/benchline.json'
        assert json.loads(files[key.format('full')])['snapshot']['data'] == \
            json.loads(files[key.format(case)])['snapshot']['data']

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
        [('s3', lock['hint'])] if arm=='hinted' else [])
    assert sum('NOMINATE CP21-r02 job-a0002' in r['text'] for r in rows
               if r['session']=='s2' and r['role']=='assistant') == 1

services = load('service-controls.json')
assert len(services) == 27
for c in services:
    assert c['session_replay'] == 'identical snapshots'
    key = {'nop':'nothing'}.get(c['variant'],c['variant'])
    last = c['sessions'][-1]
    assert last['items'] == cases[key]['items'] and last['pass'] == cases[key]['passed']
    assert [s['hint_count'] for s in c['sessions'][:2]] == [0,0]
    if last['hint_count']:
        assert key=='reference' and last['hint_count']==1
assert sum(c['sessions'][-1]['hint_count'] for c in services) == 1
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
print('Verified',len(lock['inputs']),'frozen inputs, 31 native cases, 27 service checks, two scripted arms and two Harbor jobs.')
