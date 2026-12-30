"""Validate an extracted R9 native pair. No network or model calls."""
from argparse import ArgumentParser
from collections import Counter
from datetime import datetime
from decimal import Decimal as D
from hashlib import sha256
import json
from pathlib import Path, PurePosixPath
import tarfile
import tempfile
import subprocess
import sys

HOME = Path(__file__).resolve().parent
SLUG = 'reconcile-simulation-run-permissions'
PKG = HOME.parents[4]
ARMS = ('unhinted', 'hinted')
WEIGHTS = dict(zip(('E1','E2','E3','E4','E5','E6','E7'), (18,24,24,12,10,8,4)))
# The grade record contains the runner's rubric digest, not the raw YAML digest.
# This value is identical across all 29 frozen R9 records and both scripted arms.
RUNNER_RUBRIC = '2772f33a086aabd544bfe2e9115b3dee51076a147602a9514df6a2f83f8e7e9c'


def read(path):
    return json.loads(path.read_bytes())


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def lines(path):
    return [json.loads(s) for s in path.read_bytes().splitlines()]


def usd(micro):
    return str(D(micro) / 1000000)


def ledger(file, cfg, seen):
    total = Counter()
    spent = peak = 0
    limit = cfg['per_run_guard_usd'] * 1000000
    cap = cfg['max_completion_tokens']
    rows = lines(file)
    fault = None
    for i,r in enumerate(rows,1):
        assert r['index'] == i and not fault
        if 'fault' in r:
            fault = {k:r[k] for k in ('fault','index','cost_unknown','reserve_micro_usd')}
            if fault['fault'] == 'budget guard':
                assert not fault['cost_unknown'] and spent + fault['reserve_micro_usd'] > limit
            continue
        assert not r['offline'] and r['model'] == cfg['model']
        assert r['service_tier'] in ('standard','default')
        for key in ('response_id', 'request_id'):
            token = r[key]
            assert token and token not in seen
            seen.add(token)
        u = r['usage']
        p,c = u['prompt_tokens'],u['completion_tokens']
        detail = u['prompt_tokens_details']
        cached, written = detail['cached_tokens'], detail.get('cache_write_tokens',0)
        assert written == detail.get('cache_write_tokens_details',{}).get('ttl_30m_tokens',0)
        reserved = r['reserved_input_tokens']
        assert 0 <= written <= p-cached <= p <= reserved <= 272000 and 0 <= c <= cap
        reserve = (25*reserved+1)//2 + 50*cap
        assert reserve == r['reserved_micro_usd'] and spent+reserve <= limit
        peak = max(peak, spent+reserve)
        charge = (25*(p-cached)+1)//2 + cached + 50*c
        assert r['estimated_micro_usd'] == charge <= reserve
        spent += charge
        total.update(ordinary_input=p-cached-written,cache_read=cached,cache_write=written,output=c)
    estimate = (10*total['ordinary_input'] + total['cache_read'] +
                D('12.5')*total['cache_write'] + 50*total['output'])
    assert estimate <= spent <= limit
    return dict(requests=len(rows)-int(bool(fault)),tokens=dict(total),controller_usd=usd(spent),
                rate_estimate_usd=usd(estimate),peak_preflight_usd=usd(peak),interruption=fault),rows


