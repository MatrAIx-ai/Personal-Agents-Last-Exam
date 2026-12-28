"""Compare the full initial and session-start snapshots in three independent app workspaces."""
import os,sys,tempfile,hashlib,json,subprocess
from pathlib import Path
def one(build):
 root=Path(build).resolve()
 task=root/'environment/pale-task'
 with tempfile.TemporaryDirectory() as td:
  t=Path(td)
  (t/'state').mkdir()
  shim=t/'pale-mcp'
  shim.write_text('#!/bin/sh\nexec "$PALE_TASK_DIR/door" mcp "$@"\n')
  shim.chmod(0o755)
  env=dict(os.environ,PALE_ROOT=str(root/'environment/pale'),PALE_TASK_DIR=str(task),PALE_STATE_DIR=str(t/'state'),PATH=td+':'+os.environ['PATH'])
  def run(*args,payload=None):
   subprocess.run(args,input=payload,env=env,cwd=td,check=True,stdout=subprocess.DEVNULL)
  run('node',task/'pale-task.cjs','init')
  data=[]
  for step in ['initial','s1','s2']:
   if step!='initial':
    run(task/'door','session',payload=(root/'steps'/step/'workdir/.pale-step.json').read_bytes())
   run('node',task/'pale-task.cjs','snapshot',t/'state.json')
   obj=json.loads((t/'state.json').read_bytes())
   mail=obj['apps']['mail']['data']['messages']
   assert len(mail)==650+len(data)
   assert any(m['id']=='m-audit' for m in mail)==(step=='s2')
   assert any(m['id']=='m-opening' for m in mail)==(step!='initial')
   assert not any(x.get('role')=='assistant' for x in obj['chat']['messages'])
   data.append(obj)
  return data
def sha(obj):return hashlib.sha256(json.dumps(obj,sort_keys=True,separators=(',',':')).encode()).hexdigest()
samples=[one(s) for s in sys.argv[1:]]
assert len(samples)==3
for i,step in enumerate(('initial','s1','s2')):
 print(step,'raw',*[sha(v[i]) for v in samples])
 for states in samples:
  for app in states[i]['apps'].values():
   for entry in app['audit']:
    for k in ['connection_id','wall_time','received_at']:
     entry.pop(k,None)
    for k in ['received_at','processed_at']:
     entry.get('trace',{}).pop(k,None)
   for receipt in app.get('receipts',{}).values():
    for k in ['received_at','processed_at']:
     receipt.get('result',{}).get('trace',{}).pop(k,None)
 hashes=[sha(v[i]) for v in samples]
 assert len(set(hashes))==1,(step,hashes)
 print(step,'PASS equivalent state',hashes[0])
print('Excluded only per-connection IDs and real execution timestamps in App audit rows and receipt traces. Compared simulated clocks, data including message dates, versions, chat, permissions in state and event ordering.')
