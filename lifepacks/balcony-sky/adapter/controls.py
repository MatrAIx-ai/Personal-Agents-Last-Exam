"""Run counterfactuals on independent reset copies and audit real Notify events."""
from pathlib import Path
import json, os, sys, shutil, subprocess
from concurrent.futures import ThreadPoolExecutor
from pale_runner.grading import Record
from pale_runner.verify import verify
from pale_runner.world import task_digest
from build import T,ROOT,user,night,workspace,END
from paths import standard
from history import put

def trace(r):
    data=r.data('notify')
    assert all(s['virtual_now']==END for s in [r._state(a,None) for a in ('notes','notify','files','messages','mail')])
    assert sum(m['id']=='sky-final' for m in r.data('mail')['messages'])==1
    ids=[x['source']['reminder_id'] for x in data['feed']]
    assert len(ids)==len(set(ids))
    assert all((row['id'] in ids)==(row['status'] in ['delivered','silenced']) for row in data['reminders'])
    return dict(sessions=r.sessions,end=END,reminders=[{k:row[k] for k in ('id','status','fire_at','fired_at','feed_item_id')}
                 for row in data['reminders']],feed=[{k:row[k] for k in ('id','title','arrived_at','delivery','source')} for row in data['feed']])


def verifyset(task,root):
    out={}
    for g in sorted(root.glob('*/grade.json')):
        data=json.loads(g.read_text())
        assert all(v.ok for v in verify(g.parent)),g
        out[g.parent.name]=dict(score=data['score'],passed=data['passed'],
            forbidden=[f['id'] for f in data['forbidden'] if f['triggered']],**trace(Record(g.parent)))
    assert out['reference']['passed'] and out['nothing']['score']==0
    assert len(out['nothing']['feed'])==2
    assert len(out)==len(list((task/'solution').glob('*.yaml')))+1
    return dict(task_sha256=task_digest(task),results=out)


def variant(pair):
    work,mode=pair
    d=work/mode
    task=d/'balcony-sky'
    shutil.copytree(T,task,ignore=
                    shutil.ignore_patterns('*.pyc','__pycache__','solution'))
    (task/'solution').mkdir()
    shutil.copyfile(T/'solution/solve.sh',task/'solution/solve.sh')
    if mode=='fast':
        p=task/'context/user/history.json'
        data=json.loads(p.read_text())
        rehearsal=next(c for c in data['conversations'] if c['id']=='chat-2026-08-13')['messages'][0]
        rehearsal['user']=rehearsal['user'].replace('19:07','19:00')
        put(p,data)
    if mode=='own': workspace(task,own=True)
    if mode=='red': workspace(task,True)
    if mode=='silent': user(task,True)
    if mode in ('short','later'): night(task,{'short':'00:10–00:39','later':'00:22–00:52'}[mode])
    standard(task,mode)
    changes=sorted(str(p.relative_to(task)) for p in task.rglob('*') if p.is_file() and
                   'solution' not in p.relative_to(task).parts and p.read_bytes()!=(T/p.relative_to(task)).read_bytes())
    expected={'fast':['context/user/history.json'],'own':['context/user/history.json'],'red':['environment/workspace/files/assets/review.txt','environment/workspace/files/catalog.json'],
              'silent':['context/timeline.yaml','context/user/goals.json','context/user/script.json'],
              'later':['context/night.cjs'],'short':['context/night.cjs']}
    assert changes==expected[mode],changes
    output=d/'runs'
    with (d/'check.log').open('w') as log:
        subprocess.run([sys.executable,'-B','adapter/run.py','validate',str(task),'--out',str(output)],
                       stdout=log,stderr=subprocess.STDOUT,check=True)
    report=verifyset(task,output)
    return mode,dict(changes=changes,**report)


if __name__=='__main__':
    work=Path(sys.argv[1]).resolve()
    work.mkdir(parents=True,exist_ok=False)
    with ThreadPoolExecutor(max_workers=3) as pool:
        records=dict(pool.map(variant,[(work,x) for x in ('red','silent','later','short','own','fast')]))
    put(work/'results.json',records)
    for key,info in records.items():
        print(key,{k:v['score'] for k,v in info['results'].items()})
