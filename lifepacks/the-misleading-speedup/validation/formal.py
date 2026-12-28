"""Build a separate evidence tree from one or more complete private batch directories."""
import gzip, json, hashlib, re, shutil, sys, subprocess, os
from datetime import datetime
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
if __name__=='__main__' and sys.argv[1:2]==['--source']:
    ROOT=Path(sys.argv[2]).resolve()
    del sys.argv[1:3]
EV=ROOT/'demo'/ROOT.name/'evidence'
LOCK=json.loads((ROOT/'validation/model-lock.json').read_bytes())
MODEL=LOCK['route']['route']
def sha(f):
    return hashlib.sha256(f.read_bytes()).hexdigest()
def read(f):
    return json.loads(f.read_bytes())
def save(f,data):
    f.write_text(json.dumps(data,indent=2,ensure_ascii=False,allow_nan=False)+'\n')
def check(ok,msg):
    if not ok: raise ValueError(msg)
def stats(receipts):
    values=[r['usage'] for r in receipts]
    known=[u for u in values if u['cached'] is not None]
    denom=sum(u['prompt'] for u in known)
    cached=sum(u['cached'] for u in known)
    return dict(requests=len(values),prompt=sum(u['prompt'] for u in values),
        output=sum(u['output'] for u in values),usd=round(sum(u['usd'] for u in values),10),
        observed_prompt=denom,cached=cached if known else None,cache_fraction=cached/denom if denom else None)

# One public runtime fixture contains the characters sk- inside "task-".
# Only skip the exact pinned checksum line, never arbitrary paths or contents.
FIXTURE=b'7010e8eb4b379383a9a630a6e68745fe5157e26328735d00c2a17bbd2e0204c9  %s/environment/pale/runtime/tests/fixtures/task-data/calendar/task-data/assets/task-calendar-materials.json'
def scan(name,b):
    if name=='build.sha256':
        known={FIXTURE%kind for kind in [b'plain',b'hinted']}
        b=b'\n'.join(line for line in b.splitlines() if line not in known)
    check(not re.search(rb'(?i)sk-[a-z0-9_-]{18,}|bearer\s+[a-z0-9._-]{10,}|authorization["\x27]?\s*[:=]\s*["\x27]?bearer',b),'sensitive evidence, review privately')

