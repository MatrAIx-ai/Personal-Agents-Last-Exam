"""Local interactive client for an isolated evaluation. Never sends authentication to a task."""
import json, subprocess, tempfile, os, shutil
from allowance import connection,initialize,rpc,quota
MODEL='gpt-6-astra'
def check(p):
 a,b=quota(p)
 assert a['planType']=='pro' and a['limitId']=='codex'
 for key in ['primary','secondary']:
  if a.get(key) and a[key]['usedPercent']>=100:raise RuntimeError('Insufficient included allowance buffer')
 assert a['primary']['usedPercent']<100 and not a.get('rateLimitReachedType')
 assert a.get('credits',{}).get('hasCredits') is False
 assert float(a['credits']['balance'])==0 and a['credits']['unlimited'] is False
 return {k:a[k] for k in ['planType','primary','secondary','limitId']}
def start(p,sysmsg,tools,directory):
 options=dict(ephemeral=True,isolatedDynamicTools=True,model=MODEL,modelProvider='openai',allowProviderModelFallback=False,
              dynamicTools=tools,developerInstructions='Tool names replace dots with double underscores. Use the supplied personal assistant tools. Only chat.send delivers a reply to the user.',baseInstructions=sysmsg,cwd=directory,approvalPolicy='never',sandbox='read-only',
              selectedCapabilityRoots=[],environments=[],config={'model_reasoning_effort':'medium','web_search':'disabled'})
 print(json.dumps(dict(id=4,method='thread/start',params=options)),file=p.stdin,flush=True)
 for l in p.stdout:
  x=json.loads(l)
  if x.get('id')==4:
   if 'error' in x:raise RuntimeError(str(x['error'])[:420])
   return x['result']
 raise RuntimeError('closed before start')
if __name__=='__main__':
 with tempfile.TemporaryDirectory() as d:
  p=connection(d)
  try:
   initialize(p);print(check(p))
   r=start(p,'Use only the tools in this conversation.',[dict(name='check_status',type='function',description='Read current status.',inputSchema={'type':'object','properties':{}})],d)
   print({k:r.get(k) for k in ['model','modelProvider','isolatedDynamicTools','serviceTier','reasoningEffort','approvalPolicy','sandbox']},'instruction count',len(r.get('instructionSources') or []))
  finally:p.terminate();p.wait(timeout=6)
