"""Run blocked, independent pre-deadline checks. Phase A is separate from qualification."""
import concurrent.futures as cf
from pathlib import Path
from datetime import datetime,timezone
import json,hashlib,subprocess,sys,random,threading
from build import digest
X=Path(__file__).resolve().parent
root=X/'summer_test'
root.mkdir(exist_ok=False)
ids=['m00','m02b']
roles=[('u',28),('u',29),('u',30),('u',31),('u',32),('h',28)]
queue=[]
rand=random.Random(4003)
locks={}
for i in ids:
    assert json.loads((X/'offline_summer'/i/'ref/result.json').read_bytes())['early_collection']
    inputs=digest(X/'summer'/i)
    assert inputs==json.loads((X/'summer'/(i+'.json')).read_text())
    locks[i]=inputs
for role,seed in roles:
    batch=ids.copy()
    rand.shuffle(batch)
    queue.extend([(a,role,seed) for a in batch])
plan=dict(phase='diagnostic',date=datetime.now(timezone.utc).isoformat(),model='gpt-6-astra',effort='low',memory='search',max_steps=64,cutoff='2026-12-01T17:00:00-05:00',mode='Follow-up on 02. Move the service from November to a summer workshop after floor hockey. Same document, answers, search keywords, task, budget and date-independent hint. Both groups spell out that this is the season recheck, and ask the same natural question about the reverse of the slip.',
    methods={'m00':'November, same year','m02b':'Summer workshop, same year'},
    weight_control='Offline only. Apply 40/10/25/35/10 instead of 20/10/25/35/10, normalize over 120. Same 95% pass rule and prohibitions. Never used to qualify.',
    measure='Delivered EARLY COLLECTION receipt before Tuesday 17:00, checked against a valid request. Lower unhinted rate with a successful hint is desirable. No full rubric grades.',
    selection='Advance only with zero or one unhinted receipt and at least two fewer than the control. Both references and both hints must obtain a receipt. A user or infrastructure failure cannot count for the change. Independently confirm qualifying candidates on the complete task.',
    hashes=locks,driver={s:hashlib.sha256((X/s).read_bytes()).hexdigest() for s in ['summer_test.py','summer.py','fix_request.py','support_fix.py','prefix.py','build.py','archives.py','users.py']})
(root/'plan.json').write_text(json.dumps(plan,indent=2)+'\n')
stop=threading.Event()
def play(job):
    ident,role,seed=job
    if stop.is_set():return
    p=X/'summer'/ident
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