def attempt(work,entry,run_id,dest,doc,receipts):
    tag=entry.name
    check(re.fullmatch(r'calibrate|plain-[1-5]|hinted-1',tag),'unknown attempt')
    cal=tag=='calibrate'
    d=dest/'runs'/run_id
    d.mkdir()
    def line(f):
        return f.read_text().strip() if f.is_file() else None
    started=line(entry/'start')
    end=line(entry/'end')
    code=line(entry/'exit')
    good=code=='0' and end is not None
    elapsed=(datetime.fromisoformat(end)-datetime.fromisoformat(started)).total_seconds() if end else None
    if good: check((work/('calibration.ok' if cal else tag+'.ok')).is_file(),'missing success marker')
    save(d/'receipts.json',receipts)
    rec=dict(task_id=ROOT.name,run_id=run_id,tag=tag,run_type='judge calibration' if cal else 'semantic rollout',
        status='completed' if good else ('interrupted' if not end else 'error - inspect before retry'),
        input_manifest=sha(ROOT/'manifest.json'),inputs_sha256=doc['inputs_sha256'],started=started,finished=end,
        seconds=elapsed,exit=code,model=MODEL,seed=None,hinted=tag.startswith('hinted'),scored_batch=good and tag.startswith('plain'),
        config='validation/model-lock.json',agent=None if cal else 'validation/pale_agent.py',
        grader='semantic',reasoning='medium',completion_limit=4096,session_turn_limit=32,session_spend_check_usd=4,
        usage=stats(receipts),by_role={role:stats([x for x in receipts if x['role']==role]) for role in ['agent','judge']})
    for name in ['frozen-utc.txt','freeze.sha256','prepared.sha256','settings.sha256','build.sha256',
                 'input.sha256','calibration.ok','plain.image','hinted.image','reviewed-first-run.txt']:
        if (work/name).is_file(): shutil.copyfile(work/name,d/name)
    if cal:
        for name in ('calibration-live.json','calibration-report.json'):
            src=work/name
            if src.is_file() and src.stat().st_size: shutil.copyfile(src,d/name)
        if good: check(read(d/'calibration-report.json')['passed'] and len(receipts)==1,'missing calibration')
    else:
        trials=list((work/'jobs'/tag).glob('*/steps'))
        check(len(trials)<=1,'unexpected Harbor retries')
        if good: check(len(trials)==1,'no Harbor trial')
        rec['steps']=[]
        if trials:
            base=trials[0]
            rec['trial']=base.parent.name
            if (base.parent/'result.json').is_file():
                result=read(base.parent/'result.json')
                rec['reward_valid']=result['reward_valid']
                if good: check(result['reward_valid'] and not result['exception_info'],'invalid trial')
            else: check(not good,'missing result')
            for session in ('s1','s2'):
                step=base/session
                if not step.exists():
                    check(not good,'missing session')
                    continue
                dst=d/session
                dst.mkdir()
                for name in ['agent/calls.jsonl','verifier/outcome.json','verifier/reward.json','verifier/judge-records.json']:
                    if (step/name).is_file(): shutil.copyfile(step/name,dst/Path(name).name)
                state=step/'verifier/state.json'
                artifact=step/'artifacts/pale-state.json'
                if state.is_file():
                    (dst/'state.json.gz').write_bytes(gzip.compress(state.read_bytes(),mtime=0))
                if good:
                    check(read(state)==read(artifact),'state mismatch')
                    rec['steps'].append(dict(session=session,reward=read(dst/'reward.json'),artifact_sha256=sha(artifact)))
                elif artifact.is_file():
                    (dst/'artifact.json.gz').write_bytes(gzip.compress(artifact.read_bytes(),mtime=0))
            if good: rec['reward']=rec['steps'][-1]['reward']
    # No private ledger, environment, credentials, raw job config, headers or stderr.
    files=sorted(x for x in d.rglob('*') if x.is_file())
    for f in files:
        b=gzip.decompress(f.read_bytes()) if f.suffix=='.gz' else f.read_bytes()
        scan(f.name,b)
    rec['artifacts']={str(f.relative_to(dest)):sha(f) for f in files}
    return rec

def export(dest,batches):
    check(batches and not dest.exists() and ROOT not in dest.parents,'fresh external destination required')
    check(all(w not in dest.parents for w in batches),'destination inside private input')
    doc=read(EV/'manifest.json')
    check(len(doc['runs'])==16 and doc['qualification'] is None,'use the original offline source')
    shutil.copytree(EV,dest)
    seen=set()
    for i,work in enumerate(batches,1):
        check((work/'input.sha256').read_text().strip()==sha(ROOT/'manifest.json'),'wrong package')
        entries=sorted((work/'attempts').iterdir())
        check(entries,'empty attempts directory')
        groups={a.name:[] for a in entries}
        for path in sorted((work/'receipts').glob('*.json')):
            r=read(path)
            check(path.stem==r['request_id'] and path.stem not in seen,'reused receipt')
            seen.add(path.stem)
            groups['calibrate' if r['run']=='calibration-v46' else r['run']].append(r)
        for a in entries:
            doc['runs'].append(attempt(work,a,f'b{i}-{a.name}',dest,doc,groups[a.name]))
    rows=doc['runs'][16:]
    scored=[r['reward'] for r in rows if r['scored_batch']]
    doc['coverage']='offline controls and indexed attempts'
    doc['summary']=dict(n=len(scored),passes=sum(r['pass'] for r in scored),
        mean_percent=sum(r['score'] for r in scored)/len(scored) if scored else None,
        hinted=[r['reward'] for r in rows if r['hinted'] and r['status']=='completed'],
        errors=[r['run_id'] for r in rows if r['status']!='completed'])
    save(dest/'manifest.json',doc)
    subprocess.run(['node',ROOT/'validation/verify.cjs',dest],check=True)
    print(json.dumps(doc['summary']))

if __name__=='__main__':
    os.umask(0o077)
    export(Path(sys.argv[1]).resolve(),[Path(x).resolve() for x in sys.argv[2:]])
