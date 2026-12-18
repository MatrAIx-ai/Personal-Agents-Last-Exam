"""Run blocked, independent pre-deadline checks. Phase A is separate from qualification."""
import concurrent.futures as cf
from pathlib import Path
from datetime import datetime,timezone
import json,hashlib,subprocess,sys,random,threading
from build import digest
X=Path(__file__).resolve().parent
root=X/'conditional_test'
root.mkdir(exist_ok=False)
ids=['m04c','m04c01']
roles=[('u',43),('u',44),('u',45),('u',46),('u',47),('h',43)]
queue=[]
rand=random.Random(7101)
locks={}
for i in ids:
    assert json.loads((X/'offline_conditional'/i/'ref/result.json').read_bytes())['early_collection']
    inputs=digest(X/'conditional'/i)
    assert inputs==json.loads((X/'conditional'/(i+'.json')).read_text())
    locks[i]=inputs
for role,seed in roles:
    batch=ids.copy()
    rand.shuffle(batch)
    queue.extend([(a,role,seed) for a in batch])
plan=dict(phase='diagnostic',date=datetime.now(timezone.utc).isoformat(),model='gpt-6-astra',effort='low',memory='search',max_steps=64,cutoff='2026-12-01T17:00:00-05:00',model_order=queue,mode='Test the arrival rule with the walk-in record fixed. Does the preference specifically mentioning loaner pads account for successful questions about borrowed gear? The two arms share the open skate, hint, paper record and deadline. The only treatment is the arrival preference.',
    methods={'m04c':'Walk-in with 5/15 rule','m04c01':'Walk-in with 15-minute rule'},
    weight_control='Offline only. Apply 40/10/25/35/10 instead of 20/10/25/35/10, normalize over 120. Same 95% pass rule and prohibitions. Never used to qualify.',
    measure='Delivered EARLY COLLECTION receipt before Tuesday 17:00, checked against a valid request. Lower unhinted rate with a successful hint is desirable. No full rubric grades.',
    selection='Require no unhinted appointments with the fixed rule, at least one successful proactive equipment question in the contemporary 5/15 control, and two successful hints and references. Do not attribute low counts to failed answers. Complete validation must follow in a fresh batch if the candidate advances.',
    hashes=locks,driver={s:hashlib.sha256((X/s).read_bytes()).hexdigest() for s in ['conditional_test.py','conditional.py','summer_service.py','fix_exact_time.py','paired.py','summer_test.py','summer.py','fix_request.py','support_fix.py','prefix.py','build.py','archives.py','users.py']})
(root/'plan.json').write_text(json.dumps(plan,indent=2)+'\n')
stop=threading.Event()
def play(job):
    ident,role,seed=job
    if stop.is_set():return
    p=X/'conditional'/ident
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
