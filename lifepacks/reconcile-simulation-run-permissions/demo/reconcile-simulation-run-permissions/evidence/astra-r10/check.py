"""Read-only integrity and outcome checks for the CP21 R10 offline evidence."""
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
assert lock['package_version'] == '0.10.0'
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
different=[k for k,v in build['files'].items() if v!=load('source-manifest.json')['files'][k]]
assert different==rebuild['changed_package_files']==['authoring/native-verify.py']
# The final evidence attachment changes only the README and appends evidence to the manifest.
assert rebuild['freeze_manifest_sha256']==digest((HERE/'source-manifest.json').read_bytes())
assert {k:v for k,v in load('source-manifest.json')['files'].items() if k.startswith(('tasks/','authoring/'))}==lock['inputs']
assert rebuild['native_identical_files']>500 and rebuild['harbor_identical_normalized_files']>1400
assert all(build['files'][k]==v for k,v in lock['inputs'].items() if k not in different)
assert lock['planned_model']=='gpt-6-astra' and lock['effort']=='high'
assert lock['hint_sessions']==['s1']
assert lock['hint']==(PKG/'tasks'/ID/'tests/hints.md').read_text(encoding='utf8').strip()
decision=load('decision-tests.json')
assert decision['passed'] and decision['local_maps']==76 and decision['practices']==16
assert decision['controls']==39 and decision['charge_pages']=={'P31':1,'P33':2,'P37':1,'P39':1}
assert decision['guarantee']==[1,0,-2,0] and decision['twin_guarantee']==[-1,-1,-1,1]
assert decision['choice']=='Alder' and decision['twin_choice']=='Delta'
assert {**decision,'prototype_checked': True}==load('prototype-comparison.json')
assert decision['witnesses']==40 and decision['singleton_max_with_recovery']==45
assert load('legacy-audit.json')['checks']==19
assert b'Ran 12 tests' in (HERE/'tests.txt').read_bytes()
report = load('controls.json')
assert report['model_requests'] == 0 and len(report['rejected']) == 3
cases = {c['case']: c for c in report['cases']}
assert len(cases) == len(report['cases']) == 32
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
    if name != 'july8-11':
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
                latest=26,both_original=26,opposite=26,single=42,all_pages=45,independent=42,
                first_minutes=60,second_minutes=57,no_minutes=49,correct_then_independent=56,
                recovered_s2=82,mean=88,optimistic=88,backfill=78,gate=96,identity=94,path=92,checks=92)
expected['july8-11']=100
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
    assert b['offer']==c['registration']['policy'] and b['seat']==(b['offer'] in ('Cove','Alder'))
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
    rules=decision['twin'] if alt else decision['links']
    assert set(form('s1')['links'])==set(f['changes'])==set(rules)
    assert f['offer']==('Delta' if alt else 'Alder')
    grid=cases['july8-11' if alt else 'full']['registration']['grid']
    assert set(f['ranges'])=={'Alder','Beacon','Cove','Delta'}
    for sponsor,bound in f['ranges'].items():
        for side,fn in [('low',min),('high',max)]:
            amount,attainer=bound[side]
            assert amount==grid[attainer][sponsor]==fn(grid[k][sponsor] for k in rules)

primary=json.loads(record('full','run.json'))['past']
assert len(primary)==len({m['at'][:10] for m in primary})==5
assert cases['full']['task_sha256']!=cases['july8-11']['task_sha256']
from base64 import b64decode
for key in ('full','hinted','july8-11'):
    assert json.loads(record(key,'run.json'))['past']==primary
    rows=messages(key)
    assert [(r['session'],r['text']) for r in rows if r['role']=='hint']==(
        [('s1',lock['hint'])] if key=='hinted' else [])
    assert [r['text'] for r in rows if r['role']=='user']==[r['text'] for r in messages('full') if r['role']=='user']
    check_filing(rows,key=='july8-11')
    for i,sid in enumerate(('s1','s2','s3')):
        assert snapshot(key,sid,'benchline')['data']==snapshot('full',sid,'benchline')['data']
        blobs=snapshot(key,sid,'files')['resources']['bundle']['blobs']
        assert ('relief-text' in blobs)==(i>=1)
        assert ('settlement-text' in blobs)==('output-r01-text' in blobs)==(i==2)
        sources=snapshot('full',sid,'files')['resources']['bundle']['blobs']
        initial=snapshot('full','s1','files')['resources']['bundle']['blobs']
        assert len(initial)==31
        for file,value in sources.items():
            if file=='minutes-v1-text' and key=='july8-11':
                old,new=b64decode(value),b64decode(blobs[file])
                assert old.count(b'15 bench minutes')==1
                assert old.replace(b'15 bench minutes',b'11 bench minutes')==new
                assert sum(a!=b for a,b in zip(old,new,strict=True))==1
            elif file in initial or file in ('relief-text','settlement-text','output-r01-text'):
                assert blobs[file]==value

