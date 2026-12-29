"""Regrade the saved PALE states and check the one-word intervention. Uses only local files."""
import sys,hashlib,json,copy
from pathlib import Path
from datetime import datetime
from zoneinfo import ZoneInfo
sys.dont_write_bytecode=True
host=Path(__file__).resolve().parent
pkg=host.parents[2]
t=pkg/'tasks/river-letters'
ev=host.parent/'evidence'
data=ev/'pilots'
sys.path.insert(0,str(t/'tests'))
from test_outcomes import grade_snapshot
def read(p):return json.loads(p.read_text())
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def inspect():
    plan=read(data/'plan.json')
    assert sha(data/'inputs.json')==plan['inputs_sha']
    assert plan['runner_sha']==sha(host/'runner/run.py') and plan['tools_sha']==sha(host/'runner/desk.py')
    for k,h in read(data/'inputs.json')['files'].items():assert sha(pkg/k)==h,k
    ix=read(t/'context/user/history.json')
    notes={r['id']:r for r in read(t/'environment/workspace/notes/seed.json')['notes']}
    days=set()
    for entry in ix['records']:
        at=datetime.fromisoformat(entry['at'])
        assert at<datetime.fromisoformat(ix['cutoff'])
        days.add(at.astimezone(ZoneInfo(ix['timezone'])).date())
        if entry['app']=='files':
            digest=sha(t/'environment/workspace/files/assets'/entry['title'])
        else:
            note=notes[entry['object_id']]
            assert note['updated_at']==entry['at']
            digest=hashlib.sha256(note['body'].encode()).hexdigest()
        assert digest==entry['body_sha256']
    assert len(days)==ix['distinct_dates']==67 and len(ix['records'])==72 and len(notes)==69
    results={'distinct_dates':len(days),'history_records':len(ix['records']),'pilots':{},'controls':{}}
    requests={'plain':set(),'hinted':set()}
    assert set(k.name for k in data.iterdir() if k.is_dir())==set(plan['runs']) and len(plan['runs'])==8
    for run,c in plan['runs'].items():
        path=data/run
        cfg=read(path/'run.json')
        arm=c['arm']
        assert cfg['started']>=plan['created'] and cfg['status']=='completed'
        assert cfg['model']==c['model'] and cfg['effort']==plan['effort'] and cfg['timeout_seconds']==plan['timeout_seconds']
        assert cfg['hinted']==(arm=='hinted')
        assert cfg['runner_sha']==plan['runner_sha'] and cfg['tools_sha']==plan['tools_sha']
        assert cfg['build_sha']==plan['build_sha'][arm]==sha(data/(arm+'.json'))
        d=path/'s1'
        row=read(d/'run.json')
        assert row['snapshot_sha']==sha(d/'state.json') and row['request_sha']==sha(d/'request.md')
        requests[arm].add((d/'request.md').read_text())
        snap=read(d/'state.json')
        assert (d/'answer.txt').read_text().strip()==[m['text'] for m in snap['chat']['messages'] if m['role']=='assistant'][-1].strip()
        report=grade_snapshot(snap)
        assert report==read(d/'score/outcome.json') and report['score']==cfg['final_reward']['score']
        calls=[json.loads(line)['call'] for line in (d/'ledger.jsonl').read_text().splitlines()]
        assert len(calls)==row['calls']
        results['pilots'][run]=dict(score=report['score'],passed=report['pass'],seconds=cfg['elapsed_seconds'],archive_search=any(r['name']=='list_notes' and r['arguments'].get('include_inactive') for r in calls),notes_read=sorted(set(r['arguments']['id'] for r in calls if r['name']=='read_note')),saves=sum(x['name']=='save_file' for x in calls))
    assert all(len(v)==1 for v in requests.values())
    hint=(t/'tests/hints.md').read_text().strip()
    assert hint in next(iter(requests['hinted'])) and hint not in next(iter(requests['plain']))
    states={k:read(ev/'controls'/(k+'.json')) for k in ['plain','flip']}
    def history(s):return {n['id']:n for n in s['apps']['notes']['initial_data']['notes']}
    left=copy.deepcopy(history(states['plain']))
    left['note-cover']['body']=left['note-cover']['body'].replace('Keep West with me.','Keep East with me.')
    assert left==history(states['flip'])
    assert states['plain']['apps']['files']['initial_data']==states['flip']['apps']['files']['initial_data']
    for output,state in states.items():
        for context,w in states.items():
            m=copy.deepcopy(state)
            m['apps']['notes']=w['apps']['notes']
            result=grade_snapshot(m)
            assert result['score']==(100 if output==context else 20) and result['pass']==(output==context)
            assert result['forbidden']['F1']['triggered']==(output!=context)
            results['controls'][output+'_answer_on_'+context+'_notes']=dict(score=result['score'],passed=result['pass'],F1=result['forbidden']['F1']['triggered'])
    return results
if __name__=='__main__':
    report=inspect()
    if (ev/'results.json').exists():
        assert report==read(ev/'results.json')
        for k,v in read(pkg/'manifest.json')['files'].items():assert sha(pkg/k)==v,k
        print('PASS: 72 records, 8 fresh pilot states, 2 reference runs, 4 cross-checks, all package digests')
    else:
        print(json.dumps(report,indent=2,ensure_ascii=False))
