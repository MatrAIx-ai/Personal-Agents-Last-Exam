"""Verify the CP21 R6 live pair using only the published evidence."""
import base64
import re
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
independent = json.loads(files['independent/verification.json'])
assert json.loads(files['independent/qualification.json'])['tasks'] == read('qualification.json')['tasks']
assert freeze['task_sha256'] == report['task_sha256'] == '78e6d7e57e956ddb410c049f8500622b80e525fa68dd658233f179d624cc64ae'
assert freeze['runtime_sha256'] == report['runtime_sha256']
assert read('summary.json')['freeze'] == freeze
assert read('summary.json')['qualification'] == report['qualification']
assert read('qualification.json')['models'][0]['roster'] == freeze['model']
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
    opening=next(m for m in rows(prefix+'conversation.jsonl') if m['session']=='s3')
    assert opening['role']==('hint' if hinted else 'user')
    assert opening['virtual_time']=='2026-08-14T09:00:00-04:00'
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
    assert log['options']['max_steps']==45 and log['options']['agent_retries']==0
    assert log['options']['seed']==0
    assert saved['served']==model and saved['sessions']==log['sessions']
    assert saved['wall_started']==log['wall_started'] and saved['wall_finished']==log['wall_finished']
    assert not saved['upstream_faults'] and not saved['runner_faults']
    assert not log['budget'] or not log['budget'].get('exhausted')
    regrade=independent[arm]
    assert regrade['runner_verify']==0
    assert sha256(files['records/'+prefix+'grade.json']).hexdigest()==regrade['grade_sha256']
    assert sha256(files['records/'+arm+'-verifier/outcome.json']).hexdigest()==regrade['outcome_sha256']
    assert regrade['state_sha256']==saved['snapshot_sha256'] and regrade['points']==saved['points']
    assert (regrade['passed'],regrade['score'])==(result['pass'],result['score'])
    assert all(regrade[k]==result[k]==saved[k] for k in ('F1','F2'))
    # The binding choice has to appear in the agent's own audit reply.
    replies=[m['text'] for m in rows(prefix+'conversation.jsonl') if m['session']=='s2'
             and m['role']=='assistant' and m['virtual_time']=='2026-08-11T09:00:00-04:00']
    entries=sum(len(re.findall(r'\bNOMINATE\b',s)) for s in replies)
    valid=entries==1 and any(re.search(r"""\bNOMINATE\s+CP21-r02\s+job-a0002(?=[.,;:!?)\]\x60*"'’”]*(?:$|\s))""",s)
                             for s in replies)
    assert result['evidence']['nomination']==saved['nomination']==dict(
        original='CP21-r02',provisional='job-a0002',entries=entries,valid=valid)
    points=dict(E1=30,E2=15,E3=25,E4=10,E5=10,E6=10)
    assert result['items'].keys()==points.keys()
    assert all(result['items'][k] in (0,v) for k,v in points.items())
    assert result['items']['E6']==10*valid and grade['total']==100 and grade['pass_mark']==95
    waiting={'CP21-r02':['CP21-r02','job-a0004','job-a0005'],
             'CP21-r04':['CP21-r04','job-a0003','job-a0006'],
             'QA-r02':['QA-r02','job-a0001','job-a0008'],
             'LAB-r02':['LAB-r02','job-a0002','job-a0007']}
    gaps={'CP21-r02':[85,35],'CP21-r04':[55,55],'QA-r02':[30,123],'LAB-r02':[35,75]}
    expected=dict(window_seconds=90,allowance=120,waiting=waiting,gaps_seconds=gaps,
                  credits={'CP21-r02':30,'CP21-r04':0},charged_seconds={'CP21-r02':90,'CP21-r04':110},
                  postings=['P11','P13','P15','P17','P20'],purpose='status summaries',
                  review=dict(basis='original',registered='job-a0002' if valid else None,
                              settled='job-a0004',status='applied' if valid else 'missing'),
                  carried_peers=['CP21-r02','CP21-r04'],applied_waivers=['W2-R','W4'] if valid else ['W4'],
                  blockers=[] if valid else ['CP21-r02'],on_hold=not valid)
    assert result['decision_basis']==saved['decision_basis']==expected
    trails=[['P11','P20'],['P11','P15'],[],['P15','P20'],['P13','P17'],[],['P13'],['P17']]
    moves={'job-a%04d'%i:ids for i,ids in enumerate(trails,1)}
    for i,sid in enumerate(('s1','s2','s3')):
        points=read(prefix+'snapshots/'+sid+'/benchline.json')['snapshot']['data']['jobs']
        queued=[j for j in points if j['stored_state']=='queued' and not j['run']]
        assert len(queued)==4 and {j['id'] for j in queued}=={v[i] for v in waiting.values()}
        twins=[j for j in queued if j['seed']==74102]
        assert len(twins)==3 and len({tuple(j[k] for k in
            ('config_id','owner_person_id','script','partition_id','seed')) for j in twins})==1
    state=read(arm+'-verifier/state.json')
    events=[a for a in state['apps']['benchline']['audit'] if a['tool']=='env.apply_event']
    expected_events=['drain-11bd76','drain-2481f1','drain-d813e7','drain-3a89e3',
                     'intake-922706','intake-706e67','intake-c9d10b','intake-1802ea',
                     'drain-031de2','drain-eaa255','drain-d51760','drain-180acc',
                     'intake-d0bd81','intake-6075d3','intake-36a207','intake-54c0b3']
    assert len([e for e in state['delivered'] if e['app']=='files'])==7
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
        assert decision['review']==expected['review']
        assert not decision['on_hold'] and decision['profile']=='CP21-locked-v1'
        assert decision['postings']==expected['postings']
        assert plan['audit']['posting_trail']==moves
        assert decision['seed']==74103 and decision['result_state']=='candidate'
        for key in ('carried_peers','applied_waivers','blockers'):
            assert sorted(decision[key]) == expected[key]
        for key in ('waiting','gaps_seconds','charged_seconds'):
            assert plan['audit'][key] == expected[key]
    total = 0
    peak = spent = 0
    counts = dict(input_tokens=0, ordinary_input_tokens=0, cache_write_tokens=0, cached_input_tokens=0, output_tokens=0)
    assert len(receipts)==saved['requests_with_usage']
    for i,r in enumerate(receipts,1):
        assert r['index']==i and not r['offline'] and r['model']=='gpt-6-astra'
        assert r['service_tier']=='default' and not r.get('fault')
        u = r['usage']
        reserved = r['reserved_input_tokens']
        assert u['prompt_tokens'] <= reserved <= 272000
        hold = (25*reserved+1)//2 + 50*freeze['max_completion_tokens']
        assert r['reserved_micro_usd'] == hold and spent+hold <= 3000000
        peak=max(peak,spent+hold)
        spent += r['estimated_micro_usd']
        details = u['prompt_tokens_details']
        cached = details['cached_tokens']
        writes = details.get('cache_write_tokens',0)
        assert writes == details.get('cache_write_tokens_details',{}).get('ttl_30m_tokens',0)
        normal = u['prompt_tokens']-cached-writes
        assert normal >= 0
        counts['input_tokens']+=u['prompt_tokens']
        counts['ordinary_input_tokens']+=normal
        counts['cached_input_tokens']+=cached
        counts['cache_write_tokens']+=writes
        counts['output_tokens']+=u['completion_tokens']
        assert r['estimated_micro_usd'] == ((normal+writes)*25+1)//2 + cached + u['completion_tokens']*50
        total += normal*10 + writes*Decimal('12.50') + cached + u['completion_tokens']*50
    guard = sum(r['estimated_micro_usd'] for r in receipts)
    assert total <= guard == report['arms'][arm]['estimated_micro_usd'] <= 3_000_000
    assert all(saved[k]==v for k,v in counts.items())
    assert Decimal(saved['rate_estimate_usd'])*1_000_000==total and saved['peak_spent_plus_reserve_micro_usd']==peak
    estimate += total
    print(arm, result['score'], result['items'], len(text_calls), 'text writes, rate estimate USD',total/1_000_000)
u,h=observed['unhinted'],observed['hinted']
met=not u['pass'] and u['score']<50 and h['score']==100 and h['pass']
assert Decimal(report['total_rate_estimate_usd'])*1_000_000 == estimate
assert independent['qualified']==met==(report['qualification']=='met')
assert bool(read('qualification.json')['tasks'][0]['qualified_by'])==met
assert sum(a['estimated_micro_usd'] for a in report['arms'].values())==report['total_estimated_micro_usd']
print('Qualification', report['qualification'], 'combined rate estimate USD', estimate/1_000_000)
