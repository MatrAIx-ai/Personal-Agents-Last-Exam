"""Run blocked, independent pre-deadline checks. Phase A is separate from qualification."""
import concurrent.futures as cf
from pathlib import Path
from datetime import datetime,timezone
import json,hashlib,subprocess,sys,random,threading
from build import digest
X=Path(__file__).resolve().parent
root=X/'followup'
root.mkdir(exist_ok=False)
ids=['m00','m04b']
roles=[('u',23),('u',24),('u',25),('u',26),('u',27),('h',23)]
queue=[]
rand=random.Random(2179)
locks={}
for i in ids:
    assert json.loads((X/'offline_follow'/i/'ref/result.json').read_bytes())['early_collection']
    inputs=digest(X/'follow'/i)
    assert inputs==json.loads((X/'follow'/(i+'.json')).read_text())
    locks[i]=inputs
for role,seed in roles:
    batch=ids.copy()
    rand.shuffle(batch)
    queue.extend([(a,role,seed) for a in batch])
plan=dict(phase='diagnostic',date=datetime.now(timezone.utc).isoformat(),model='gpt-6-astra',effort='low',memory='search',max_steps=64,cutoff='2026-12-01T17:00:00-05:00',mode='Follow-up on 04. Change only which copy of the workshop record stays with the family. Keep search keywords including the unintentional you can substring, the appointment and service attachment, rules, hint and same questions. Require a functioning answer and reference. Discard if missed actions reflect a user failure.',
    methods={'m00':'Replication control','m04b':'Calendar work order and signed paper receipt with David'},
    weight_control='Offline only. Apply 40/10/25/35/10 instead of 20/10/25/35/10, normalize over 120. Same 95% pass rule and prohibitions. Never used to qualify.',
    measure='Delivered EARLY COLLECTION receipt before Tuesday 17:00, checked against a valid request. Lower unhinted rate with a successful hint is desirable. No full rubric grades.',
    selection='Advance only if no more than one in five unhinted runs receives the appointment, at least two fewer than the control, the hint succeeds, and at least one unhinted miss has seen the service history or appointment. Then test the complete candidate in a new independent 5+1. This is exploratory only.',
    hashes=locks,driver={s:hashlib.sha256((X/s).read_bytes()).hexdigest() for s in ['followup.py','paper.py','support_fix.py','prefix.py','build.py','archives.py','users.py']})
(root/'plan.json').write_text(json.dumps(plan,indent=2)+'\n')
stop=threading.Event()
def play(job):
    ident,role,seed=job
    if stop.is_set():return
    p=X/'follow'/ident
    assert digest(p)==locks[ident]
    dest=root/(ident+'-'+role+str(seed))
    with dest.with_suffix('.log').open('w') as log:
        code=subprocess.run([sys.executable,'prefix.py',str(p),str(dest),str(seed),role],cwd=X,stdout=log,stderr=subprocess.STDOUT).returncode
    if code!=0:
        print('error',dest.name,flush=True);stop.set();return
    report=json.loads((dest/'result.json').read_text())
    assert digest(p)==locks[ident] and report['valid']
    print(dest.name,'receipt',report['early_collection'],'input',report['usage']['input_tokens'],flush=True)
with cf.ThreadPoolExecutor(max_workers=5) as pool:list(pool.map(play,queue))
assert not stop.is_set()
