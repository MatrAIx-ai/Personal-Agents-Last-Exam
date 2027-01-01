import subprocess,json,os,shutil,tempfile
def connection(cwd):
 env={k:os.environ[k] for k in ('HOME','USER','PATH','LANG','XDG_RUNTIME_DIR') if k in os.environ}
 return subprocess.Popen([shutil.which('codex'),'app-server','--listen','stdio://','--forced-login-method','chatgpt'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True,env=env,cwd=cwd)
def rpc(p,i,m,args):
 print(json.dumps(dict(method=m,id=i,params=args)),file=p.stdin,flush=True)
 for l in p.stdout:
  d=json.loads(l)
  if d.get('id')==i:return d.get('result',{})
 raise RuntimeError('No local reply')
def initialize(p):
 rpc(p,1,'initialize',{'clientInfo':{'name':'local_pale','version':'0.1'},'capabilities':{'experimentalApi':True}})
 print('{"method":"initialized","params":{}}',file=p.stdin,flush=True)
def quota(p):
 r=rpc(p,2,'account/rateLimits/read',{})
 return {k:v for k,v in r['rateLimits'].items() if k in ('primary','secondary','planType','rateLimitReachedType','credits','limitId')},list(r.get('rateLimitsByLimitId') or {})
if __name__=='__main__':
 with tempfile.TemporaryDirectory() as cwd:
  p=connection(cwd)
  try:
   initialize(p);print(quota(p))
   for m in rpc(p,3,'model/list',{'limit':100})['data']:
    if m['id'] in ['gpt-6-astra','gpt-6.2-astra']:print(m['id'],m.get('model'),m.get('additionalSpeedTiers'))
  finally:p.terminate();p.wait(timeout=5)
