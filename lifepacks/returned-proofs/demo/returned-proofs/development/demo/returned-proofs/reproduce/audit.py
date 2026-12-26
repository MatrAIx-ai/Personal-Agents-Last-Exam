"""Author-side offline audit. No services, credentials or models needed."""
import sys, json, hashlib, statistics, collections
from datetime import datetime
from zoneinfo import ZoneInfo
from pathlib import Path
sys.dont_write_bytecode=True
root=Path(__file__).resolve().parent
pkg=root.parents[2]
task=pkg/'tasks/returned-proofs'
ev=pkg/'demo/returned-proofs/evidence'
sys.path.insert(0,str(task/'tests'))
from test_outcomes import grade_snapshot,read
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def inventory(d):
 return {f.relative_to(d).as_posix():digest(f) for f in d.rglob('*') if f.is_file() and '__pycache__' not in f.parts and f.name!='.DS_Store'}
def aggregate(rows):
 complete=[r for r in rows if r['valid']]
 return dict(attempts=len(rows),valid=len(complete),passes=sum(r['pass'] for r in complete),scores=[r['score'] for r in complete],mean=statistics.mean(r['score'] for r in complete) if complete else None)
def app_checks():
 index=read(task/'context/user/history.json')
 wh=task/'environment/workspace'
 notes={n['id']:n for n in read(wh/'notes/seed.json')['notes']}
 earlier=ev/'inputs/c/tasks/returned-proofs'
 short={n['id']:n for n in read(earlier/'environment/workspace/notes/seed.json')['notes']}
 assert len(short)==36 and len(notes)==100
 assert all(n==notes[k] for k,n in short.items())
 assert all(n['archived'] for k,n in notes.items() if k not in short)
 before,after=inventory(earlier),inventory(task)
 assert before.keys()==after.keys()
 assert {k for k in before if before[k]!=after[k]}=={'environment/workspace/notes/seed.json','context/user/history.json','task.toml'}
 dates=set()
 for x in index['records']:
    at=datetime.fromisoformat(x['at'])
    assert at<datetime.fromisoformat(index['cutoff'])
    dates.add(at.astimezone(ZoneInfo(index['timezone'])).date().isoformat())
    if x['app']=='files':
        sha=digest(wh/'files/assets'/x['title'])
    else:
        n=notes[x['object_id']]
        assert n['updated_at']==x['at'] and n['title']==x['title']
        sha=hashlib.sha256(n['body'].encode()).hexdigest()
    assert sha==x['body_sha256']
 assert len(dates)==index['distinct_dates']==96 and len(index['records'])==108
 return dict(records=108,notes=len(notes),archived=sum(n['archived'] for n in notes.values()),dates=len(dates),first=min(dates),last=max(dates),timezone=index['timezone'])
def trace(p):
 calls=[json.loads(x) for x in (p/'ledger.jsonl').read_text().splitlines()]
 notes=set();early=set();wrote=False; paths=[]; search=[]
 for x in calls:
    if x['result'].get('isError'):continue
    c=x['call'];a=c['arguments']
    if c['name']=='read_note':
        notes.add(a['id'])
        if not wrote:early.add(a['id'])
    if c['name']=='list_notes' and a.get('include_inactive'):search.append(a.get('query','*'))
    if c['name']=='save_file':
        wrote=True;paths.append(a['path'])
 return dict(calls=len(calls),notes_before_first_save=len(early),notes_read=len(notes),archive_queries=search,
             evidence_before_first_save=sorted(k for k in early if k in ('note-j17','note-j23','note-j32','note-j34','note-j36','note-keys','note-w31')),
             saved=paths)
def summarize():
 results={'history':app_checks(),'batches':{},'oracle':{}}
 qhash=collections.defaultdict(set)
 for planfile in sorted((ev/'batches').glob('*/plan.json')):
    d=planfile.parent;cfg=read(planfile)
    assert cfg['runner_sha']==digest(root/'runner/run.py') and cfg['tools_sha']==digest(root/'runner/desk.py')
    b=cfg['design'];inp=ev/'inputs'/b
    assert digest(inp/'manifest.json')==cfg['inputs_sha']
    actual=inventory(inp if b!='d' else pkg)
    for k,h in read(inp/'manifest.json')['files'].items():assert actual[k]==h,k
    rows=[]
    for run in cfg['runs']:
        path=d/run;r=read(path/'run.json')
        assert 'finished' in r and r['started']>=cfg['created']
        assert r['model']==cfg['model'] and r['effort']==cfg['effort']=='low' and r['timeout_seconds']==cfg['session_timeout_seconds']==240
        assert r['runner_sha']==cfg['runner_sha'] and r['tools_sha']==cfg['tools_sha']
        arm='hinted' if run=='hinted' else 'plain'
        assert r['hinted']==(arm=='hinted')
        assert r['build_sha']==cfg['build_sha'][arm]==digest(d/(arm+'.json'))
        row=dict(id=run,model=r['model'],status=r['status'],hinted=r['hinted'],valid=r['status']=='completed',elapsed_seconds=r['elapsed_seconds'])
        for s in r['sessions']:
            sid=s['session'];folder=path/sid
            if s.get('request_sha'):
                assert digest(folder/'request.md')==s['request_sha']
                if b in ('c','d'):qhash[(arm,sid)].add(s['request_sha'])
            if not s.get('snapshot_sha'):continue
            assert s['snapshot_sha']==digest(folder/'state.json')
            result=read(folder/'score/outcome.json')
            if b in ('c','d'):assert grade_snapshot(read(folder/'state.json'))==result
            assert result['score']==s['score']
            row[sid]=dict(**trace(folder),score=result['score'],points={k:v['points'] for k,v in result['items'].items()})
        if row['valid']:
            assert len(r['sessions'])==2 and r['final_reward']['score']==row['s2']['score']
            assert bool(r['final_reward']['pass'])==result['pass']
            row['pass']=result['pass'];row['score']=result['score']
        rows.append(row)
    results['batches'][d.name]=dict(design=b,model=cfg['model'],plain=aggregate([r for r in rows if not r['hinted']]),hinted=aggregate([r for r in rows if r['hinted']]),runs=rows)
 assert len(qhash)==4 and all(len(x)==1 for x in qhash.values())
 for p in sorted((ev/'verification/d/replays').glob('*/score')):
    result=grade_snapshot(read(p/'state.json'))
    assert result==read(p/'outcome.json')
    results['oracle'][p.parent.name]={'score':result['score'],'pass':result['pass']}
 assert len(results['oracle'])==13
 return results
if __name__=='__main__':
 data=summarize()
 assert read(ev/'results.json')==data
 for k,h in read(pkg/'manifest.json')['files'].items():assert digest(pkg/k)==h,k
 print('PASS: original inputs, date coverage, unchanged 36-note subset, requests, tools, dual handoffs, verifier snapshots, 13 deterministic trajectories and package digests')
 for name,r in data['batches'].items():print(name,r['model'],r['plain'],r['hinted'])