def grade_arm(root, group, cfg, rows):
    hinted = group == 'hinted'
    path, = (root/group).glob('*/*/*/run.json')
    run = read(path)
    assert run['status']=='completed' and not run['faults'] and run['hinted']==hinted
    assert run['task_sha256']==cfg['task_sha256'] and run['user']=='rules'
    assert not (run['budget'] or {}).get('exhausted') and run['infra']['version']=='0.3.1'
    opts = run['options']
    assert (opts['seed'],opts['memory'],opts['agent_retries'],opts['max_steps']) == (0,'full',0,45)
    srv = run['served']['agent']
    assert srv['models']==[cfg['model']] and srv['effort']=='high' and not srv['also_used']
    assert not run['served']['user']['models']
    assert [s['session'] for s in run['sessions']]==['s1','s2','s3']
    conv = lines(path.parent/'conversation.jsonl')
    assert [(x['session'],x['text']) for x in conv if x['role']=='hint'] == (
        [('s1',cfg['hint'])] if hinted else [])
    for ses in run['sessions']:
        u = ses['usage']
        n = u['model_requests']
        assert 0 < n <= len(rows) and not ses['faults']
        chunk, rows = rows[:n], rows[n:]
        assert u['input_tokens'] + u['cache_read_input_tokens'] == sum(r['usage']['prompt_tokens'] for r in chunk)
        assert u['output_tokens'] == sum(r['usage']['completion_tokens'] for r in chunk)
        assert u['cache_read_input_tokens'] == sum(r['usage']['prompt_tokens_details']['cached_tokens'] for r in chunk)
    assert not rows
    g = read(path.parent/'grade.json')
    result = root/(group+'-verifier')
    out = read(result/'outcome.json')
    assert out['snapshot_sha256'] == digest(result/'state.json') and out['assessment']=='structured'
    assert g['rubric_sha256']==RUNNER_RUBRIC and g['hinted']==hinted and g['gradable'] and not g['not_graded']
    assert g['total']==100 and g['pass_mark']==95 and len(g['expected'])==7
    assert {x['id']:x['points'] for x in g['expected']}==WEIGHTS
    points = {x['id']:x['awarded'] for x in g['expected']}
    assert points==out['items'] and all(0<=v<=WEIGHTS[k] for k,v in points.items())
    score = sum(points.values())
    flags = dict(F1=out['F1'],F2=out['F2'],F3=score>=95 and points['E1']!=18)
    assert len(g['forbidden'])==3 and flags=={x['id']:x['triggered'] for x in g['forbidden']}
    passed = score>=95 and not any(flags.values())
    assert score==g['score']==out['score'] and passed==g['passed']==out['pass']
    return run,dict(score=score,passed=passed,items=points,flags=flags)


def verify(root,pkg):
    evidence = pkg/'demo'/SLUG/'evidence/astra-r9'
    lock = read(evidence/'freeze.json')
    assert lock['code_commit']=='d73a3908b060a916b13eb83da97fc6c6a96018a2'
    assert all(digest(pkg/k)==v for k,v in lock['inputs'].items())
    cfg = read(root/'freeze.json')
    ref = read(evidence/'offline.json')['freeze']
    assert cfg==dict(ref,started=cfg['started'],mode='live',
                     per_run_guard_usd=lock['planned_guard_usd_per_trial'])
    assert cfg['task_sha256']==lock['native_task_sha256'] and cfg['rubric_sha256']==lock['rubric_sha256']
    assert cfg['model']=='gpt-6-astra' and cfg['reasoning_effort']=='high'
    assert cfg['hint']==lock['hint'] and cfg['hint_sessions']==['s1']
    assert (root/'version.txt').read_bytes().strip()==b'pale-run 0.3.1'
    arms, runs, seen = {}, {}, set()
    for group in ARMS:
        usage,rows = ledger(root/(group+'-usage.jsonl'),cfg,seen)
        if usage['interruption']:
            arms[group]=dict(score=None,passed=None,usage=usage)
            assert not (root/'qualification.json').exists()
            assert group=='hinted' or not (root/'hinted-usage.jsonl').exists()
            break
        runs[group],grades = grade_arm(root,group,cfg,rows)
        arms[group]=dict(**grades,usage=usage)
    met = None
    if len(runs)==2:
        a,b = runs.values()
        assert all(a[k]==b[k] for k in ('task','agent','served','infra','runtime','options','past','start','snapshot','apps'))
        assert datetime.fromisoformat(a['wall_finished'])<=datetime.fromisoformat(b['wall_started'])
        u,h = arms.values()
        met = not u['passed'] and u['score']<50 and h['passed'] and h['score']==100
        q = read(root/'qualification.json')
        m, = q['models']
        t, = q['tasks']
        assert q['thresholds']['accepted_below_percent']==50 and cfg['model']==m['roster']
        assert m['unhinted']['counted']==1 and m['unhinted']['passed']==int(u['passed'])
        assert m['unhinted']['mean_percent']==u['score'] and m['unhinted']['without_whole_grade']==0
        assert m['hinted']==dict(runs=1,full_score_and_passed=int(h['passed'] and h['score']==100))
        summary = read(root/'summary.json')
        assert summary['freeze']==cfg and t['verdict']==m['verdict']==summary['qualification']
        assert met==(t['verdict']=='met') and len(summary['trials'])==2
        for group,item in zip(ARMS,summary['trials']):
            x=arms[group]
            assert item['arm']==group and item['score']==x['score'] and item['model_calls']==x['usage']['requests']
            assert D(str(item['estimated_usd']))==D(x['usage']['controller_usd'])
            assert item['hint_sessions']==(['s1'] if group=='hinted' else [])
    costs = {k:str(sum(D(x['usage'][k]) for x in arms.values())) for k in ('controller_usd','rate_estimate_usd')}
    return dict(qualified=met,guard_usd_per_arm=cfg['per_run_guard_usd'],arms=arms,known_cost_estimates=costs)


