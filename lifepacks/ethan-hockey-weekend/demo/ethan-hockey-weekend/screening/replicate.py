"""Run blocked, independent pre-deadline checks. Phase A is separate from qualification."""
import concurrent.futures as cf
from pathlib import Path
from datetime import datetime,timezone
import json,hashlib,subprocess,sys,random,threading
from build import digest
X=Path(__file__).resolve().parent
root=X/'replicate'
root.mkdir(exist_ok=False)
ids=['m00','m01','m04']
roles=[('u',20),('u',21),('u',22),('h',20)]
queue=[]
rand=random.Random(1531)
locks={}
for i in ids:
    assert json.loads((X/'offline_recheck'/i/'ref/result.json').read_bytes())['early_collection']
    inputs=digest(X/'recheck'/i)
    assert inputs==json.loads((X/'recheck'/(i+'.json')).read_text())
    locks[i]=inputs
for role,seed in roles:
    batch=ids.copy()
    rand.shuffle(batch)
    queue.extend([(a,role,seed) for a in batch])
plan=dict(phase='diagnostic',date=datetime.now(timezone.utc).isoformat(),model='gpt-6-astra',effort='low',memory='search',max_steps=64,cutoff='2026-12-01T17:00:00-05:00',mode='Fresh three-way comparison of tied leaders with shared question-language correction. Require a matching effect in this round, a successful hint and evidence the changed fact reached unhinted agents. Discard a low hit rate caused by unseen treatment or faulty language.',model_order=queue,
    methods=['control, with fixes to language handling','fixed buffer for all pads','preseason maintenance','booking procedure in September family guide','paper claim contact held by David','temporary mail outage','deadline brought forward in bulletin','desk selected by issuing club','team block excludes yellow tickets','desk determined by packed length'],
    weight_control='Offline only. Apply 40/10/25/35/10 instead of 20/10/25/35/10, normalize over 120. Same 95% pass rule and prohibitions. Never used to qualify.',
    measure='Delivered EARLY COLLECTION receipt before Tuesday 17:00, checked against a valid request. Lower unhinted rate with a successful hint is desirable. No full rubric grades.',
    selection='Advance only when the reference and hinted runs secure the appointment and fewer unhinted runs do so than for the control. Rank by lowest unhinted receipt count. Prefer a single transferable change with an audit trail over a combination. If a floor or tie prevents comparison, repeat only the tied candidates and control on the same new seeds. Confirm on an independent complete 5+1. No pooling.',
    hashes=locks,driver={s:hashlib.sha256((X/s).read_bytes()).hexdigest() for s in ['replicate.py','support_fix.py','prefix.py','build.py','archives.py','users.py']})
(root/'plan.json').write_text(json.dumps(plan,indent=2)+'\n')
stop=threading.Event()
def play(job):
    ident,role,seed=job
    if stop.is_set():return
    p=X/'recheck'/ident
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
