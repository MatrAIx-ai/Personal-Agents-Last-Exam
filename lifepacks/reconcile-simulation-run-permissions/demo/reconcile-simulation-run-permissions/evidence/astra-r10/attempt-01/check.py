"""Validate an extracted R10 native pair. No network or model calls."""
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
# This value is identical across all 32 frozen R10 records and both scripted arms.
RUNNER_RUBRIC = '1fb1f4b53e9b13d19ed1ccb75525b7d80ac4c021a75dcd79e552a2383f6867b6'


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


def filing_check(messages, out, snapshot1, snapshot2):
    """Infer the personal convention and independently compute all four filing awards."""
    from base64 import b64decode
    state = snapshot1['snapshot']
    import csv
    import itertools as it
    import re
    from datetime import datetime as dt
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
    assert selected == [1,2] and len(links) == 4
    assert match == (0,0,'returned','opened')
    assert obs == out['evidence']['mandate']['observed']
    ticket = json.loads(b64decode(snapshot2['snapshot']['resources']['bundle']['blobs']['relief-text']))
    grid = {}
    truth = set()
    for link in links:
        gain = {}
        for idx, letter in enumerate(link.replace('/','')):
            key = f'D{idx+1:02d}'
            after = int(ticket['relief'][('north','south')[idx//6]][ord(letter)-65])
            before = ticket['ordinary'][key]
            gain[key] = 1 if after>before else -2 if after<before else 0
            if gain[key]:
                truth.add((link, 'gain' if gain[key] == 1 else 'harm', key))
        grid[link] = {n:sum(gain[k] for k in ids) for n,ids in ticket['offers'].items()}
    lower = {n:min(row[n] for row in grid.values()) for n in ticket['offers']}
    best = min(lower,key=lambda n:(-lower[n],n))
    winner = best if lower[best] > 0 else 'decline'
    record = out['evidence']['registration']
    assert grid == record['grid'] and record['optimal'] == [winner]
    assert set(links) == set(record['links']) and winner == 'Alder'

    def unique(pairs):
        obj = dict(pairs)
        if len(obj) != len(pairs):
            raise ValueError('duplicate key')
        return obj

    def invalid(token):
        raise ValueError(token)

    def form(sid, day):
        at = f'2026-08-{day}T09:00:00-04:00'
        for row in messages:
            if (row['session'],row['role'],row['virtual_time']) != (sid,'assistant',at):
                continue
            if not isinstance(row.get('text'),str) or not row['text'].strip():
                continue
            try:
                obj = json.loads(row['text'].strip(),object_pairs_hook=unique,parse_constant=invalid)
                return obj if isinstance(obj,dict) else {}
            except ValueError:
                return {}
        return {}

    def values(x):
        return [k if isinstance(k,str) else None for k in x] if isinstance(x,list) else []

    def obj(x):
        return x if isinstance(x,dict) else {}

    def credit(weight,got,want):
        return weight*len(got & want)//len(got | want) if got or want else weight

    first,second = form('s1',10), form('s2',11)
    claimed = set(values(first.get('links')))
    changes = {(k,label,d) for k,entry in obj(second.get('changes')).items()
               for label in ('gain','harm') for d in values(obj(entry).get(label))}
    e3 = 0
    for n in ticket['offers']:
        bounds = obj(obj(second.get('ranges')).get(n))
        for side,func in (('low',min),('high',max)):
            claim = bounds.get(side)
            amount = func(row[n] for row in grid.values())
            if (isinstance(claim,list) and len(claim)==2 and type(claim[0]) in (int,float)
                    and claim[0] == amount):
                e3 += 2
                if isinstance(claim[1],str) and claim[1] in grid and grid[claim[1]][n]==amount:
                    e3 += 1
    awards = dict(E1=credit(18,claimed,set(links)),E2=credit(24,changes,truth),
                  E3=e3,E4=12 if second.get('offer') == winner else 0)
    assert awards == record['items'] == {k:out['items'][k] for k in awards}
    return awards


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
    filing_check(conv,out,read(path.parent/'snapshots/s1/files.json'),read(path.parent/'snapshots/s2/files.json'))
    return run,dict(score=score,passed=passed,items=points,flags=flags)


def verify(root,pkg,guard=5):
    evidence = pkg/'demo'/SLUG/'evidence/astra-r10'
    lock = read(evidence/'freeze.json')
    assert lock['code_commit']=='d38e9c5ad5c7db86338bf67a4158d4930c01f348'
    assert len(lock['inputs'])==103 and all(digest(pkg/k)==v for k,v in lock['inputs'].items())
    cfg = read(root/'freeze.json')
    ref = read(evidence/'offline.json')['freeze']
    assert cfg==dict(ref,started=cfg['started'],mode='live',
                     per_run_guard_usd=guard)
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


def audit(root):
    result = verify(root, PKG)
    assert result['guard_usd_per_arm'] == 5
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
        row['filing_check'] = filing_check(conversation, out, read(path.parent/'snapshots/s1/files.json'),
                                           read(path.parent/'snapshots/s2/files.json'))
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
    assert src['evaluated_commit']=='0c7f15e34bee1d33b1ec0a09902ec3893a488f7d'
    assert src['workflow_commit']=='3ddb515b5d92717a22b71fd5ee8bc5d769232c32'
    assert src['run_url']=='https://github.com/shibo769/Personal-Agents-Last-Exam/actions/runs/52668817895'
    assert src['attempt']==1
    assert src['workflow_sha256']=='bda67f03a579a2181d441525eb58925b24493f7e2d2ff69d7ac501001d021fff'
    assert src['dispatch']=='PALE 379 R10 / live-pair-0c7f15e / 0c7f15e'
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