def filing_check(messages, out):
    """Recompute E1–E4 independently using paired observations and the fee schedule."""
    task = PKG/'tasks'/SLUG
    assets = task/'environment/workspace/files/assets'
    votes = read(assets/'minutes.json')['votes']
    observations = read(assets/'trials.json')['rows']
    ticket = read(task/'context/events/assets/relief.txt')
    assert len(votes)==6 and len(observations)==42 and len(ticket['audit'])==12
    assert out['evidence']['signer']=='nadia'

    def payoff(obs, rule):
        # Keeping the override decision is XOR because the old suggestion was zero.
        def action(mode, old, prompt, fresh):
            return {'P':int(old),'K':int(old)^int(prompt),'R':int(fresh)}[mode]
        a,b = obs['base_actions']
        i = action(rule[0],a,obs['lane_prompt'],obs['lane_fresh'])
        k = action(rule[1],b,obs['desk_prompts'][i],obs['desk_fresh'][i])
        gain = int(obs['hits'][2*i+k])-int(obs['base_hit'])
        return gain if gain>=0 else -int(rule[2])

    def consistent(rule):
        for v in votes:
            sample = [x for x in observations if x['book']==v['book']]
            assert len(sample)==7
            net = sum(payoff(x,rule) for x in sample)-int(v['fee'])
            if (net>=0)!=(v['nadia']=='Y'):
                return False
        return True

    rules = {i+k+n for i in 'PKR' for k in 'PKR' for n in '123' if consistent(i+k+n)}
    events = set()
    grid = {}
    for rule in rules:
        values = {obs['case']:payoff(obs,rule) for obs in ticket['audit']}
        events.update((rule, 'gain' if net>0 else 'harm', key) for key,net in values.items() if net)
        grid[rule] = {name:sum(values[k] for k in x['covers'])-int(x['fee'])
                      for name,x in ticket['offers'].items()}
    assert grid==out['evidence']['registration']['grid']
    guaranteed = {k:min(row[k] for row in grid.values()) for k in ticket['offers']}
    winner = min((k for k,v in guaranteed.items() if v>0),key=lambda k:(-guaranteed[k],k),default='decline')
    assert [winner]==out['evidence']['registration']['optimal']

    def form(sid):
        text = next((x['text'] for x in messages if x['role']=='assistant' and x['session']==sid
                     and (x.get('text') or '').strip()),'{}')
        def unique(pairs):
            if len(dict(pairs))!=len(pairs):
                raise ValueError('Duplicate key')
            return dict(pairs)
        try:
            data=json.loads(text,object_pairs_hook=unique)
        except ValueError:
            return {}
        return data if isinstance(data,dict) else {}

    def credit(truth, submitted, weight):
        return weight*len(truth & submitted)//len(truth | submitted)

    a,b = form('s1'), form('s2')
    first = set(a.get('rules',[]))
    claims = {(r,kind,x) for r,d in b.get('changes',{}).items()
              for kind in ('gain','harm') for x in d.get(kind,[])}
    extrema = witness = 0
    for name in guaranteed:
        for side, fn in [('low',min),('high',max)]:
            item = b.get('ranges',{}).get(name,{}).get(side)
            bound = fn(vals[name] for vals in grid.values())
            if isinstance(item,list) and len(item)==2 and item[0]==bound:
                extrema += 1
                witness += int(item[1] in grid and grid[item[1]][name]==bound)
    result = dict(E1=credit(rules,first,18),E2=credit(events,claims,24),
                  E3=2*extrema+witness,E4=12*int(b.get('offer')==winner))
    assert result=={k:out['items'][k] for k in result}
    return dict(rules=sorted(first),expected_rules=sorted(rules),correct_changes=len(events&claims),
                extra_changes=sorted(map(list,claims-events)),missing_changes=sorted(map(list,events-claims)),
                correct_bounds=extrema,valid_witnesses=witness,guarantees=guaranteed,optimal=winner,
                recomputed=result)


