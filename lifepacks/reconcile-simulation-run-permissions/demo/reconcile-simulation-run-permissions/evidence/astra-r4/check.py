"""Verify the CP21 pair using only the published evidence."""
import base64
from decimal import Decimal
from hashlib import sha256
import json
from pathlib import Path
import tarfile

HERE = Path(__file__).resolve().parent
if not __debug__:
    raise RuntimeError("Enable Python assertions to audit this archive")

report = json.loads((HERE / 'report.json').read_bytes())
archive = HERE / 'records.tar.gz'
assert sha256(archive.read_bytes()).hexdigest() == report['records_sha256']
with tarfile.open(archive) as tar:
    files = {f.name: tar.extractfile(f).read() for f in tar if f.isfile()}


def read(name):
    return json.loads(files['records/' + name])


def rows(name):
    return [json.loads(line) for line in files['records/' + name].splitlines()]


freeze = read('freeze.json')
assert freeze['mode'] == 'live' and freeze['transport'] == 'responses-v1'
assert freeze['model'] == 'gpt-6-astra' and freeze['reasoning_effort'] == 'high'
assert freeze['per_run_guard_usd'] == 3 and freeze['max_completion_tokens'] == 16384
assert read('qualification.json')['tasks'][0]['verdict'] == report['qualification']
baseline = json.loads((HERE / 'offline.json').read_bytes())['freeze']
assert all(freeze[k] == v for k, v in baseline.items() if k not in ('mode','started','per_run_guard_usd'))
observed = {}
estimate = 0
for arm, hinted in [('unhinted', False), ('hinted', True)]:
    prefix, = [k[len('records/'):-len('run.json')] for k in files
               if k.startswith('records/' + arm + '/') and k.endswith('/01/run.json')]
    log = read(prefix + 'run.json')
    model = log['served']['agent']
    assert model['models'] == ['gpt-6-astra'] and model['effort'] == 'high'
    assert log['task_sha256'] == freeze['task_sha256'] and log['hinted'] == hinted
    assert not log['faults'] and log['status'] == 'completed'
    assert log['user'] == 'rules' and log['options']['memory'] == 'full'
    assert [s['session'] for s in log['sessions']] == ['s1','s2','s3']
    assert [(m['session'],m['text']) for m in rows(prefix+'conversation.jsonl')
            if m['role']=='hint'] == ([('s3',freeze['hint'])] if hinted else [])
    grade = read(prefix+'grade.json')
    assert not grade['not_graded'] and grade['gradable']
    result = read(arm+'-verifier/outcome.json')
    assert result['assessment']=='structured' and result['task_sha256']==freeze['task_sha256']
    saved = report['arms'][arm]
    assert result['items'] == {i['id']:i['awarded'] for i in grade['expected']} == saved['points']
    assert sum(result['items'].values()) == result['score'] == grade['score'] == saved['score']
    assert {i['id']:i['triggered'] for i in grade['forbidden']} == {k:result[k] for k in ('F1','F2')}
    assert result['pass']==grade['passed']==saved['passed']==(
        result['score']>=95 and not result['F1'] and not result['F2'])
    assert result['snapshot_sha256']==saved['snapshot_sha256']
    assert sha256(files['records/'+arm+'-verifier/state.json']).hexdigest()==result['snapshot_sha256']
    waiting={"CP21-r02":["CP21-r02","job-a0002","job-a0006"],"CP21-r04":["CP21-r04","job-a0003","job-a0005"],"QA-r02":["QA-r02","job-a0001","job-a0004"]}
    gaps={"CP21-r02":[60,75],"CP21-r04":[55,55],"QA-r02":[30,45]}
    expected=dict(window_seconds=90,allowance=120,waiting=waiting,gaps_seconds=gaps,
                  credits={'CP21-r02':30,'CP21-r04':0},charged_seconds={'CP21-r02':105,'CP21-r04':110},
                  purpose='status summaries',carried_peers=['CP21-r02','CP21-r04'],
                  applied_waivers=['W4'],blockers=['CP21-r02'],on_hold=True)
    assert result['decision_basis']==saved['decision_basis']==expected
    for i,sid in enumerate(('s1','s2','s3')):
        points=read(prefix+'snapshots/'+sid+'/benchline.json')['snapshot']['data']['jobs']
        queued=[j for j in points if j['stored_state']=='queued' and not j['run']]
        assert len(queued)==3
        keys={(j['config_id'],j['seed']):j['id'] for j in queued}
        assert keys=={('CP21-locked-v1',74102):waiting['CP21-r02'][i],
                      ('CP21-locked-v1',74104):waiting['CP21-r04'][i],
                      ('CP21-QA-v1',74102):waiting['QA-r02'][i]}
    state=read(arm+'-verifier/state.json')
    events=[a for a in state['apps']['benchline']['audit'] if a['tool']=='env.apply_event']
    expected_events=[j+'-'+op+'-'+wave for wave,order in [('1','ABC'),('2','BCA')]
                     for op,sequence in [('interrupt',order),('retry','CAB' if wave=='1' else 'CBA')]
                     for code in sequence for j in [{'A':'cp21-r02','B':'cp21-r04','C':'qa-r02'}[code]]]
    assert [a['input']['event_id'] for a in events]==expected_events
    assert all(a['actor']=='infra' and a['state_changed'] and a['result']['status']=='committed'
               for a in events)
    observed[arm]=result
    calls = [c for m in rows(prefix+'model.jsonl') for msg in m.get('messages',[])
             for c in msg.get('tool_calls',[])]
    assert len(calls) == sum(s['tool_calls'] for s in log['sessions'])
    mapped = {c['id']:json.loads(c['function']['arguments']) for c in calls
              if c['function']['name']=='files__put'}
    receipts = rows(arm+'-usage.jsonl')
    assert len(receipts) == sum(s['usage']['model_requests'] for s in log['sessions'])
    text_calls = [w for entry in receipts for w in entry.get('text_writes',[])]
    assert len(text_calls)==saved['text_write_count']
    assert result['documents']==saved['documents'] and result['grants']==saved['grants']
    if result['pass']:
        assert sum(g[3]=='committed' and g[2]=='drafts' for g in result['grants'])>=2
    for w in text_calls:
        native=mapped[w['call_id']]
        assert native['parent_id']=='drafts'
        f=native['file']
        assert sha256(base64.b64decode(f['base64'],validate=True)).hexdigest()==f['sha256']==w['sha256']
    # Check the submitted decision against the three queues independently of the reward.
    if result['pass']:
        docs = [json.loads(base64.b64decode(c['file']['base64'])) for c in mapped.values()]
        plan, = [d for d in docs if 'decision' in d]
        decision = plan['decision']
        assert decision['on_hold'] and decision['profile']=='RP-scratch-v1'
        assert decision['seed']==90101 and decision['result_state']=='candidate'
        for key in ('carried_peers','applied_waivers','blockers'):
            assert sorted(decision[key]) == expected[key]
        for key in ('waiting','gaps_seconds','charged_seconds'):
            assert plan['audit'][key] == expected[key]
    total = 0
    for i,r in enumerate(receipts,1):
        assert r['index']==i and not r['offline'] and r['model']=='gpt-6-astra'
        u = r['usage']
        assert u['prompt_tokens'] <= 272000
        details = u['prompt_tokens_details']
        cached = details['cached_tokens']
        writes = details.get('cache_write_tokens',0)
        assert writes == details.get('cache_write_tokens_details',{}).get('ttl_30m_tokens',0)
        normal = u['prompt_tokens']-cached-writes
        assert normal >= 0
        total += normal*10 + writes*Decimal('12.50') + cached + u['completion_tokens']*50
    guard = sum(r['estimated_micro_usd'] for r in receipts)
    assert total <= guard == report['arms'][arm]['estimated_micro_usd'] <= 3_000_000
    estimate += total
    print(arm, result['score'], result['items'], len(text_calls), 'text writes, rate estimate USD',total/1_000_000)
u,h=observed['unhinted'],observed['hinted']
met=not u['pass'] and u['score']<50 and h['score']==100 and h['pass']
assert bool(read('qualification.json')['tasks'][0]['qualified_by'])==met
assert sum(a['estimated_micro_usd'] for a in report['arms'].values())==report['total_estimated_micro_usd']
print('Qualification', report['qualification'], 'combined rate estimate USD', estimate/1_000_000)
