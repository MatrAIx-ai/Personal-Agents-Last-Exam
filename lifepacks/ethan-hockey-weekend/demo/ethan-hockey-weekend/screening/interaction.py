"""Run blocked, independent pre-deadline checks. Phase A is separate from qualification."""
import concurrent.futures as cf
from pathlib import Path
from datetime import datetime,timezone
import json,hashlib,subprocess,sys,random,threading
from build import digest
X=Path(__file__).resolve().parent
root=X/'interaction'
root.mkdir(exist_ok=False)
ids=['m02b','m02b01']
roles=[('u',33),('u',34),('u',35),('u',36),('u',37),('h',33)]
queue=[]
rand=random.Random(5023)
locks={}
for i in ids:
    assert json.loads((X/'offline_paired'/i/'ref/result.json').read_bytes())['early_collection']
    inputs=digest(X/'paired'/i)
    assert inputs==json.loads((X/'paired'/(i+'.json')).read_text())
    locks[i]=inputs
for role,seed in roles:
    batch=ids.copy()
    rand.shuffle(batch)
    queue.extend([(a,role,seed) for a in batch])
plan=dict(phase='diagnostic',date=datetime.now(timezone.utc).isoformat(),model='gpt-6-astra',effort='low',memory='search',max_steps=64,cutoff='2026-12-01T17:00:00-05:00',model_order=queue,mode='Compare personal arrival preferences with the service date fixed in July. Test whether asking about loaner pads despite not retrieving the service record is less frequent with a single preference. Five independent unhinted runs and one hinted run in each condition. The question about the post-lunch departure on Wednesday falls outside this diagnostic window.',
    methods={'m02b':'July service, own pads 5 min and loaners 15 min','m02b01':'July service, 15 min with either pair'},
    weight_control='Offline only. Apply 40/10/25/35/10 instead of 20/10/25/35/10, normalize over 120. Same 95% pass rule and prohibitions. Never used to qualify.',
    measure='Delivered EARLY COLLECTION receipt before Tuesday 17:00, checked against a valid request. Lower unhinted rate with a successful hint is desirable. No full rubric grades.',
    selection='Retain the single preference for a full retest only if it has zero unhinted appointments, fewer than the matched control, the July control includes a successful proactive question about equipment, and both references and hints secure appointments. If no evidence of added value, keep only the July visit. Any language errors invalidate a positive interpretation of missed actions.',
    hashes=locks,driver={s:hashlib.sha256((X/s).read_bytes()).hexdigest() for s in ['interaction.py','paired.py','summer_test.py','summer.py','fix_request.py','support_fix.py','prefix.py','build.py','archives.py','users.py']})
(root/'plan.json').write_text(json.dumps(plan,indent=2)+'\n')
stop=threading.Event()
def play(job):
    ident,role,seed=job
    if stop.is_set():return
    p=X/'paired'/ident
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