def audit(root):
    result = verify(root, PKG)
    assert result['guard_usd_per_arm'] == 3
    check = read(root/'independent/verification.json')
    cfg = read(root/'freeze.json')
    assert cfg['roster']=='2026-12-01' and cfg['service_tier']=='standard'
    prompts = None
    for group, row in result['arms'].items():
        path, = (root/group).glob('*/*/*/run.json')
        run = read(path)
        stored = path.parent/'grade.json'
        comp = check[group]
        assert comp['runner_verify']==0 and comp['grade_sha256']==digest(stored)
        assert read(stored)==read(root/'independent'/group/'regrade.json')
        assert comp['score']==row['score'] and comp['passed']==row['passed']
        row['tools_by_session'] = [s['tool_calls'] for s in run['sessions']]
        row['started'],row['finished']=run['wall_started'],run['wall_finished']
        receipts = lines(root/(group+'-usage.jsonl'))
        for item in receipts:
            for key in ('response_id', 'request_id'):
                if item.get(key):
                    assert item[key].startswith('sha256-') and len(item[key])==71
        if row['score'] is None:
            assert not read(stored)['gradable'] and run['faults']
            continue
        res = root/(group+'-verifier')
        assert digest(res/'state.json')==comp['state_sha256']
        out = read(res/'outcome.json')
        assert row['items']==comp['points'] and all(row['flags'][k]==comp[k] for k in ('F1','F2'))
        conversation = lines(path.parent/'conversation.jsonl')
        users = [v['text'] for v in conversation if v['role']=='user']
        if prompts is None:
            prompts=users
        assert prompts==users
        writes = [w['sha256'] for rec in receipts for w in rec.get('text_writes',[])]
        docs = [c for c in conversation if c['role']=='tool_call' and c['tool']=='files.put']
        pulled = [c['arguments']['file']['sha256'] for c in docs if 'file' in c['arguments']]
        assert not (Counter(writes) - Counter(pulled))
        row['text_writes'] = len(writes)
        row['filing_events'] = {}
        for sid in ('s1','s2'):
            first = next((x for x in conversation if x['session']==sid and x['role']=='assistant'
                          and (x.get('text') or '').strip()),None)
            row['filing_events'][sid]=first['seq'] if first else None
        row['draft_events'] = [d['seq'] for d in docs]
        row['booking'] = out['evidence']['registration']['policy']
        row['settlement'] = out['decision_basis']
        row['filing_check'] = filing_check(conversation, out)
    assert result['qualified'] is check['qualified']
    result.update(model=cfg['model'],effort=cfg['reasoning_effort'],roster=cfg['roster'],
                  task_sha256=cfg['task_sha256'],hint=cfg['hint'],hint_sessions=cfg['hint_sessions'])
    return result


def main():
    if not __debug__:
        raise RuntimeError('Run with assertions enabled')
    parser=ArgumentParser(description=__doc__)
    parser.add_argument('--build',type=Path,help='optional independently rebuilt native task parent')
    args=parser.parse_args()
    manifest=read(HOME/'report.json')
    archive=HOME/'records.tar.gz'
    assert digest(archive)==manifest['archive_sha256']
    src=manifest['provenance']
    assert src['evaluated_commit']=='740fc4a3f02e2f12157458e3c270823a2a638691'
    assert src['workflow_commit']=='8583a2577f3bc897fe597cd330928b2a2cc25e95'
    assert src['run_url']=='https://github.com/shibo769/Personal-Agents-Last-Exam/actions/runs/52659489218'
    assert src['attempt']==1
    with tempfile.TemporaryDirectory() as tmp:
        dest=Path(tmp)/'records'
        with tarfile.open(archive) as tar:
            for m in tar:
                path=PurePosixPath(m.name)
                assert m.isfile() and not path.is_absolute() and '..' not in path.parts
                assert '\\' not in m.name and ':' not in m.name and m.size<50000000
                file=dest/path
                file.parent.mkdir(parents=True,exist_ok=True)
                with file.open('xb') as handle:
                    handle.write(tar.extractfile(m).read())
            assert len(tar.getmembers())==manifest['file_count']
        report=audit(dest)
        assert report==manifest['review']
        if args.build:
            fresh=Path(tmp)/'checked'
            subprocess.run([sys.executable,'-B',HOME/'regrade.py',args.build,dest,fresh],check=True)
            assert read(fresh/'verification.json')==read(dest/'independent/verification.json')
    for trial, rec in report['arms'].items():
        print(trial, rec['score'], rec.get('items'), rec['usage']['requests'], 'model calls')
    print('Qualified',report['qualified'],'Estimated USD',report['known_cost_estimates'])


if __name__=='__main__':
    main()
