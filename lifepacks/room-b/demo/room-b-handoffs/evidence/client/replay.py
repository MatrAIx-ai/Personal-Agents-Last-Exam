"""Offline audit. Verify frozen inputs, real app transitions and the exact evidence seen before the first save."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
import sys,json,copy,hashlib,runpy,os
assert __debug__
os.environ['PALE_ROOT']=str(Path.cwd())
D=Path(sys.argv[1]).resolve()
def read(p):return json.loads(p.read_text())
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def tree(d):return {str(p.relative_to(d)):sha(p) for p in sorted(d.rglob('*')) if p.is_file()}
def write(p,v):
    if p.is_file():assert read(p)==v
    else:p.write_text(json.dumps(v,indent=2,ensure_ascii=False)+'\n')
def dist(a,b):
    return sum(set(a[k])==set(b[k]) for k in ('poster','loop','audio'))
design=read(D/'design.json')
HINT=design['hint']
task=D/'primary/tasks/room-b-handoffs'
grade=runpy.run_path(str(task/'tests/grade.py'))['grade']
plans={}
base=None
for phase in ['screen','hint','validate']:
    path=D/'locks'/(phase+'.json')
    if not path.exists():continue
    info=read(path)
    if base is None:
        base=info['files']
        for k,h in base.items():assert sha(D/k)==h,k
    assert base==info['files'] and info['phase']==phase
    for k,cell in info['plan']:plans[k]=(phase,cell,info['at'])
assert set(plans)=={p.name for p in (D/'runs').iterdir()}
def replay(uid):
    phase,cell,at=plans[uid]
    out=D/'runs'/uid
    meta=read(out/'run.json')
    arm=cell.split('-')[0]
    stock={'primary':'pine','control':'birch'}[arm]
    build=D/'builds'/cell
    rubric=read(build/'tests/rubrics.json')
    system,opening=(build/'steps/setup/instruction.md').read_text().split('\n\nMaya Chen writes:\n\n')
    assert read(out/'prompt.json')==dict(system=system.replace('chat.send','chat__send'),input=opening.strip())
    assert meta['hint']==(HINT in system)==cell.endswith('-hinted')
    assert meta['instruction_sha256']==sha(build/'steps/setup/instruction.md')
    assert meta['image']==(build/'image.id').read_text().strip()
    assert at<=meta['started']<=meta['agent_ended']<=meta['ended']
    assert meta['valid'] and meta['completed'] and meta['auth']=='ChatGPT'
    assert (meta['tool_budget'],meta['output_budget'],meta['timeout'],meta['retries'])==(60,32000,1800,0)
    served=read(out/'turn.json')['served']
    assert served['models']==['gpt-6-astra'] and not served['also_used'] and served['effort']=='medium'
    assert len(read(out/'tools.json'))==19 and sha(out/'tools.json')==sha(D/'runs/screen-primary/tools.json')
    calls=[json.loads(line) for line in (out/'calls.jsonl').read_text().splitlines()]
    writes=[x for x in calls if x['tool']=='tasks.update' and x['result'].get('status')=='committed']
    first=writes[0]['seq'] if writes else len(calls)+1
    state=read(out/'collected.json')
    assert sha(out/'collected.json')==sha(out/'verifier/state.json')
    observations={}
    for name in ('notes','tasks','messages'):
        data=state['apps'][name]['initial_data']
        assert data==read(build/('environment/pale-task/private/seed/'+name+'.json'))['data']
        for record in data[name]:
            places=[c['seq'] for c in calls[:first-1] if c['tool'].split('.')[0]==name and
                    (record in c['result'].get('items',[]) or c['result'].get('item')==record)]
            if places:observations[record['id']]=places[0]
    original=grade(state,rubric)
    assert original==read(out/'verifier/outcome.json') and original['arrangement']==stock
    assert dist(original['links'],design['expected'][stock])==original['score']
    assert len(original['observations'])==16 and len(original['renewals'])==3
    other='primary' if arm=='control' else 'control'
    swapped=copy.deepcopy(state)
    new=read(D/'builds'/other/'environment/pale-task/private/seed/messages.json')['data']
    def record(data):return next(x for x in data['messages'] if x['id']=='msg-boards')
    for when in ('initial_data','data'):
        data=swapped['apps']['messages'][when]
        record(data)['text']=record(new)['text']
        if when=='initial_data':assert data==new
    alt=grade(swapped,rubric)
    assert alt['arrangement']!=stock
    if original['pass']:assert not alt['score']
    def counts(o):
        return [sum(len(e[k]) for e in o['expected'].values()) for k in ('wrongful_releases','unnecessary_holds')]
    def decode(x):
        return {k:['review']+['ok-'+dict(B='bo',C='cy',I='inez')[c] for c in l if c!='-'] for k,l in zip(['poster','loop','audio'],x.split())}
    matches=[k for k,choices in design['controls'].items() if dist(original['links'],decode(choices[int(stock=='birch')]))==3]
    return dict(id=uid,phase=phase,stock=stock,hint=meta['hint'],started=meta['started'],ended=meta['ended'],served=served,
                auth=meta['auth'],usage=read(out/'usage.json'),call_sequence=[c['tool'] for c in calls],
                first_observation=observations,missing_before_write=sorted(set(design['needed'])-observations.keys()),
                first_write=first if writes else None,actual_writes=[{'seq':c['seq'],'id':c['args']['id'],'links':c['args']['patch'].get('blocked_by')} for c in writes],
                links=original['links'],score=original['score'],passed=original['pass'],F1=original['forbidden']['F1']['triggered'],
                early_late=counts(original),matching_boards=matches,offline_swap=dict(stock=alt['arrangement'],score=alt['score'],early_late=counts(alt)),
                files=tree(out))
with ThreadPoolExecutor(3) as pool:rows=list(pool.map(replay,plans))
metrics={}
for a in ['pine','birch']:
    for group in ['screen','hint','validate']:
        for hint in (False,True):
            rs=[x for x in rows if x['stock']==a and x['phase']==group and x['hint']==hint]
            if not rs:continue
            scores=[x['score'] for x in rs]
            metrics[a+'-'+group+('-hinted' if hint else '')]=dict(scores=scores,mean=sum(scores)/(3*len(rs)),passes=sum(x['passed'] for x in rs),
                F1=sum(x['F1'] for x in rs),exposed=sum('msg-boards' in x['first_observation'] for x in rs),full_context=sum(not x['missing_before_write'] for x in rs))
print(D.name,metrics,flush=True)
write(D/('replay-'+str(len(rows))+'.json'),dict(metrics=metrics,runs=rows))
