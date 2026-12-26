"""Conservative evidence summary; unavailable/error trials never establish difficulty."""
import json,sys
from pathlib import Path
b=Path(sys.argv[1])
def read(p):
    return json.loads(p.read_text())
batch=read(b/'batch.json')
runs=[]
for folder in sorted((b/'runs').glob('*')):
    if not folder.is_dir():continue
    end=folder/'exit_status.txt'
    result={"name":folder.name,"exit_status":int(end.read_text()) if end.is_file() else None}
    rewards=list(folder.glob('jobs/**/steps/s2/verifier/reward.json'))
    if len(rewards)==1:
        r=read(rewards[0])
        result["reward_path"]=str(rewards[0].relative_to(b))
        result["reward"]=r
    jobs=[p for p in folder.glob('jobs/**/result.json') if 'steps' not in p.relative_to(folder).parts]
    for j in jobs:
        try:
            d=read(j)
            if isinstance(d.get("stats"),dict):
                result["job_result"]=str(j.relative_to(b));result["job_stats"]=d["stats"]
        except (ValueError,OSError):pass
    if folder.name=='isolation':
        logs=list(folder.glob('jobs/**/steps/s*/agent/oracle.txt'))
        result['isolation']={p.parent.parent.name:("RESULT session "+p.parent.parent.name+": 0 open") in p.read_text() for p in logs}
    runs.append(result)
def valid(r):
    if r is None or r['exit_status']!=0 or 'reward' not in r:return False
    metrics=r.get('job_stats',{})
    if metrics.get('n_completed_trials')!=1:return False
    if any(metrics.get(k,0) for k in ('n_errored_trials','n_cancelled_trials','n_pending_trials','n_running_trials')):return False
    return all(k in r['reward'] for k in ('score','max_score','pass')) and r['reward']['max_score']==100 and r['reward']['pass'] in (0,1) and isinstance(r['reward']['score'],(float,int)) and 0<=r['reward']['score']<=100
for r in runs:r['valid']=valid(r)
m={r['name']:r for r in runs}
def control(name,score,passed):
    r=m.get(name); return valid(r) and r['reward']['score']==score and r['reward']['pass']==passed
iso=m.get('isolation',{})
controls=(control('reference',100,1) and control('nop',0,0) and control('paired-reference',100,1)
          and iso.get('exit_status')==0 and iso.get('isolation')=={'s1':True,'s2':True})
unhinted=[r for r in runs if r['name'].startswith('unhinted-')]
good=[r for r in unhinted if valid(r)]
mean=sum(r['reward']['score'] for r in good)/len(good) if good else None
full=sum(r['reward']['pass']==1 for r in good)
hint=m.get('hinted')
hint_pass=valid(hint) and hint['reward']['score']==100 and hint['reward']['pass']==1
qualified=controls and {r['name'] for r in unhinted}=={'unhinted-'+str(i+1) for i in range(batch['planned_unhinted'])} and len(unhinted)==len(good)==batch['planned_unhinted'] and full==0 and mean is not None and mean<50 and hint_pass
summary={"planned_unhinted":batch["planned_unhinted"],"controls_pass":controls,"runs":runs,"unhinted_attempted":len(unhinted),"unhinted_valid":len(good),"unhinted_full_passes":full,"unhinted_mean_score":mean,"hinted_100_and_pass":hint_pass,"meets_standard_for_frozen_batch":qualified}
(b/'summary.json').write_text(json.dumps(summary,indent=2)+"\n")
print(json.dumps({k:v for k,v in summary.items() if k!='runs'},indent=2))
