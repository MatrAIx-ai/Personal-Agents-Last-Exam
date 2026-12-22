"""Preserve all trials as scheduled. Isolated processes and images. No retries."""
from pathlib import Path
from datetime import datetime, timezone
import os,sys,json,hashlib,subprocess
os.umask(0o077)
for key in list(os.environ):
    if key.startswith(('OPENAI_', 'PALE_USER_', 'ANTHROPIC_')) or key in ('CODEX_API_KEY','PALE_JUDGE','PILOT_PREFLIGHT'):os.environ.pop(key)
def get(f):return json.loads(f.read_text())
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
p=Path(os.environ['H'])/'pilot'
plan=get(p/'plan12.json')
lock=get(p/'freeze.json')
assert plan['runner']==sha(Path(__file__)) and plan['config']==sha(p/'freeze.json')
assert (lock['model'],lock['effort'],lock['account'])==('gpt-6.2-astra','medium','ChatGPT')
assert lock['max_tool_calls']==60 and lock['max_output_tokens']==32000 and lock['max_seconds']==1800
totals={'primary':0,'control':0}
for name,path in plan['roster'].items():
    dest=p/path
    base=dest.name
    where=dest.parent.parent
    assert all(sha(p/k)==v for k,v in lock['files'].items())
    assert sha(p.parent/'package/manifest.json')==plan['manifest']
    assert all(sha(where/k)==lock['files'][k] for k in ['pilot.py','codex_pale.py'])
    if not dest.exists():
        print(datetime.now(timezone.utc).isoformat(),name,'begin',flush=True)
        with (p/(name+'.log')).open('x') as log:
            rc=subprocess.call([sys.executable,'-B','pilot.py',base],cwd=where,stdout=log,stderr=subprocess.STDOUT)
        if rc:sys.exit('Runtime failure. Review '+str(p/(name+'.log')))
    m=get(dest/'run.json')
    assert m['valid'] and m['completed'] and m['retries']==0
    reward=get(dest/'verifier/reward.json')
    served=get(dest/'turn.json')['served']
    assert served['models']==[lock['model']] and served['effort']==lock['effort'] and not served['also_used']
    print(name,reward,flush=True)
    history=name.split('-')[0]
    if not m['hint']:totals[history]+=reward['score']
    if plan['version']!='emilia@0.9.0' and (bool(reward['pass'])!=m['hint'] or totals[history]>=11):
        print('Rejected at',name,flush=True);break
else:print('Batch completed',totals,flush=True)