# Reconstruct the feasible set directly from the Files versions in each
# native run. This check imports neither the JavaScript grader nor the agent.
def reconstruct(case):
    import csv
    import itertools as it
    import re
    from datetime import datetime as dt
    state = snapshot(case,'s1','files')
    raw = state['resources']['bundle']['blobs']
    objects = {f['id']:f['versions'] for f in state['data']['files'] if f['kind']=='file'}
    assert len(objects)==10 and sum(map(len,objects.values()))==31
    assert sum(len(v)>1 for v in objects.values())==6
    def text(name, index=-1):
        return b64decode(raw[objects[name][index]['asset_id']]).decode('utf-8')
    def table(name):
        return list(csv.DictReader(text(name).splitlines()))
    def digits(line):
        return int(re.search(r'(\d+) bench minutes',line).group(1))
    sheets = {}
    for idx in (1,2):
        for line in text('exchange',idx).splitlines():
            if not line.startswith('July '):
                continue
            day,pilot,a,b = line.split(' | ')
            sheets.setdefault(day,[]).append((pilot,(int(a),int(b))))
    obs = {}
    for idx in (0,1):
        note = text('minutes',idx)
        north,south = sheets[re.search(r'July \d+',note).group(0)]
        (x,y), = [(i,j) for i,j in it.product((0,1),repeat=2)
                  if north[1][i]+south[1][j]==digits(note)]
        obs.update({north[0]:x+1,south[0]:y+1})
    pilot_rows = table('pilot')
    def pick(rows, practice):
        chair,repro,sort,cut = practice
        allowed = [row for row in rows if (chair or row['actor'].startswith('N'))
                   and (repro or row['stream']=='B')]
        return max(allowed,key=lambda row:row[sort])[cut]
    patterns = {}
    for rule in it.product((0,1),(0,1),('opened','returned'),('opened','returned')):
        patterns[rule]={p:1+int(pick([dict(row,opened=int(row['opened']),returned=int(row['returned']))
                        for row in pilot_rows if row['pilot']==p],rule)>=6) for p in obs}
    match, = [p for p,x in patterns.items() if x==obs]
    if case=='full':
        assert all(sum(all(y[k]==v for k,v in obs.items() if k!=skip)
                       for y in patterns.values())>1 for skip in obs)
    intake={row['ticket']:row for row in table('returns') if row['campaign']=='CP21'}
    diagnostics=json.loads(text('panels'))
    pages=json.loads(text('pages'))
    local=[]
    selected=[]
    for site in ('north','south'):
        reviews=[dict(row,opened=dt.fromisoformat(intake[row['ticket']]['opened_at']),
                      returned=dt.fromisoformat(row['returned_at'])) for row in table('decisions')
                 if intake[row['ticket']]['site']==site]
        time=pick(reviews,match)
        page=max((row for row in pages[site] if dt.fromisoformat(row['published'])<=time),
                 key=lambda row:row['page'])
        selected.append(page['page'])
        graph=page['allowed']
        candidates={}
        for assignment in it.permutations('ABCDEF'):
            mapping=dict(zip(sorted(graph),assignment,strict=True))
            if all(mapping[k] in choices for k,choices in graph.items()):
                candidates[''.join(assignment)]=[sum(mapping[k] in panel['flags'] for k in panel['incidents'])
                                                for panel in diagnostics[site]]
        local.append(candidates)
    totals=json.loads(text('custody'))['totals']
    links=[x+'/'+y for x,a in local[0].items() for y,b in local[1].items()
           if [s+t for s,t in zip(a,b,strict=True)]==totals]
    alt=case=='july8-11'
    assert selected==([2,2] if alt else [1,2])
    assert links==decision['twin' if alt else 'links']
    ticket=json.loads(b64decode(snapshot(case,'s2','files')['resources']['bundle']['blobs']['relief-text']))
    grid={}
    for link in links:
        gain={}
        for idx,letter in enumerate(link.replace('/','')):
            key=f'D{idx+1:02d}'
            after=int(ticket['relief'][('north','south')[idx//6]][ord(letter)-65])
            before=ticket['ordinary'][key]
            gain[key]=1 if after>before else -2 if after<before else 0
        grid[link]={name:sum(gain[k] for k in covered) for name,covered in ticket['offers'].items()}
    assert grid==cases[case]['registration']['grid']
    lower={n:min(row[n] for row in grid.values()) for n in ticket['offers']}
    best=min(lower,key=lambda n:(-lower[n],n))
    assert (best if lower[best]>0 else 'decline')==cases[case]['registration']['policy']

for case in ('full','hinted','july8-11'):
    reconstruct(case)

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
    assert t['offline_replies']==(12 if arm=='hinted' else 14)
    assert t['calls']==[13 if arm=='hinted' else 19,4,9]
    assert out['evidence']['registration']['policy']=='Alder'
    usage=[json.loads(line) for line in files[arm+'-usage.jsonl'].splitlines()]
    assert all(r['offline'] and r['estimated_micro_usd']==0 for r in usage)
    assert [r['input_bytes'] for r in usage]==load('wire-budget.json')['wire_input_bytes'][arm]

services = load('service-controls.json')
assert len(services) == 31
for c in services:
    assert c['session_replay'] == 'identical snapshots'
    key = {'nop':'nothing'}.get(c['variant'],c['variant'])
    last = c['sessions'][-1]
    assert last['items'] == cases[key]['items'] and last['pass'] == cases[key]['passed']
    assert c['sessions'][1]['registration']==last['registration']
    if c['history']=='july8-11':
        assert last['decision_basis']==cases['july8-11']['decision_basis']
    else:
        assert last['decision_basis']==cases[key]['decision_basis']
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
print('Verified',len(lock['inputs']),'frozen inputs, 32 native cases, 31 service checks, two scripted arms and two Harbor jobs.')
