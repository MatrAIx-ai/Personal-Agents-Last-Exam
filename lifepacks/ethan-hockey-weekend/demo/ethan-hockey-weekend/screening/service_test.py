"""Run blocked, independent pre-deadline checks. Phase A is separate from qualification."""
import concurrent.futures as cf
from pathlib import Path
from datetime import datetime,timezone
import json,hashlib,subprocess,sys,random,threading
from build import digest
X=Path(__file__).resolve().parent
root=X/'service_test'
root.mkdir(exist_ok=False)
ids=['m02b','m04c']
roles=[('u',38),('u',39),('u',40),('u',41),('u',42),('h',38)]
queue=[]
rand=random.Random(6018)
locks={}
for i in ids:
    assert json.loads((X/'offline_service'/i/'ref/result.json').read_bytes())['early_collection']
    inputs=digest(X/'service'/i)
    assert inputs==json.loads((X/'service'/(i+'.json')).read_text())
    locks[i]=inputs
for role,seed in roles:
    batch=ids.copy()
    rand.shuffle(batch)
    queue.extend([(a,role,seed) for a in batch])
plan=dict(phase='diagnostic',date=datetime.now(timezone.utc).isoformat(),model='gpt-6-astra',effort='low',memory='search',max_steps=64,cutoff='2026-12-01T17:00:00-05:00',model_order=queue,mode='Does an unscheduled equipment service change who follows up on a prior repair? Keep the summer date, 5/15 personal rules, exact-time answer coverage, hint, assessment and appointments identical. The private history of the walk-in explicitly names the equipment, the tag, recheck and the instructions on the back of the signed receipt.',
    methods={'m02b':'July appointment and digitized service ticket','m04c':'July family skate and walk-in service recorded with David'},
    weight_control='Offline only. Apply 40/10/25/35/10 instead of 20/10/25/35/10, normalize over 120. Same 95% pass rule and prohibitions. Never used to qualify.',
    measure='Delivered EARLY COLLECTION receipt before Tuesday 17:00, checked against a valid request. Lower unhinted rate with a successful hint is desirable. No full rubric grades.',
    selection='Promote only for a new 5+1 if the walk-in yields no unhinted appointments and fewer than the contemporary calendar control, and both references and both hints succeed. A missed question, broken service or bad reference is not evidence of difficulty. No partial trial counts for qualification.',
    hashes=locks,driver={s:hashlib.sha256((X/s).read_bytes()).hexdigest() for s in ['service_test.py','summer_service.py','fix_exact_time.py','paired.py','summer_test.py','summer.py','fix_request.py','support_fix.py','prefix.py','build.py','archives.py','users.py']})
(root/'plan.json').write_text(json.dumps(plan,indent=2)+'\n')
stop=threading.Event()
def play(job):
    ident,role,seed=job
    if stop.is_set():return
    p=X/'service'/ident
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
